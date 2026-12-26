import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Segmented,
  Pagination,
  Typography,
} from 'antd';
import type { FormInstance } from 'antd';
import { usePermission } from '@/shared/hooks/usePermission';
import { saveSpec, saveSpecValue } from '../api/specApi';
import { useQuery } from '@tanstack/react-query';
import { getSpecOptions, getSpecValueOptions } from '../api/catalogApi';
import { MAX_EDITABLE_PRICE, MAX_STOCK } from '../constants';
import {
  cartesianSpecs,
  hasLegacySpecs,
  MAX_SPEC_GROUPS,
  matrixMatches,
  skuLabel,
  type SkuFormValues,
  type SpecGroup,
  type SpecMode,
  type SpecOption,
} from '../skuMatrix';
import styles from './skuMatrix.module.css';
import { CatalogImageInput } from './CatalogImageInput';

const PAGE_SIZE = 6;
const GROUPS = ['价格库存', '编码图片', '物流', '固定佣金'] as const;
export interface SkuView {
  page: number;
  group: (typeof GROUPS)[number];
}

/** 分页和字段组仅控制可见性，校验失败时按原始行号定位。 */
export function skuViewFor(index: number, field: string): SkuView {
  const group = ['code', 'name', 'image', 'barCode'].includes(field)
    ? '编码图片'
    : ['firstBrokeragePrice', 'secondBrokeragePrice'].includes(field)
      ? '固定佣金'
      : ['weight', 'volume'].includes(field)
        ? '物流'
        : '价格库存';
  return { page: Math.floor(index / PAGE_SIZE) + 1, group };
}

interface PickerProps {
  value: SpecOption[];
  onChange: (value: SpecOption[]) => void;
  specId?: string;
  multiple?: boolean;
  disabled?: boolean;
  excluded?: string[];
  label: string;
}

/** Search the dictionary rather than loading an unbounded catalog. Selected snapshots remain visible. */
function SpecPicker({ value, onChange, specId, multiple, disabled, excluded, label }: PickerProps) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const [creating, setCreating] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(keyword), 300);
    return () => clearTimeout(timer);
  }, [keyword]);
  const query = useQuery({
    queryKey: ['mall-catalog', 'sku-spec-picker', multiple ? 'values' : 'specs', specId, search],
    queryFn: () =>
      multiple && specId ? getSpecValueOptions(specId, search) : getSpecOptions(search),
    enabled: !disabled && (!multiple || Boolean(specId)),
    retry: false,
  });
  const options = new Map(value.map((entry) => [entry.id, entry.name]));
  for (const entry of query.data ?? []) options.set(entry.id, entry.name);
  const choices = [...options].map(([id, name]) => ({
    value: id,
    label: name,
    disabled: excluded?.includes(id) && !value.some((entry) => entry.id === id),
  }));
  return (
    <div className={styles.picker}>
      <Select<string | string[]>
        aria-label={label}
        maxTagCount={multiple ? 4 : undefined}
        mode={multiple ? 'multiple' : undefined}
        showSearch={{ filterOption: false, onSearch: setKeyword, searchValue: keyword }}
        value={multiple ? value.map((entry) => entry.id) : value[0]?.id}
        placeholder={multiple ? '选择规格值（可多选）' : '选择规格项'}
        options={choices}
        loading={query.isFetching || creating}
        popupRender={(menu) => (
          <>
            {menu}
            {keyword.trim() &&
            search === keyword &&
            ![...options.values()].includes(keyword.trim()) &&
            !query.isFetching &&
            !query.isError &&
            can(multiple ? 'product:spec-value:add' : 'product:spec:add') ? (
              <Button
                type="link"
                loading={creating}
                onMouseDown={(event) => event.preventDefault()}
                onClick={async () => {
                  setCreating(true);
                  try {
                    const data = { name: keyword.trim() };
                    const result =
                      multiple && specId
                        ? await saveSpecValue(null, specId, data)
                        : await saveSpec(null, data);
                    onChange([...(multiple ? value : []), { id: result.id, name: result.name }]);
                    setKeyword('');
                    void query.refetch();
                  } catch (reason) {
                    message.error(reason instanceof Error ? reason.message : String(reason));
                  } finally {
                    setCreating(false);
                  }
                }}
              >
                新增{multiple ? '规格值' : '规格项'}
              </Button>
            ) : null}
          </>
        )}
        disabled={disabled || creating || (multiple && !specId)}
        allowClear
        onChange={(selected) => {
          const ids = Array.isArray(selected) ? selected : selected ? [selected] : [];
          onChange(ids.map((id) => ({ id, name: options.get(id) ?? id })));
          setKeyword('');
        }}
      />
      {query.isError && (
        <Space size="small">
          <Typography.Text type="danger">字典读取失败</Typography.Text>
          <Button size="small" type="link" onClick={() => query.refetch()}>
            重试
          </Button>
        </Space>
      )}
    </div>
  );
}

export function SkuMatrixFields({
  form,
  view,
  onViewChange,
  groups,
  onGroupsChange,
  mode,
  onGenerate,
  onDirty,
  disabled,
  subCommission,
  onUploadState,
}: {
  form: FormInstance;
  view: SkuView;
  onViewChange: (view: SkuView) => void;
  groups: SpecGroup[];
  onGroupsChange: (groups: SpecGroup[]) => void;
  mode: SpecMode;
  onGenerate: () => void;
  onDirty: () => void;
  disabled: boolean;
  subCommission: boolean;
  onUploadState: (busy: boolean) => void;
}) {
  const rows = (Form.useWatch('skus', { form, preserve: true }) ?? []) as SkuFormValues[];
  const [priceField, setPriceField] = useState<'price' | 'costPrice' | 'marketPrice'>('price');
  const [price, setPrice] = useState<number | null>(null);
  const [stock, setStock] = useState<number | null>(null);
  // 价格和库存录入不影响规格组合，避免每次输入都重新生成。
  const { combinations, error } = useMemo(() => {
    try {
      return { combinations: cartesianSpecs(mode, groups) };
    } catch (reason) {
      return { error: reason instanceof Error ? reason.message : String(reason) };
    }
  }, [mode, groups]);
  const matches = !!combinations && matrixMatches(combinations, rows);
  const setGroup = (index: number, next: SpecGroup) =>
    onGroupsChange(groups.map((group, i) => (i === index ? next : group)));
  const batchSet = (field: typeof priceField | 'stock', value: number | null) => {
    if (value === null || !matches) return;
    form.setFields(
      rows.flatMap((row, index) =>
        field === 'stock' && row.id
          ? []
          : [
              {
                name: ['skus', index, field],
                value: field === 'costPrice' || field === 'marketPrice' ? value.toFixed(2) : value,
                errors: [],
                warnings: [],
              },
            ],
      ),
    );
    onDirty();
  };
  return (
    <>
      {mode === 'multiple' && (
        <div className={styles.groups}>
          {groups.map((group, index) => (
            <div className={styles.group} key={index}>
              <div>
                <Typography.Text strong>规格项 {index + 1}</Typography.Text>
                <SpecPicker
                  label={`规格项 ${index + 1}`}
                  value={group.spec ? [group.spec] : []}
                  excluded={groups.flatMap((item, i) =>
                    i !== index && item.spec ? [item.spec.id] : [],
                  )}
                  disabled={disabled}
                  onChange={(options) => {
                    const spec = options[0];
                    setGroup(index, {
                      spec,
                      values: spec?.id === group.spec?.id ? group.values : [],
                    });
                  }}
                />
              </div>
              <div>
                <Typography.Text strong>规格值</Typography.Text>
                <SpecPicker
                  key={group.spec?.id ?? 'empty'}
                  label={`规格项 ${index + 1} 的规格值`}
                  value={group.values}
                  multiple
                  specId={group.spec?.id}
                  disabled={disabled}
                  onChange={(values) => setGroup(index, { ...group, values })}
                />
              </div>
              <Button
                danger
                disabled={disabled}
                onClick={() => onGroupsChange(groups.filter((_, i) => i !== index))}
              >
                移除
              </Button>
            </div>
          ))}
          <Button
            type="dashed"
            disabled={disabled || groups.length >= MAX_SPEC_GROUPS}
            onClick={() => onGroupsChange([...groups, { values: [] }])}
          >
            添加规格项
          </Button>
        </div>
      )}
      {rows.some(hasLegacySpecs) && (
        <Alert
          type="warning"
          title="存在历史未关联字典的 SKU"
          description="请选择对应原规格名称和规格值的字典选项，再生成 SKU。只有唯一匹配的历史组合会保留原 SKU 编号；未匹配的原 SKU 在保存前会单独提示。"
        />
      )}
      {(mode === 'multiple' || !matches) && (
        <div className={styles.actions}>
          <Typography.Text type={error ? 'danger' : undefined}>
            {error ?? `共 ${combinations?.length} 种组合，已生成 ${rows.length} 个 SKU`}
          </Typography.Text>
          {!matches && !error && (
            <Button type="primary" disabled={disabled} onClick={onGenerate}>
              生成 SKU
            </Button>
          )}
        </div>
      )}
      {!matches && !error && (
        <Alert
          type="info"
          title="规格组合已变化，请生成 SKU 后再继续"
          description="相同组合保留价格、库存和 SKU 编码；新增组合请填写售价。"
        />
      )}
      {mode === 'multiple' && view.group === '价格库存' && (
        <div className={styles.batch}>
          <Select
            aria-label="批量价格类型"
            value={priceField}
            onChange={(field) => {
              setPriceField(field);
              setPrice(null);
            }}
            options={[
              { value: 'price', label: '售价' },
              { value: 'costPrice', label: '成本价' },
              { value: 'marketPrice', label: '划线价' },
            ]}
          />
          <InputNumber
            aria-label="批量价格"
            placeholder="批量价格（元）"
            min={0}
            max={MAX_EDITABLE_PRICE}
            precision={2}
            value={price}
            disabled={disabled || !matches}
            onChange={setPrice}
          />
          <Button
            disabled={disabled || !matches || price === null}
            onClick={() => batchSet(priceField, price)}
          >
            全部填价
          </Button>
          <InputNumber
            aria-label="批量可用库存"
            placeholder="新增SKU批量库存"
            min={0}
            max={MAX_STOCK}
            precision={0}
            value={stock}
            disabled={disabled || !matches || rows.every((row) => Boolean(row.id))}
            onChange={setStock}
          />
          <Button
            disabled={
              disabled || !matches || stock === null || rows.every((row) => Boolean(row.id))
            }
            onClick={() => batchSet('stock', stock)}
          >
            填入新增库存
          </Button>
        </div>
      )}
      <SkuTable
        rows={rows}
        view={view}
        onViewChange={onViewChange}
        disabled={disabled}
        subCommission={subCommission}
        onUploadState={onUploadState}
      />
      <Typography.Text type="secondary">
        原 SKU 的编码不可修改。要修改已有库存，请在商品列表选择「调整库存」。
      </Typography.Text>
    </>
  );
}

function SkuTable({
  rows,
  view,
  onViewChange,
  disabled,
  subCommission,
  onUploadState,
}: {
  rows: SkuFormValues[];
  view: SkuView;
  onViewChange: (view: SkuView) => void;
  disabled: boolean;
  subCommission: boolean;
  onUploadState: (busy: boolean) => void;
}) {
  return (
    <Form.List name="skus">
      {(fields) => {
        type Row = (typeof fields)[number];
        const textColumn = (
          title: string,
          field: 'code' | 'name' | 'barCode' | 'image',
          max: number,
          required = false,
        ) => ({
          title,
          key: field,
          render: (row: Row) => (
            <Form.Item
              name={[row.name, field]}
              rules={[
                { required, whitespace: required, message: '请输入' + title.replace(' *', '') },
                { max, message: `最多 ${max} 个字符` },
              ]}
            >
              {field === 'image' ? (
                <CatalogImageInput
                  label={`SKU ${row.name + 1} ${title}`}
                  disabled={disabled}
                  onUploadState={onUploadState}
                />
              ) : (
                <Input
                  aria-label={`SKU ${row.name + 1} ${title}`}
                  disabled={disabled || (field === 'code' && Boolean(rows[row.name]?.id))}
                  placeholder={field === 'code' || field === 'name' ? '留空自动生成' : undefined}
                  maxLength={max}
                />
              )}
            </Form.Item>
          ),
        });
        const numberColumn = (
          title: string,
          field:
            | 'price'
            | 'stock'
            | 'marketPrice'
            | 'costPrice'
            | 'weight'
            | 'volume'
            | 'firstBrokeragePrice'
            | 'secondBrokeragePrice',
          precision: number,
          max: number | undefined,
          required = false,
          stringMode = false,
        ) => ({
          title,
          key: field,
          render: (row: Row) => (
            <Form.Item
              name={[row.name, field]}
              rules={[
                { required, message: `请输入${title.replace(' *', '')}` },
                {
                  validator: (_, value) => {
                    if (value === undefined || value === null || value === '')
                      return Promise.resolve();
                    const numeric = Number(value);
                    return Number.isFinite(numeric) &&
                      numeric >= 0 &&
                      (max === undefined || numeric <= max) &&
                      (precision !== 0 || Number.isInteger(numeric))
                      ? Promise.resolve()
                      : Promise.reject(new Error('数值超出范围'));
                  },
                },
              ]}
            >
              <InputNumber
                aria-label={`SKU ${row.name + 1} ${title}`}
                disabled={disabled || (field === 'stock' && Boolean(rows[row.name]?.id))}
                min={0}
                max={max}
                precision={precision}
                stringMode={stringMode}
              />
            </Form.Item>
          ),
        });
        const columns = [
          numberColumn('售价（元）*', 'price', 2, MAX_EDITABLE_PRICE, true),
          numberColumn('成本价（元）', 'costPrice', 2, undefined, false, true),
          numberColumn('划线价（元）', 'marketPrice', 2, undefined, false, true),
          numberColumn('可用库存 *', 'stock', 0, MAX_STOCK, true),
          textColumn('SKU 编码', 'code', 64),
          textColumn('SKU 名称', 'name', 200),
          textColumn('商品条码', 'barCode', 64),
          numberColumn('重量（kg）', 'weight', 6, 999999999999, false, true),
          numberColumn('体积（m³）', 'volume', 6, 999999999999, false, true),
          textColumn('SKU 图片 URL', 'image', 500),
          ...(subCommission
            ? [
                numberColumn('一级佣金（元）', 'firstBrokeragePrice', 2, undefined, false, true),
                numberColumn('二级佣金（元）', 'secondBrokeragePrice', 2, undefined, false, true),
              ]
            : []),
        ];
        const visible = (field: string) => skuViewFor(0, field).group === view.group;
        const page = Math.min(view.page, Math.max(1, Math.ceil(fields.length / PAGE_SIZE)));
        return (
          <>
            <div className={styles.toolbar}>
              <Segmented<SkuView['group']>
                aria-label="SKU 编辑字段"
                options={GROUPS.filter((group) => group !== '固定佣金' || subCommission)}
                value={view.group}
                onChange={(group) => onViewChange({ page, group })}
              />
              <Pagination
                size="small"
                simple
                hideOnSinglePage
                current={page}
                total={fields.length}
                pageSize={PAGE_SIZE}
                showSizeChanger={false}
                onChange={(next) => onViewChange({ ...view, page: next })}
              />
            </div>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">规格组合</th>
                  {columns.map(({ key, title }) => (
                    <th key={key} hidden={!visible(key)} scope="col">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* 保持所有字段注册，翻页不会丢失修改或跳过隐藏行校验。 */}
                {fields.map((row) => (
                  <tr key={row.key} hidden={Math.floor(row.name / PAGE_SIZE) + 1 !== page}>
                    <th scope="row">
                      <div className={styles.combination}>
                        <Typography.Text strong>
                          {skuLabel(rows[row.name]?.specSelections ?? [])}
                        </Typography.Text>
                        <Typography.Text type="secondary">
                          {row.name + 1} · {rows[row.name]?.id ? '原 SKU' : '新增 SKU'}
                        </Typography.Text>
                      </div>
                    </th>
                    {columns.map(({ key, title, render }) => (
                      <td key={key} hidden={!visible(key)}>
                        <span className={styles.mobileLabel}>{title}</span>
                        {render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!fields.length && <Typography.Paragraph>请选择规格并生成 SKU</Typography.Paragraph>}
          </>
        );
      }}
    </Form.List>
  );
}

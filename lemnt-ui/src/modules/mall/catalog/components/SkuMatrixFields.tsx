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
  Switch,
  Typography,
} from 'antd';
import type { FormInstance } from 'antd';
import { usePermission } from '@/shared/hooks/usePermission';
import { saveSpec, saveSpecValue } from '../api/specApi';
import { useQuery } from '@tanstack/react-query';
import { getSpecOptions, getSpecValueOptions } from '../api/catalogApi';
import { MAX_EDITABLE_PRICE, MAX_STOCK } from '../constants';
import {
  batchSkuFields,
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
  groups: SpecGroup[];
  onGroupsChange: (groups: SpecGroup[]) => void;
  mode: SpecMode;
  onGenerate: () => void;
  onDirty: () => void;
  disabled: boolean;
  subCommission: boolean;
  onUploadState: (busy: boolean) => void;
}) {
  const rows = (Form.useWatch('skus', { form, preserve: true }) ??
    form.getFieldValue('skus') ??
    []) as SkuFormValues[];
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
      <SkuTable
        groups={mode === 'multiple' && matches ? groups : []}
        onDirty={onDirty}
        rows={rows}
        disabled={disabled}
        subCommission={subCommission}
        onUploadState={onUploadState}
      />
      {rows.some((row) => row.id) && (
        <Typography.Text type="secondary">
          原 SKU 的编码不可修改。要修改已有库存，请在商品列表选择「调整库存」。
        </Typography.Text>
      )}
    </>
  );
}

function SkuTable({
  groups,
  onDirty,
  rows,
  disabled,
  subCommission,
  onUploadState,
}: {
  groups: SpecGroup[];
  onDirty: () => void;
  rows: SkuFormValues[];
  disabled: boolean;
  subCommission: boolean;
  onUploadState: (busy: boolean) => void;
}) {
  const form = Form.useFormInstance();
  const visibleCount = rows.filter((row) => row.visible !== false).length;
  // 两个开关共用同一份表单数据，切换默认项或隐藏默认项时同步清除旧值。
  function changeDisplay(index: number, field: 'visible' | 'defaultSelected', checked: boolean) {
    const changes = [{ name: ['skus', index, field], value: checked }];
    if (field === 'defaultSelected' && checked) {
      rows.forEach((row, i) => {
        if (i !== index && row.defaultSelected)
          changes.push({ name: ['skus', i, 'defaultSelected'], value: false });
      });
    }
    if (field === 'visible' && !checked)
      changes.push({ name: ['skus', index, 'defaultSelected'], value: false });
    form.setFields(changes);
    onDirty();
  }
  return (
    <Form.List name="skus">
      {(fields) => {
        type Row = (typeof fields)[number];
        const textColumn = (
          title: string,
          field: 'code' | 'barCode' | 'image',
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
                  thumbnail="compact"
                  label={`SKU ${row.name + 1} ${title}`}
                  disabled={disabled}
                  onUploadState={onUploadState}
                />
              ) : (
                <Input
                  size="small"
                  aria-label={`SKU ${row.name + 1} ${title}`}
                  disabled={disabled || (field === 'code' && Boolean(rows[row.name]?.id))}
                  placeholder={field === 'code' ? '留空自动生成' : undefined}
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
          precision,
          max,
          stringMode,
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
                size="small"
                controls={false}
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
          numberColumn('库存 *', 'stock', 0, MAX_STOCK, true),
          textColumn('商品编码', 'code', 64),
          textColumn('条形码', 'barCode', 64),
          numberColumn('重量（KG）', 'weight', 6, 999999999999, false, true),
          numberColumn('体积(m³)', 'volume', 6, 999999999999, false, true),
          ...(subCommission
            ? [
                numberColumn('一级佣金（元）', 'firstBrokeragePrice', 2, undefined, false, true),
                numberColumn('二级佣金（元）', 'secondBrokeragePrice', 2, undefined, false, true),
              ]
            : []),
        ];
        const image = textColumn('图片', 'image', 500);
        if (!fields.length)
          return <Typography.Paragraph>请选择规格并生成 SKU</Typography.Paragraph>;
        return (
          <div className={styles.viewport}>
            <table
              className={styles.table}
              data-dimensions={groups.length}
              data-commission={subCommission}
              aria-label="规格与库存"
            >
              <thead>
                <tr>
                  {groups.length ? (
                    groups.map(({ spec }) => (
                      <th scope="col" key={spec?.id}>
                        {spec?.name}
                      </th>
                    ))
                  ) : (
                    <th scope="col">规格组合</th>
                  )}
                  <th scope="col" className={styles.image}>
                    {image.title}
                  </th>
                  {columns.map(({ key, title }) => (
                    <th key={key} scope="col">
                      {title.replace('（元）', '').replace(/ *\*$/, '')}
                    </th>
                  ))}
                  {groups.length > 0 && <th scope="col">默认选中规格</th>}
                  {groups.length > 0 && <th scope="col">操作</th>}
                </tr>
              </thead>
              {groups.length > 0 && (
                <SkuBatchRow
                  key={JSON.stringify([groups, subCommission])}
                  groups={groups}
                  rows={rows}
                  columns={columns}
                  disabled={disabled}
                  onDirty={onDirty}
                  onUploadState={onUploadState}
                />
              )}
              {/* 每个组合占一行，全部字段保持注册，校验时可直接定位。 */}
              {fields.map((row) => (
                <tbody key={row.key}>
                  <tr>
                    {groups.length ? (
                      groups.map(({ spec }) => {
                        const value = rows[row.name]?.specSelections.find(
                          (item) => item.specId === spec?.id,
                        );
                        return (
                          <th key={spec?.id} scope="row">
                            <span className={styles.mobileLabel}>{spec?.name}</span>
                            {value?.specValueName ?? value?.specValueId}
                          </th>
                        );
                      })
                    ) : (
                      <th scope="row">{skuLabel(rows[row.name]?.specSelections ?? [])}</th>
                    )}
                    <td className={styles.image}>{image.render(row)}</td>
                    {columns.map(({ key, title, render }) => (
                      <td key={key}>
                        <span className={styles.mobileLabel}>{title}</span>
                        {render(row)}
                      </td>
                    ))}
                    {groups.length > 0 && (
                      <td>
                        <span className={styles.mobileLabel}>默认选中规格</span>
                        <Switch
                          size="small"
                          aria-label={`SKU ${row.name + 1} 默认选中规格`}
                          disabled={disabled || rows[row.name]?.visible === false}
                          checked={!!rows[row.name]?.defaultSelected}
                          onChange={(checked) =>
                            changeDisplay(row.name, 'defaultSelected', checked)
                          }
                        />
                      </td>
                    )}
                    {groups.length > 0 && (
                      <td>
                        <Switch
                          size="small"
                          aria-label={`SKU ${row.name + 1} 显示规格`}
                          checkedChildren="显示"
                          unCheckedChildren="隐藏"
                          disabled={
                            disabled || (visibleCount === 1 && rows[row.name]?.visible !== false)
                          }
                          title={
                            visibleCount === 1 && rows[row.name]?.visible !== false
                              ? '至少保留一个显示的规格'
                              : undefined
                          }
                          checked={rows[row.name]?.visible !== false}
                          onChange={(checked) => changeDisplay(row.name, 'visible', checked)}
                        />
                      </td>
                    )}
                  </tr>
                </tbody>
              ))}
            </table>
          </div>
        );
      }}
    </Form.List>
  );
}

/** 批量草稿与单行表单隔离，只有点击批量修改才写入匹配的 SKU。 */
function SkuBatchRow({
  groups,
  rows,
  columns,
  disabled,
  onDirty,
  onUploadState,
}: {
  groups: SpecGroup[];
  rows: SkuFormValues[];
  columns: {
    key: keyof SkuFormValues;
    title: string;
    precision?: number;
    max?: number;
    stringMode?: boolean;
  }[];
  disabled: boolean;
  onDirty: () => void;
  onUploadState: (busy: boolean) => void;
}) {
  const form = Form.useFormInstance();
  const [filters, setFilters] = useState<Record<string, string | undefined>>({});
  const [values, setValues] = useState<Partial<SkuFormValues>>({});
  const updates = batchSkuFields(rows, filters, values);
  const clear = () => {
    setFilters({});
    setValues({});
  };
  return (
    <tbody className={styles.batch}>
      <tr>
        {groups.map(
          ({ spec, values: options }) =>
            spec && (
              <th scope="row" key={spec.id}>
                <Select
                  size="small"
                  allowClear
                  aria-label={'批量筛选' + spec.name}
                  placeholder={'全部' + spec.name}
                  disabled={disabled}
                  value={filters[spec.id]}
                  options={options.map((item) => ({ value: item.id, label: item.name }))}
                  onChange={(value) => setFilters({ ...filters, [spec.id]: value })}
                />
              </th>
            ),
        )}
        <td className={styles.image}>
          <CatalogImageInput
            thumbnail="compact"
            label="批量图片"
            disabled={disabled}
            onUploadState={onUploadState}
            value={values.image}
            onChange={(image) => setValues((prev) => ({ ...prev, image }))}
          />
        </td>
        {columns.map(({ key, title, precision, max, stringMode }) => {
          if (precision === undefined)
            return (
              <td key={key} className={styles.unavailable}>
                —
              </td>
            );
          const locked = key === 'stock' && rows.every((row) => !!row.id);
          return (
            <td key={key}>
              <span className={styles.mobileLabel}>{title}</span>
              <InputNumber
                aria-label={'批量' + title}
                size="small"
                controls={false}
                min={0}
                max={max}
                precision={precision}
                stringMode={stringMode}
                disabled={disabled || locked}
                placeholder={key === 'stock' ? (locked ? '只读' : '仅新增') : undefined}
                value={values[key] as number | string | undefined}
                onChange={(value) => setValues((prev) => ({ ...prev, [key]: value ?? undefined }))}
              />
            </td>
          );
        })}
        <td className={styles.unavailable}>—</td>
        <td>
          <Space size={0} wrap style={{ justifyContent: 'center' }}>
            <Button
              type="link"
              size="small"
              disabled={disabled || !updates.length}
              onClick={() => {
                form.setFields(updates);
                onDirty();
                clear();
              }}
            >
              批量修改
            </Button>
            <Button type="link" size="small" disabled={disabled} onClick={clear}>
              清空
            </Button>
          </Space>
        </td>
      </tr>
    </tbody>
  );
}

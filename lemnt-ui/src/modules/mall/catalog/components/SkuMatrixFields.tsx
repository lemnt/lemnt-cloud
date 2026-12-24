import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, InputNumber, Select, Space, Table, Typography } from 'antd';
import type { FormInstance, TableColumnsType } from 'antd';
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
        mode={multiple ? 'multiple' : undefined}
        showSearch={{ filterOption: false, onSearch: setKeyword, searchValue: keyword }}
        value={multiple ? value.map((entry) => entry.id) : value[0]?.id}
        placeholder={multiple ? '选择规格值（可多选）' : '选择规格项'}
        options={choices}
        loading={query.isFetching}
        disabled={disabled || (multiple && !specId)}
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
  const rows = (Form.useWatch('skus', { form, preserve: true }) ?? []) as SkuFormValues[];
  const [price, setPrice] = useState<number | null>(null);
  const [stock, setStock] = useState<number | null>(null);
  let count: number | undefined;
  let error: string | undefined;
  let matches = false;
  try {
    const combinations = cartesianSpecs(mode, groups);
    count = combinations.length;
    matches = matrixMatches(combinations, rows);
  } catch (reason) {
    error = reason instanceof Error ? reason.message : String(reason);
  }
  const setGroup = (index: number, next: SpecGroup) =>
    onGroupsChange(groups.map((group, i) => (i === index ? next : group)));
  const batchSet = (field: 'price' | 'stock', value: number | null) => {
    if (value === null || !matches) return;
    form.setFields(
      rows.flatMap((row, index) =>
        field === 'stock' && row.id
          ? []
          : [{ name: ['skus', index, field], value, errors: [], warnings: [] }],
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
      <div className={styles.actions}>
        <Typography.Text type={error ? 'danger' : undefined}>
          {error ?? `笛卡尔积共 ${count} 个 SKU，当前表格 ${rows.length} 个`}
        </Typography.Text>
        <Button type="primary" disabled={disabled || Boolean(error)} onClick={onGenerate}>
          {matches ? '重新生成 SKU' : '生成 SKU'}
        </Button>
      </div>
      {!matches && !error && (
        <Alert
          type="info"
          title="规格组合已变化，请生成 SKU 后再继续"
          description="相同组合保留价格、库存和 SKU 编码；新增组合需填写销售价、编码等。"
        />
      )}
      <div className={styles.batch}>
        <InputNumber
          aria-label="批量销售价"
          placeholder="批量销售价（元）"
          min={0}
          max={MAX_EDITABLE_PRICE}
          precision={2}
          value={price}
          disabled={disabled || !matches}
          onChange={setPrice}
        />
        <Button
          disabled={disabled || !matches || price === null}
          onClick={() => batchSet('price', price)}
        >
          批量填价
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
          disabled={disabled || !matches || stock === null || rows.every((row) => Boolean(row.id))}
          onClick={() => batchSet('stock', stock)}
        >
          批量填库存
        </Button>
      </div>
      <SkuTable
        rows={rows}
        disabled={disabled}
        subCommission={subCommission}
        onUploadState={onUploadState}
      />
      <Typography.Text type="secondary">
        既有 SKU
        编码不可修改，可用库存由商品列表的调整库存入口独立维护（此处仅显示读取时库存）。向右滚动可编辑划线价、成本价、条码、尺寸、图片与佣金。
      </Typography.Text>
    </>
  );
}

function SkuTable({
  rows,
  disabled,
  subCommission,
  onUploadState,
}: {
  rows: SkuFormValues[];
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
          width: number,
          max: number,
          required = false,
        ): TableColumnsType<Row>[number] => ({
          title,
          width,
          key: field,
          render: (_, row) => (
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
        ): TableColumnsType<Row>[number] => ({
          title,
          width: 156,
          key: field,
          render: (_, row) => (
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
        const columns: TableColumnsType<Row> = [
          {
            title: '规格组合',
            width: 170,
            key: 'combination',
            render: (_, row) => (
              <div className={styles.combination}>
                <Typography.Text strong>
                  {skuLabel(rows[row.name]?.specSelections ?? [])}
                </Typography.Text>
                <Typography.Text type="secondary">
                  {rows[row.name]?.id ? '原 SKU' : '新增 SKU'}
                </Typography.Text>
              </div>
            ),
          },
          textColumn('SKU 编码 *', 'code', 180, 64, true),
          textColumn('SKU 名称 *', 'name', 220, 200, true),
          numberColumn('销售价（元）*', 'price', 2, MAX_EDITABLE_PRICE, true),
          numberColumn('可用库存 *', 'stock', 0, MAX_STOCK, true),
          numberColumn('划线价（元）', 'marketPrice', 2, undefined, false, true),
          numberColumn('成本价（元）', 'costPrice', 2, undefined, false, true),
          textColumn('商品条码', 'barCode', 180, 64),
          numberColumn('重量（kg）', 'weight', 6, 999999999999, false, true),
          numberColumn('体积（m³）', 'volume', 6, 999999999999, false, true),
          textColumn('SKU 图片 URL', 'image', 240, 500),
          ...(subCommission
            ? [
                numberColumn('一级佣金（元）', 'firstBrokeragePrice', 2, undefined, false, true),
                numberColumn('二级佣金（元）', 'secondBrokeragePrice', 2, undefined, false, true),
              ]
            : []),
        ];
        return (
          <Table<Row>
            className={styles.table}
            size="middle"
            rowKey="key"
            columns={columns}
            dataSource={fields}
            pagination={false}
            scroll={{ x: columns.reduce((sum, column) => sum + Number(column.width ?? 0), 0) }}
            locale={{ emptyText: '请选择规格并生成 SKU' }}
          />
        );
      }}
    </Form.List>
  );
}

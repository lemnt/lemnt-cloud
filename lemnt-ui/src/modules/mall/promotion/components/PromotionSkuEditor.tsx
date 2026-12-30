import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useEffect, useRef, useState } from 'react';
import { ProFormSelect } from '@ant-design/pro-components';
import { Alert, App, Button, Form, Input, InputNumber, Select, Space, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useAdminStepDirty, useAdminStepInitialValues } from '@/shared/components/AdminStepForm';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail, getSpuList } from '../../catalog/api/catalogApi';
import { catalogKeys } from '../../catalog/hooks/catalogKeys';
import type { Sku, Spu } from '../../catalog/types';
import {
  reconcilePromotionSelection,
  validatePromotionSelection,
  isOriginalPromotionSelection,
  type PromotionSkuKind,
  type PromotionSkuRow,
} from '../promotionSkuSelection';
import { campaignStockExample, skuRuleExample } from '../campaignRulePreview';
import styles from './promotionSkuEditor.module.css';

export { validatePromotionSelection } from '../promotionSkuSelection';

function specLabel(sku: Sku) {
  return sku.specs.length
    ? sku.specs.map((row) => `${row.specName}：${row.specValueName}`).join(' / ')
    : '默认规格';
}

/** 秒杀、拼团、积分只允许一个 SPU。更换商品时清空上一商品的活动行。 */
export function PromotionSpuSelect({ fixed = false }: { fixed?: boolean }) {
  const { can } = usePermission();
  const form = Form.useFormInstance();
  const dirty = useAdminStepDirty();
  const spuId = (Form.useWatch('spuId', { form, preserve: true }) ??
    form.getFieldValue('spuId')) as string | undefined;
  const detail = useQuery({
    queryKey: catalogKeys.spu(spuId ?? ''),
    queryFn: () => getSpuDetail(spuId!),
    enabled: Boolean(spuId) && can('product:spu:query'),
  });
  return (
    <ProFormSelect
      name="spuId"
      label="商品"
      showSearch
      debounceTime={300}
      tooltip={
        fixed
          ? '已有活动不更换商品，避免影响待付订单和退款回补。'
          : '更换商品将清空当前活动 SKU 选择，请重新配置。'
      }
      disabled={fixed || !can('product:spu:list')}
      params={{
        selected: spuId,
        selectedName: can('product:spu:query') ? detail.data?.name : undefined,
      }}
      request={async ({ keyWords }) => {
        if (!can('product:spu:list')) return [];
        const result = await getSpuList({ name: keyWords, pageNum: 1, pageSize: 100 });
        const options = result.data.map((row) => ({ label: row.name, value: row.id }));
        if (
          can('product:spu:query') &&
          spuId &&
          detail.data?.id === spuId &&
          !options.some((row) => row.value === spuId)
        )
          options.unshift({ label: detail.data.name, value: spuId });
        return options;
      }}
      fieldProps={{
        onChange: (next) => {
          if (next !== spuId) {
            form.setFieldValue('products', []);
            dirty?.();
          }
        },
      }}
      rules={[{ required: true }]}
    />
  );
}

/** 折扣允许多商品，当前搜索商品仅作为选择工具，不进入活动请求。 */
function DiscountProductPicker({
  value,
  onChange,
  detail,
}: {
  value?: string;
  onChange: (id: string) => void;
  detail?: Spu;
}) {
  const { can } = usePermission();
  const [keyword, setKeyword] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(keyword), 300);
    return () => clearTimeout(timer);
  }, [keyword]);
  const products = useQuery({
    queryKey: [...catalogKeys.all, 'promotion-sku-products', search],
    queryFn: () => getSpuList({ name: search, pageNum: 1, pageSize: 100 }),
    enabled: can('product:spu:list'),
  });
  const options = (can('product:spu:list') ? (products.data?.data ?? []) : []).map((row) => ({
    label: row.name,
    value: row.id,
  }));
  if (value && !options.some((row) => row.value === value))
    options.unshift({ label: detail?.id === value ? detail.name : `商品 ${value}`, value });
  return (
    <div className={styles.productPicker}>
      <Typography.Text strong>选择商品</Typography.Text>
      <Select<string>
        aria-label="选择商品"
        value={value}
        placeholder="搜索并选择商品"
        showSearch={{ filterOption: false, onSearch: setKeyword, searchValue: keyword }}
        options={options}
        loading={products.isFetching}
        disabled={!can('product:spu:list')}
        onChange={(id) => {
          setKeyword('');
          onChange(id);
        }}
      />
      {can('product:spu:list') && products.isError && (
        <Alert
          type="error"
          title="商品列表读取失败"
          action={<Button onClick={() => products.refetch()}>重试</Button>}
        />
      )}
    </div>
  );
}

function filterOptions(skus: Sku[]) {
  const options = new Map<string, string>();
  for (const sku of skus)
    for (const spec of sku.specs) {
      const key = JSON.stringify([spec.specName, spec.specValueName]);
      options.set(key, `${spec.specName}：${spec.specValueName}`);
    }
  return [...options].map(([value, label]) => ({ value, label }));
}

function matchesSpecFilters(sku: Sku, filters: string[]) {
  const groups = new Map<string, Set<string>>();
  for (const key of filters) {
    const [name, value] = JSON.parse(key) as [string, string];
    const values = groups.get(name) ?? new Set<string>();
    values.add(value);
    groups.set(name, values);
  }
  return [...groups].every(([name, values]) =>
    sku.specs.some((spec) => spec.specName === name && values.has(spec.specValueName)),
  );
}

/** 勾选真实 SKU，可按规格筛选；跨商品累计选择折扣 SKU。 */
export function PromotionSkuSelector({ kind }: { kind: PromotionSkuKind }) {
  const form = Form.useFormInstance();
  const dirty = useAdminStepDirty();
  const { can } = usePermission();
  const { message } = App.useApp();
  const rows = (Form.useWatch('products', { form, preserve: true }) ??
    form.getFieldValue('products') ??
    []) as PromotionSkuRow[];
  const singleSpu = (Form.useWatch('spuId', { form, preserve: true }) ??
    form.getFieldValue('spuId')) as string | undefined;
  const [active, setActive] = useState<string>();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<string[]>([]);
  const [filterProduct, setFilterProduct] = useState<string>();
  const drafts = useRef(new Map<string, PromotionSkuRow>());
  const spuId = kind === 'discount' ? (active ?? rows[0]?.spuId) : singleSpu;
  const skuDetail = useQuery({
    queryKey: catalogKeys.spu(spuId ?? ''),
    queryFn: () => getSpuDetail(spuId!),
    enabled: Boolean(spuId) && can('product:spu:query'),
  });
  const all =
    can('product:spu:query') && skuDetail.data && skuDetail.data.id === spuId
      ? skuDetail.data.skus
      : [];
  // 更换商品不把前一个商品的搜索词/规格筛选带入新商品。
  const activeFilters = filterProduct === spuId ? filters : [];
  const activeSearch = filterProduct === spuId ? search : '';
  const shown = all
    .filter(
      (sku) =>
        !activeSearch ||
        `${sku.name} ${sku.code} ${specLabel(sku)}`
          .toLowerCase()
          .includes(activeSearch.toLowerCase()),
    )
    .filter((sku) => matchesSpecFilters(sku, activeFilters));
  const selected = rows
    .filter((row) => kind !== 'discount' || row.spuId === spuId)
    .map((row) => row.skuId);
  const protectedIds = rows
    .filter((row) => (kind === 'seckill' || kind === 'point') && row.expectedStock !== undefined)
    .map((row) => row.skuId);
  const ready = Boolean(
    spuId && can('product:spu:query') && skuDetail.isSuccess && skuDetail.data?.id === spuId,
  );
  function select(ids: string[]) {
    if (!spuId || !ready) return;
    try {
      const current = (form.getFieldValue('products') ?? []) as PromotionSkuRow[];
      for (const row of current) drafts.current.set(`${row.spuId ?? spuId}:${row.skuId}`, row);
      const cached = [...drafts.current]
        .filter(([key]) => key.startsWith(`${spuId}:`))
        .map(([, row]) => row);
      const next = reconcilePromotionSelection(
        kind,
        spuId,
        current,
        [...protectedIds, ...ids],
        [...new Set([...protectedIds, ...all.map((sku) => sku.id)])],
        cached,
      );
      form.setFieldValue('products', next);
      form.setFields(
        form
          .getFieldsError()
          .filter((field) => field.name[0] === 'products')
          .map(({ name }) => ({ name, errors: [], warnings: [] })),
      );
      dirty?.();
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : String(reason));
    }
  }
  const columns: TableColumnsType<Sku> = [
    { title: 'SKU 编码', dataIndex: 'code', width: 140 },
    { title: 'SKU 名称', dataIndex: 'name', width: 180 },
    { title: '规格', render: (_, sku) => specLabel(sku), width: 240 },
    { title: '原价（元）', dataIndex: 'price', width: 116 },
    { title: '可用库存', dataIndex: 'stock', width: 110 },
  ];
  return (
    <>
      {kind === 'discount' && (
        <DiscountProductPicker
          value={spuId}
          onChange={setActive}
          detail={can('product:spu:query') ? skuDetail.data : undefined}
        />
      )}
      {!can('product:spu:query') && (
        <Alert type="warning" title="读取商品 SKU 需要商品详情查询权限" />
      )}
      {!spuId && <Alert type="info" title="请先选择商品" />}
      {can('product:spu:query') && skuDetail.isError && (
        <Alert
          type="error"
          title="SKU 读取失败"
          action={<Button onClick={() => skuDetail.refetch()}>重试</Button>}
        />
      )}
      <div className={styles.filters}>
        <Input
          aria-label="搜索SKU/名称/规格"
          placeholder="搜索 SKU 编码、名称或规格"
          value={activeSearch}
          allowClear
          disabled={!ready}
          onChange={(event) => {
            if (filterProduct !== spuId) setFilters([]);
            setFilterProduct(spuId);
            setSearch(event.target.value);
          }}
        />
        <Select<string[]>
          aria-label="按规格筛选"
          placeholder="按规格筛选（可多选）"
          mode="multiple"
          value={activeFilters}
          options={filterOptions(all)}
          disabled={!ready}
          onChange={(values) => {
            if (filterProduct !== spuId) setSearch('');
            setFilterProduct(spuId);
            setFilters(values);
          }}
          allowClear
        />
      </div>
      <div className={styles.actions}>
        <Typography.Text strong>
          共选择 {rows.length} 个 SKU（当前商品 {selected.length} 个）
        </Typography.Text>
        <Space wrap>
          <Button disabled={!ready || !all.length} onClick={() => select(all.map((sku) => sku.id))}>
            全选当前商品
          </Button>
          {(activeFilters.length > 0 || activeSearch) && (
            <Button
              disabled={!ready || !shown.length}
              onClick={() =>
                select([
                  ...selected.filter((id) => all.some((sku) => sku.id === id)),
                  ...shown.map((sku) => sku.id),
                ])
              }
            >
              全选筛选结果
            </Button>
          )}
          <Button disabled={!ready || !selected.length} onClick={() => select([])}>
            {protectedIds.length ? '清除新增 SKU' : '清空当前商品'}
          </Button>
        </Space>
      </div>
      <Table<Sku>
        size="middle"
        rowKey="id"
        columns={columns}
        dataSource={shown}
        loading={skuDetail.isFetching}
        pagination={shown.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
        rowSelection={{
          selectedRowKeys: selected,
          preserveSelectedRowKeys: true,
          getCheckboxProps: (sku) => ({ disabled: !ready || protectedIds.includes(sku.id) }),
          onChange: (keys) =>
            select(
              keys.filter(
                (key): key is string =>
                  typeof key === 'string' && all.some((sku) => sku.id === key),
              ),
            ),
        }}
        locale={{ emptyText: !spuId ? '请选择商品' : '没有符合条件的 SKU' }}
      />
    </>
  );
}

type EditableField =
  | 'seckillPrice'
  | 'combinationPrice'
  | 'exchangeCount'
  | 'point'
  | 'price'
  | 'stock'
  | 'discountPrice'
  | 'discountRate';
interface FieldSpec {
  field: EditableField;
  label: string;
  min?: number;
}
const fieldsByKind: Record<PromotionSkuKind, FieldSpec[]> = {
  seckill: [
    { field: 'seckillPrice', label: '秒杀价（元）' },
    { field: 'stock', label: '秒杀库存', min: 0 },
  ],
  combination: [{ field: 'combinationPrice', label: '拼团价（元）' }],
  point: [
    { field: 'exchangeCount', label: '可兑换次数', min: 1 },
    { field: 'point', label: '所需积分', min: 0 },
    { field: 'price', label: '补差金额（元，可为0）' },
    { field: 'stock', label: '库存', min: 0 },
  ],
  discount: [
    { field: 'discountRate', label: '折扣（折，例如8）' },
    { field: 'discountPrice', label: '每件减价金额（元）' },
  ],
};
const MAX_COUNT = 2147483647;

function fieldRules(field: FieldSpec) {
  return [
    { required: true, message: `请填写${field.label}` },
    ...(field.min === undefined
      ? []
      : [
          {
            validator: (_: unknown, value: unknown) =>
              typeof value === 'number' &&
              Number.isSafeInteger(value) &&
              value >= field.min! &&
              value <= MAX_COUNT
                ? Promise.resolve()
                : Promise.reject(
                    new Error(`${field.label}须为 ${field.min} 至 ${MAX_COUNT} 的整数`),
                  ),
          },
        ]),
  ];
}

/** 已选 SKU 的实际经营配置；金额用文本输入保留后端要求的精确十进制。 */
export function PromotionSkuTable({ kind }: { kind: PromotionSkuKind }) {
  const form = Form.useFormInstance();
  const dirty = useAdminStepDirty();
  const { can } = usePermission();
  const rows = (Form.useWatch('products', { form, preserve: true }) ??
    form.getFieldValue('products') ??
    []) as PromotionSkuRow[];
  const singleSpu = (Form.useWatch('spuId', { form, preserve: true }) ??
    form.getFieldValue('spuId')) as string | undefined;
  const ids = [
    ...new Set(
      kind === 'discount'
        ? rows.map((row) => row.spuId).filter((id): id is string => Boolean(id))
        : singleSpu
          ? [singleSpu]
          : [],
    ),
  ];
  const details = useQueries({
    queries: ids.map((id) => ({
      queryKey: catalogKeys.spu(id),
      queryFn: () => getSpuDetail(id),
      enabled: can('product:spu:query'),
    })),
  });
  const bySpu = new Map(
    can('product:spu:query')
      ? details.flatMap((detail) => (detail.data ? [[detail.data.id, detail.data] as const] : []))
      : [],
  );
  // 未改变的历史活动 SKU 可以继续调整活动规则；没有商品详情权限时不展示缓存商品资料，
  // 新增/更换 SKU 则必须由有权限的真实商品查询确认。
  const initial = useAdminStepInitialValues<{ spuId?: string; products?: PromotionSkuRow[] }>();
  const original = useRef(initial ?? { spuId: singleSpu, products: rows }).current;
  const isOriginal = (row: PromotionSkuRow) =>
    isOriginalPromotionSelection(kind, row, original, singleSpu);
  const spuOf = (row: PromotionSkuRow) => (kind === 'discount' ? row.spuId : singleSpu) ?? '';
  const ready =
    can('product:spu:query') &&
    ids.every((id) => bySpu.has(id)) &&
    details.every((detail) => detail.isSuccess);
  const findSku = (row: PromotionSkuRow) =>
    bySpu.get(spuOf(row))?.skus.find((sku) => sku.id === row.skuId);
  const [batchField, setBatchField] = useState<EditableField>(fieldsByKind[kind][0].field);
  const [batchValue, setBatchValue] = useState<string | number | null>(null);
  const selectedField = fieldsByKind[kind].find((field) => field.field === batchField)!;
  const batchValid =
    selectedField.min === undefined
      ? typeof batchValue === 'string' && batchValue.trim().length > 0
      : typeof batchValue === 'number' &&
        Number.isSafeInteger(batchValue) &&
        batchValue >= selectedField.min &&
        batchValue <= MAX_COUNT;
  const stockExample =
    kind === 'point' || kind === 'seckill' ? campaignStockExample(kind, rows) : undefined;
  function applyBatch() {
    if (!ready || !rows.length || !batchValid) return;
    const changes = rows.flatMap((_, index) => [
      ...(kind === 'discount'
        ? [
            {
              name: ['products', index, 'discountType'],
              value: batchField === 'discountPrice' ? 'PRICE' : 'PERCENT',
              errors: [],
              warnings: [],
            },
          ]
        : []),
      { name: ['products', index, batchField], value: batchValue, errors: [], warnings: [] },
    ]);
    form.setFields(changes);
    dirty?.();
  }
  return (
    <>
      {!can('product:spu:query') && (
        <Alert type="warning" title="读取商品 SKU 需要商品详情查询权限" />
      )}
      {can('product:spu:query') && details.some((detail) => detail.isError) && (
        <Alert
          type="error"
          title="已选 SKU 读取失败"
          action={
            <Button
              onClick={() =>
                details
                  .filter((detail) => detail.isError)
                  .forEach((detail) => void detail.refetch())
              }
            >
              重试
            </Button>
          }
        />
      )}
      {rows.some((row) => bySpu.has(spuOf(row)) && !findSku(row)) && (
        <Alert type="error" title="存在已失效或不属于所选商品的 SKU，请返回上一步重新选择" />
      )}
      <div className={styles.batch}>
        <Select<EditableField>
          aria-label="批量配置字段"
          value={batchField}
          options={fieldsByKind[kind].map((field) => ({ value: field.field, label: field.label }))}
          onChange={(field) => {
            setBatchField(field);
            setBatchValue(null);
          }}
        />
        {selectedField.min === undefined ? (
          <Input
            aria-label="批量配置值"
            value={typeof batchValue === 'string' ? batchValue : ''}
            placeholder={selectedField.label}
            onChange={(event) => setBatchValue(event.target.value)}
          />
        ) : (
          <InputNumber
            aria-label="批量配置值"
            value={typeof batchValue === 'number' ? batchValue : null}
            placeholder={selectedField.label}
            min={selectedField.min}
            max={MAX_COUNT}
            precision={0}
            onChange={setBatchValue}
          />
        )}
        <Button disabled={!ready || !rows.length || !batchValid} onClick={applyBatch}>
          应用到全部 SKU
        </Button>
        <Typography.Text type="secondary">已选择 {rows.length} 个 SKU</Typography.Text>
      </div>
      <Alert
        type={stockExample?.valid === false ? 'warning' : 'info'}
        showIcon
        title={`本次配置影响 ${rows.length} 个 SKU`}
        description={
          kind === 'point'
            ? stockExample?.valid
              ? `配置兑换库存 ${stockExample.stock} 件；若全部按配置兑换，共需 ${stockExample.point} 积分及 ¥${stockExample.cash} 补差（不代表实际成交）。`
              : '新增活动库存合计须大于 0，已有活动允许售罄；库存合计不得超过 2147483647。'
            : kind === 'seckill'
              ? `配置秒杀库存合计：${stockExample?.stock ?? '待填写'} 件，新增须为正数，已建活动允许为零；不得超过 2147483647。未改库存时保留实时可用库存。`
              : kind === 'discount'
                ? '按购买 1 件预览优惠价格（金额向下保留两位）；会员价、其他优惠和活动冲突仍由服务端计算。'
                : '拼团价按单件预览，实际成团和商品库存由服务端校验。'
        }
      />
      <Form.List
        name="products"
        rules={[
          {
            validator: async (_, value: PromotionSkuRow[]) => {
              validatePromotionSelection(kind, value, singleSpu);
              if (
                (kind === 'point' || kind === 'seckill') &&
                campaignStockExample(kind, value)?.valid === false &&
                !(
                  value.some((row) => row.expectedStock !== undefined) &&
                  value.every((row) => row.stock === 0)
                )
              )
                throw new Error('活动库存合计超过允许范围');
              for (const row of value) {
                if (bySpu.has(spuOf(row))) {
                  if (!findSku(row)) throw new Error('存在已失效或不属于所选商品的 SKU');
                } else if (!isOriginal(row)) {
                  throw new Error('新增 SKU 需要读取有效的商品详情');
                }
              }
            },
          },
        ]}
      >
        {(fields, _, { errors }) => {
          type Row = (typeof fields)[number];
          const input = (field: FieldSpec, row: Row) => (
            <Form.Item name={[row.name, field.field]} rules={fieldRules(field)}>
              {field.min === undefined ? (
                <Input
                  aria-label={`SKU ${rows[row.name]?.skuId} ${field.label}`}
                  placeholder={field.label}
                />
              ) : (
                <InputNumber
                  aria-label={`SKU ${rows[row.name]?.skuId} ${field.label}`}
                  min={field.min}
                  max={MAX_COUNT}
                  precision={0}
                />
              )}
            </Form.Item>
          );
          const columns: TableColumnsType<Row> = [
            {
              title: '已选 SKU',
              width: 300,
              key: 'sku',
              render: (_, field) => {
                const row = rows[field.name];
                const sku = row ? findSku(row) : undefined;
                const spu = row
                  ? bySpu.get((kind === 'discount' ? row.spuId : singleSpu) ?? '')
                  : undefined;
                return (
                  <div className={styles.skuLabel}>
                    <Form.Item name={[field.name, 'skuId']} hidden rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                    {(kind === 'seckill' || kind === 'point') && (
                      <Form.Item name={[field.name, 'expectedStock']} hidden>
                        <InputNumber />
                      </Form.Item>
                    )}
                    {kind === 'discount' && (
                      <Form.Item name={[field.name, 'spuId']} hidden rules={[{ required: true }]}>
                        <Input />
                      </Form.Item>
                    )}
                    <Typography.Text strong>
                      {sku?.name ?? `SKU ${row?.skuId ?? '—'}`}
                    </Typography.Text>
                    <Typography.Text type="secondary">
                      {spu?.name ?? '—'} · {sku ? specLabel(sku) : '规格未知'}
                    </Typography.Text>
                    {sku && <Typography.Text type="secondary">{sku.code}</Typography.Text>}
                  </div>
                );
              },
            },
            {
              title: '原价（元）',
              key: 'original',
              width: 116,
              render: (_, row) => findSku(rows[row.name] ?? { skuId: '' })?.price ?? '—',
            },
            {
              title: '可用库存',
              key: 'available',
              width: 110,
              render: (_, row) => findSku(rows[row.name] ?? { skuId: '' })?.stock ?? '—',
            },
          ];
          if (kind === 'discount') {
            columns.push(
              {
                title: '优惠方式',
                key: 'discountType',
                width: 160,
                render: (_, row) => (
                  <Form.Item
                    name={[row.name, 'discountType']}
                    rules={[{ required: true, message: '请选择优惠方式' }]}
                  >
                    <Select
                      aria-label={`SKU ${rows[row.name]?.skuId} 优惠方式`}
                      options={[
                        { value: 'PRICE', label: '减价' },
                        { value: 'PERCENT', label: '打折' },
                      ]}
                    />
                  </Form.Item>
                ),
              },
              {
                title: '优惠值',
                key: 'discountValue',
                width: 220,
                render: (_, row) =>
                  input(
                    fieldsByKind.discount[rows[row.name]?.discountType === 'PRICE' ? 1 : 0],
                    row,
                  ),
              },
            );
          } else {
            columns.push(
              ...fieldsByKind[kind].map((field) => ({
                title: field.label,
                key: field.field,
                width: 180,
                render: (_: unknown, row: Row) => input(field, row),
              })),
            );
          }
          columns.push({
            title: kind === 'point' ? '单件兑换预览' : '单件活动价预览',
            key: 'rulePreview',
            width: 258,
            render: (_, field) => {
              const row = rows[field.name];
              if (!row) return '—';
              return skuRuleExample(kind, row, findSku(row)?.price);
            },
          });
          return (
            <>
              <Table<Row>
                size="middle"
                className={styles.rulesTable}
                columns={columns}
                rowKey="key"
                dataSource={fields}
                pagination={false}
                loading={details.some((detail) => detail.isFetching)}
                locale={{ emptyText: '请返回上一步选择 SKU' }}
              />
              <Form.ErrorList errors={errors} />
            </>
          );
        }}
      </Form.List>
    </>
  );
}

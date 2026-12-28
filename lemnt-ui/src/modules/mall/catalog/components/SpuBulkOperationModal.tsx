import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { usePermission } from '@/shared/hooks/usePermission';
import { listContextEpoch } from '@/shared/listContext/listContextMemory';
import { adjustProductStock, getSpusForStock, moveProductCategory } from '../api/productBulkApi';
import {
  availableCategoryOptions,
  MAX_BULK_SKUS,
  runProductOperations,
  stockPreview,
  targetStock,
} from '../batchProductOperations';
import { MAX_STOCK } from '../constants';
import { catalogKeys } from '../hooks/catalogKeys';
import type {
  CategoryOperation,
  OperationResult,
  ProductOperation,
  StockOperation,
  StockPreviewRow,
} from '../batchProductOperations';
import type { Category, Spu } from '../types';

interface SpuBulkOperationModalProps {
  mode: 'stock' | 'category';
  products: Spu[];
  categories: Category[];
  onClose: () => void;
  onFinished: (anyApplied: boolean) => Promise<void>;
}

type SubmittedBatch =
  | { mode: 'stock'; operations: StockOperation[] }
  | { mode: 'category'; operations: CategoryOperation[] };

const statusLabels = {
  pending: { text: '待处理', color: 'default' },
  applied: { text: '已成功', color: 'success' },
  rejected: { text: '已拒绝', color: 'error' },
  unknown: { text: '待核验', color: 'warning' },
  skipped: { text: '未提交', color: 'default' },
};

export function SpuBulkOperationModal({
  mode,
  products,
  categories,
  onClose,
  onFinished,
}: SpuBulkOperationModalProps) {
  const { can } = usePermission();
  const { modal } = App.useApp();
  const [epoch] = useState(listContextEpoch);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [delta, setDelta] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [categoryId, setCategoryId] = useState<string>();
  const [submitted, setSubmitted] = useState<SubmittedBatch>();
  const [results, setResults] = useState<Record<string, OperationResult>>({});
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const permitted =
    can('product:spu:list') &&
    can('product:spu:edit') &&
    (mode === 'stock' ? can('product:spu:query') : can('product:category:list'));
  const ids = products.map((product) => product.id);
  const preview = useQuery({
    queryKey: catalogKeys.bulkStockPreview(ids),
    queryFn: () => getSpusForStock(ids),
    enabled: mode === 'stock' && !submitted && permitted,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const stockRows = stockPreview(preview.data ?? [], ids);
  const targets = stockRows.filter((sku) => selectedIds.includes(sku.id));
  const categoryOptions = availableCategoryOptions(categories);
  const categoryName = (id: string) =>
    categoryOptions.find((option) => option.value === id)?.label ??
    categories.find((category) => category.id === id)?.name ??
    id;
  const eligibleCategoryProducts = products.filter((product) => product.categoryId !== categoryId);
  const stockReady =
    preview.isSuccess &&
    !preview.isFetching &&
    targets.length > 0 &&
    targets.length === selectedIds.length &&
    targets.length <= MAX_BULK_SKUS &&
    delta != null &&
    reason.trim().length > 0 &&
    targets.every((row) => targetStock(row.stock, delta) !== undefined);
  const categoryReady =
    categoryOptions.some((option) => option.value === categoryId) &&
    eligibleCategoryProducts.length > 0;
  const missing = ids.filter(
    (id) =>
      !preview.data?.some(
        (product) =>
          product.id === id &&
          product.status !== 'RECYCLED' &&
          product.skus.some((sku) => sku.spuId === id),
      ),
  );
  const canContinue = () => mounted.current && epoch === listContextEpoch() && permitted;

  async function run(batch: SubmittedBatch, retryIds?: string[]) {
    if (lock.current || !canContinue()) return;
    lock.current = true;
    setBusy(true);
    const next = { ...results };
    let anyApplied = false;
    const onResult = (result: OperationResult) => {
      next[result.id] = result;
      if (result.status === 'applied') anyApplied = true;
      if (canContinue()) setResults({ ...next });
    };
    const selected = <T extends ProductOperation>(operations: T[]) =>
      retryIds ? operations.filter((operation) => retryIds.includes(operation.id)) : operations;
    try {
      if (batch.mode === 'stock') {
        await runProductOperations(
          selected(batch.operations),
          adjustProductStock,
          canContinue,
          onResult,
        );
      } else {
        await runProductOperations(
          selected(batch.operations),
          moveProductCategory,
          canContinue,
          onResult,
        );
      }
      if (canContinue()) await onFinished(anyApplied);
    } finally {
      lock.current = false;
      if (mounted.current && epoch === listContextEpoch()) setBusy(false);
    }
  }

  function submit() {
    if (submitted || lock.current || !canContinue()) return;
    let batch: SubmittedBatch;
    if (mode === 'stock') {
      if (!stockReady || delta == null) return;
      const requestNo = crypto.randomUUID();
      batch = {
        mode: 'stock',
        operations: targets.map((row) => ({
          id: row.id,
          spuId: row.spuId,
          label: `${row.spuName} / ${row.skuName}（${row.skuCode}）`,
          requestNo,
          expectedStock: row.stock,
          delta,
          reason: reason.trim(),
        })),
      };
    } else {
      if (!categoryReady || !categoryId) return;
      batch = {
        mode: 'category',
        operations: eligibleCategoryProducts.map((product) => ({
          id: product.id,
          spuId: product.id,
          label: product.name,
          expectedCategoryId: product.categoryId,
          targetCategoryId: categoryId,
        })),
      };
    }
    setSubmitted(batch);
    void run(batch);
  }

  const operations = submitted?.operations ?? [];
  const unknownIds = operations
    .filter((operation) => results[operation.id]?.status === 'unknown')
    .map((operation) => operation.id);
  const applied = operations.filter(
    (operation) => results[operation.id]?.status === 'applied',
  ).length;
  const rejected = operations.filter(
    (operation) => results[operation.id]?.status === 'rejected',
  ).length;
  const remaining = operations.length - applied - rejected - unknownIds.length;
  const close = () => {
    if (busy) return;
    if (unknownIds.length && mode === 'stock') {
      modal.confirm({
        title: '还有库存调整结果待核验',
        content:
          '关闭后不会自动再次提交，但将失去本次页面中的原请求重试入口，请先复制请求编号及结果并人工核验。',
        okText: '仍然关闭',
        cancelText: '继续核验',
        onOk: onClose,
      });
    } else onClose();
  };
  const stockColumns: TableColumnsType<StockPreviewRow> = [
    { title: '商品', dataIndex: 'spuName', width: 180, ellipsis: true },
    { title: 'SKU名称', dataIndex: 'skuName', width: 170 },
    { title: 'SKU编码', dataIndex: 'skuCode', width: 140 },
    { title: '当前可用库存', dataIndex: 'stock', width: 114, align: 'right' },
    {
      title: '调整后预览',
      width: 120,
      align: 'right',
      render: (_, row) => {
        if (!selectedIds.includes(row.id)) return '—';
        const value = targetStock(row.stock, delta);
        return value == null ? <Typography.Text type="danger">无效</Typography.Text> : value;
      },
    },
  ];

  return (
    <Modal
      open
      title={mode === 'stock' ? '批量调整可用库存' : '批量移动商品分类'}
      width={940}
      maskClosable={false}
      keyboard={!busy}
      closable={!busy}
      onCancel={busy ? undefined : close}
      footer={
        submitted ? (
          <Space>
            {mode === 'stock' && unknownIds.length > 0 && (
              <Button
                loading={busy}
                disabled={!permitted}
                onClick={() => run(submitted, unknownIds)}
              >
                使用原请求编号核验/重试 {unknownIds.length} 项
              </Button>
            )}
            <Button type="primary" disabled={busy} onClick={close}>
              关闭结果
            </Button>
          </Space>
        ) : (
          <Space>
            <Button onClick={onClose}>取消</Button>
            <Button
              type="primary"
              disabled={!permitted || !(mode === 'stock' ? stockReady : categoryReady)}
              onClick={submit}
            >
              {mode === 'stock'
                ? `确认调整 ${targets.length} 个 SKU`
                : `确认移动 ${eligibleCategoryProducts.length} 件商品`}
            </Button>
          </Space>
        )
      }
    >
      {!permitted && <Alert type="error" title="当前没有所需操作权限" />}
      {submitted ? (
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          <Alert
            type={unknownIds.length || rejected ? 'warning' : busy ? 'info' : 'success'}
            title={`成功 ${applied} 项 · 拒绝 ${rejected} 项 · 待核验 ${unknownIds.length} 项 · 其余 ${remaining} 项`}
            description={
              mode === 'stock'
                ? '已成功或已拒绝的请求不会再次提交。待核验项使用原请求编号重放，不会重复增减库存；关闭之前建议完成核验。调整后库存为当次处理结果，不是实时库存。'
                : '分类更新按原分类条件执行。未确认结果请刷新商品列表核对，不要盲目重复执行。'
            }
          />
          {submitted.mode === 'stock' && (
            <Space wrap>
              <Typography.Text copyable={{ text: submitted.operations[0]?.requestNo }}>
                调整请求编号：{submitted.operations[0]?.requestNo}
              </Typography.Text>
              <Typography.Text
                copyable={{
                  text: JSON.stringify(
                    submitted.operations.map((operation) => ({
                      ...operation,
                      result: results[operation.id]?.status ?? 'pending',
                    })),
                  ),
                }}
              >
                复制本次请求及处理结果
              </Typography.Text>
            </Space>
          )}
          <Table<ProductOperation>
            rowKey="id"
            size="small"
            dataSource={operations}
            pagination={{ pageSize: 10 }}
            columns={[
              { title: '对象', dataIndex: 'label' },
              { title: '编号', dataIndex: 'id', width: 185 },
              {
                title: '状态',
                width: 100,
                render: (_, row) => {
                  const status = statusLabels[results[row.id]?.status ?? 'pending'];
                  return <Tag color={status.color}>{status.text}</Tag>;
                },
              },
              {
                title: '处理结果',
                render: (_, row) => {
                  const result = results[row.id];
                  return result
                    ? result.message +
                        (result.resultingStock == null ? '' : `（库存 ${result.resultingStock}）`)
                    : '待处理';
                },
              },
            ]}
          />
        </Space>
      ) : mode === 'stock' ? (
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          <Alert
            type="info"
            title="只增减当前可用库存，不改变订单预占数量、商品售价或 SKU 规格。"
            description="勾选 SKU 后填写统一增减数量与原因，确认预览再提交。订单占用导致库存发生变化的 SKU 会被服务端拒绝；每个 SKU 单独处理，其他成功项不回滚。"
          />
          {preview.isError && (
            <Alert
              type="error"
              title="SKU 预览读取失败，不能调整"
              action={
                <Button
                  onClick={() => {
                    setSelectedIds([]);
                    void preview.refetch();
                  }}
                >
                  重新读取
                </Button>
              }
            />
          )}
          {preview.isSuccess && missing.length > 0 && (
            <Alert
              type="warning"
              title={`${missing.length} 件商品无可维护 SKU 或已回收，不会调整这些商品。`}
            />
          )}
          <Space wrap>
            <Typography.Text>增减数量（件）</Typography.Text>
            <InputNumber
              aria-label="库存增减数量"
              value={delta}
              min={-MAX_STOCK}
              max={MAX_STOCK}
              precision={0}
              placeholder="正数增加，负数减少"
              onChange={setDelta}
            />
            <Typography.Text>原因</Typography.Text>
            <Input
              aria-label="库存调整原因"
              value={reason}
              maxLength={200}
              placeholder="说明补货、盘点等原因"
              onChange={(event) => setReason(event.target.value)}
            />
          </Space>
          <Typography.Text>
            已选 {targets.length} / {MAX_BULK_SKUS} 个 SKU
          </Typography.Text>
          <Table<StockPreviewRow>
            rowKey="id"
            size="small"
            loading={preview.isFetching}
            dataSource={stockRows}
            columns={stockColumns}
            pagination={{ pageSize: 10 }}
            rowSelection={{
              selectedRowKeys: selectedIds,
              preserveSelectedRowKeys: true,
              onChange: (keys) => {
                if (keys.length <= MAX_BULK_SKUS) setSelectedIds(keys.map(String));
              },
              getCheckboxProps: (row) => ({
                disabled: !selectedIds.includes(row.id) && selectedIds.length >= MAX_BULK_SKUS,
              }),
            }}
          />
        </Space>
      ) : (
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          <Alert
            type="info"
            title="仅修改商品所属分类，商品资料、规格及库存保持不变。"
            description="目标分类和父分类必须启用。原分类在预览后发生变化的商品将被拒绝，结果逐件显示。"
          />
          <Select<string>
            aria-label="目标分类"
            value={categoryId}
            placeholder="请选择目标分类"
            options={categoryOptions}
            showSearch={{ optionFilterProp: 'label' }}
            onChange={setCategoryId}
            style={{ width: '100%' }}
          />
          <Table<Spu>
            rowKey="id"
            size="small"
            dataSource={products}
            pagination={{ pageSize: 10 }}
            columns={[
              { title: '商品名称', dataIndex: 'name' },
              { title: '编码', dataIndex: 'code' },
              { title: '原分类', render: (_, row) => categoryName(row.categoryId) },
              {
                title: '目标分类',
                render: (_, row) =>
                  categoryId
                    ? row.categoryId === categoryId
                      ? '已有目标分类，无需移动'
                      : categoryName(categoryId)
                    : '—',
              },
            ]}
          />
        </Space>
      )}
    </Modal>
  );
}

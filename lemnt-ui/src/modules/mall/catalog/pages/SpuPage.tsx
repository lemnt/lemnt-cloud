import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Popconfirm, Result, Space } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  getSpuList,
  getSpuStatusCounts,
  getCategoryList,
  getBrandList,
  updateSpuShelf,
  recycleSpu,
  restoreSpu,
  deleteSpu,
} from '../api/catalogApi';
import { exportSpus } from '../api/spuExportApi';
import { catalogKeys } from '../hooks/catalogKeys';
import { spuStatusEnum } from '../constants';
import { requireWriteSuccess } from '../catalogValidation';
import { SpuSkuPreview } from '../components/SpuSkuTable';
import { SpuBulkOperationModal } from '../components/SpuBulkOperationModal';
import { MAX_BULK_SPUS_FOR_STOCK } from '../batchProductOperations';
import type { Spu, SpuFilter, SpuStatus, SpuStockStatus } from '../types';

/** 按真实状态计数管理商品，回收、恢复及删除保留服务端状态约束。 */
export default function SpuPage() {
  const { can } = usePermission(),
    client = useQueryClient(),
    { message } = App.useApp();
  const [filters, setFilters] = useAdminListState<SpuFilter>('filters', {});
  const [params, setParams] = useSearchParams();
  const rawStatus = params.get('status');
  const status =
    rawStatus === 'all' ||
    rawStatus === 'OFF_SHELF' ||
    rawStatus === 'RECYCLED' ||
    rawStatus === 'SOLD_OUT' ||
    rawStatus === 'LOW_STOCK'
      ? rawStatus
      : 'ON_SHELF';
  const [expanded, setExpanded] = useState<string>();
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkOperation, setBulkOperation] = useState<{
    mode: 'stock' | 'category';
    products: Spu[];
  }>();
  const [batchBusy, setBatchBusy] = useState(false);
  const batchLock = useRef(false);
  const [pageState, setPageState] = useAdminListState('page', { status, pageNum: 1, pageSize: 20 });
  const page = {
    pageNum: pageState.status === status ? pageState.pageNum : 1,
    pageSize: pageState.pageSize,
  };
  const setPage = (next: { pageNum: number; pageSize: number }) =>
    setPageState({ ...next, status });
  const navigate = useNavigate();
  const stockStatus =
    status === 'SOLD_OUT' || status === 'LOW_STOCK' ? (status as SpuStockStatus) : undefined;
  const query = {
    ...filters,
    status: stockStatus || status === 'all' ? undefined : (status as SpuStatus),
    stockStatus,
    ...page,
  };
  const rows = useQuery({
    queryKey: catalogKeys.spus(query),
    queryFn: () => getSpuList(query),
    enabled: can('product:spu:list'),
  });
  const counts = useQuery({
    queryKey: catalogKeys.counts(filters),
    queryFn: () => getSpuStatusCounts(filters),
    enabled: can('product:spu:list'),
  });
  const categories = useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: getCategoryList,
    enabled: can('product:spu:list') && can('product:category:list'),
  });
  const brands = useQuery({
    queryKey: catalogKeys.brands(),
    queryFn: getBrandList,
    enabled: can('product:spu:list') && can('product:brand:list'),
  });
  const exportFile = useMutation({ mutationFn: () => exportSpus(query) });
  const shelf = useMutation({
    mutationFn: ({ id, onShelf }: { id: string; onShelf: boolean }) => updateSpuShelf(id, onShelf),
  });
  const recycle = useMutation({ mutationFn: recycleSpu });
  const restore = useMutation({ mutationFn: restoreSpu });
  const remove = useMutation({ mutationFn: deleteSpu });
  const busy =
    Boolean(bulkOperation) ||
    batchBusy ||
    shelf.isPending ||
    recycle.isPending ||
    restore.isPending ||
    remove.isPending;
  const selectedRows = (rows.data?.data ?? []).filter((row) => selected.includes(row.id));
  const batchReady =
    selectedRows.length > 0 &&
    selectedRows.length === selected.length &&
    rows.isSuccess &&
    !rows.isFetching &&
    selectedRows.every((row) => row.status !== 'RECYCLED');
  const canBatchShelf = (onShelf: boolean) =>
    selectedRows.length > 0 &&
    selectedRows.length === selected.length &&
    selectedRows.every((row) => row.status === (onShelf ? 'OFF_SHELF' : 'ON_SHELF'));
  async function batchShelf(onShelf: boolean) {
    if (batchLock.current || busy || !can('product:spu:edit') || !canBatchShelf(onShelf)) return;
    batchLock.current = true;
    setBatchBusy(true);
    const failed: string[] = [];
    const targets = selectedRows.map((row) => row.id);
    try {
      // Existing shelf API is called once per selected SPU. Partial failures are not reported as success.
      for (const id of targets) {
        try {
          if (!can('product:spu:edit')) throw Error('没有商品编辑权限');
          requireWriteSuccess((await updateSpuShelf(id, onShelf)).data);
        } catch {
          failed.push(id);
        }
      }
      setSelected(failed);
      const succeeded = targets.length - failed.length;
      if (failed.length)
        message.warning(`已成功 ${succeeded} 件，失败 ${failed.length} 件；请刷新后核验失败商品。`);
      else message.success(`已${onShelf ? '上架' : '下架'} ${succeeded} 件商品`);
      await refresh(succeeded > 0);
    } finally {
      setBatchBusy(false);
      batchLock.current = false;
    }
  }
  async function refresh(afterWrite = false) {
    try {
      await client.invalidateQueries({ queryKey: catalogKeys.all }, { throwOnError: true });
    } catch (reason) {
      message.warning(`${afterWrite ? '操作成功，但' : ''}刷新失败：${String(reason)}`);
    }
  }
  /** 状态操作使记录移出当前分组时，最后一页仅剩一条则退回上一页。 */
  async function afterTransition() {
    if (rows.data?.data.length === 1 && page.pageNum > 1)
      setPage({ ...page, pageNum: page.pageNum - 1 });
    await refresh(true);
  }
  const columns: ProColumns<Spu>[] = [
    {
      title: '商品搜索',
      order: 3,
      dataIndex: 'keyword',
      hideInTable: true,
      fieldProps: (form) => ({
        placeholder: '名称 / 关键字 / 编码 / ID',
        maxLength: 200,
        onPressEnter: (event: React.KeyboardEvent<HTMLInputElement>) => {
          if (event.nativeEvent.isComposing) return;
          event.preventDefault();
          form.submit();
        },
      }),
    },
    {
      title: '品牌',
      order: 1,
      dataIndex: 'brandId',
      hideInTable: true,
      valueType: 'select',
      fieldProps: (form) => ({
        onChange: () => form.submit(),
        options: brands.data?.map((v) => ({ value: v.id, label: v.name })),
        disabled: !can('product:brand:list') || !brands.isSuccess,
        showSearch: true,
        optionFilterProp: 'label',
      }),
      render: (_, row) =>
        brands.data?.find((v) => v.id === row.brandId)?.name ?? `ID: ${row.brandId}`,
    },
    {
      title: '商品信息',
      key: 'entity',
      width: 228,
      search: false,
      render: (_, row) => (
        <BusinessDetailLink target="spu" value={row.id} labelText={row.name}>
          <AdminEntityCell
            title={row.name}
            multiline
            image={row.image}
            description={`编码：${row.code} · 编号：${row.id}`}
          />
        </BusinessDetailLink>
      ),
    },
    {
      title: '分类',
      order: 2,
      dataIndex: 'categoryId',
      width: 108,
      valueType: 'select',
      fieldProps: (form) => ({
        onChange: () => form.submit(),
        options: categories.data?.map((v) => ({ value: v.id, label: v.name })),
        disabled: !can('product:category:list') || !categories.isSuccess,
        showSearch: true,
        optionFilterProp: 'label',
      }),
      render: (_, row) => (
        <AdminEntityCell
          title={
            categories.data?.find((v) => v.id === row.categoryId)?.name ?? `ID: ${row.categoryId}`
          }
          description={
            brands.data?.find((v) => v.id === row.brandId)?.name ?? `品牌 ID: ${row.brandId}`
          }
        />
      ),
    },
    {
      title: '最低售价（元）',
      dataIndex: 'price',
      search: false,
      align: 'right',
      width: 102,
      renderText: (value) => (value == null ? '—' : '¥ ' + value),
    },
    {
      title: '实际净销量',
      dataIndex: 'salesCount',
      search: false,
      align: 'right',
      width: 76,
      renderText: (value) => value ?? '—',
    },
    { title: '可用库存', dataIndex: 'stock', search: false, align: 'right', width: 80 },
    {
      title: '状态',
      dataIndex: 'status',
      search: false,
      width: 88,
      render: (_, row) => (
        <AdminStateTag
          tone={row.status === 'ON_SHELF' ? (row.stock === 0 ? 'warning' : 'success') : 'default'}
        >
          {row.status === 'ON_SHELF' && row.stock === 0 ? '已售罄' : spuStatusEnum[row.status].text}
        </AdminStateTag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      search: false,
      width: 144,
      renderText: (value) => value ?? '—',
    },
    { title: '排序', dataIndex: 'sort', search: false, align: 'right', width: 66 },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 156,
      render: (_, row) => [
        can('product:spu:edit') && can('product:spu:query') && row.status !== 'RECYCLED' && (
          <Button
            key="edit"
            type="link"
            disabled={busy}
            onClick={() => navigate(`/mall/spu/edit?id=${encodeURIComponent(row.id)}`)}
          >
            {LIST_ACTION.edit}
          </Button>
        ),
        can('product:spu:edit') && row.status !== 'RECYCLED' && (
          <Popconfirm
            key="shelf"
            title={row.status === 'ON_SHELF' ? '确认下架？已预占订单仍可继续处理。' : '确认上架？'}
            disabled={busy}
            onConfirm={async () => {
              if (busy || !can('product:spu:edit')) return;
              try {
                requireWriteSuccess(
                  (await shelf.mutateAsync({ id: row.id, onShelf: row.status !== 'ON_SHELF' }))
                    .data,
                );
                message.success('状态已更新');
                await afterTransition();
              } catch (reason) {
                message.error(String(reason));
              }
            }}
          >
            <Button type="link" disabled={busy}>
              {row.status === 'ON_SHELF' ? '下架' : '上架'}
            </Button>
          </Popconfirm>
        ),
        can('product:spu:edit') && can('product:spu:query') && row.status !== 'RECYCLED' && (
          <Button
            key="stock"
            type="link"
            disabled={busy || rows.isFetching || !rows.isSuccess}
            onClick={() => setBulkOperation({ mode: 'stock', products: [row] })}
          >
            调整库存
          </Button>
        ),
        can('product:spu:edit') && row.status === 'OFF_SHELF' && (
          <Popconfirm
            key="recycle"
            title="确认移入回收站？恢复后仍需重新上架。"
            disabled={busy}
            onConfirm={async () => {
              if (busy || !can('product:spu:edit')) return;
              try {
                await recycle.mutateAsync(row.id);
                message.success('已移入回收站');
                await afterTransition();
              } catch (reason) {
                message.error(String(reason));
              }
            }}
          >
            <Button type="link" disabled={busy}>
              {LIST_ACTION.recycle}
            </Button>
          </Popconfirm>
        ),
        can('product:spu:edit') && row.status === 'RECYCLED' && (
          <Popconfirm
            key="restore"
            title="确认恢复商品？恢复后为下架状态。"
            disabled={busy}
            onConfirm={async () => {
              if (busy || !can('product:spu:edit')) return;
              try {
                await restore.mutateAsync(row.id);
                message.success('已恢复为下架');
                await afterTransition();
              } catch (reason) {
                message.error(String(reason));
              }
            }}
          >
            <Button type="link" disabled={busy}>
              {LIST_ACTION.restore}
            </Button>
          </Popconfirm>
        ),
        can('product:spu:remove') && row.status === 'RECYCLED' && (
          <Popconfirm
            key="remove"
            title="确认删除商品？删除后不可恢复，历史订单和库存记录保留。"
            disabled={busy}
            onConfirm={async () => {
              if (busy || !can('product:spu:remove')) return;
              try {
                await remove.mutateAsync(row.id);
                message.success('商品已删除');
                await afterTransition();
              } catch (reason) {
                message.error(String(reason));
              }
            }}
          >
            <Button type="link" danger disabled={busy}>
              {LIST_ACTION.permanentDelete}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
  if (!can('product:spu:list')) return <Result status="403" title="没有商品列表权限" />;
  return (
    <AdminListPage title="商品管理">
      {counts.isError && (
        <Alert
          type="error"
          title="商品状态数量读取失败"
          action={<Button onClick={() => counts.refetch()}>重试</Button>}
        />
      )}
      {categories.isError && (
        <Alert
          type="warning"
          title="分类选项读取失败"
          action={<Button onClick={() => categories.refetch()}>重试</Button>}
        />
      )}
      {brands.isError && (
        <Alert
          type="warning"
          title="品牌选项读取失败"
          action={<Button onClick={() => brands.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable<Spu>
        fitContent
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        statusTabs={{
          activeKey: status,
          onChange: (value) => {
            if (
              value === 'all' ||
              value === 'ON_SHELF' ||
              value === 'OFF_SHELF' ||
              value === 'RECYCLED' ||
              value === 'SOLD_OUT' ||
              value === 'LOW_STOCK'
            ) {
              const next = new URLSearchParams(params);
              if (value === 'ON_SHELF') next.delete('status');
              else next.set('status', value);
              setParams(next, { replace: true });
              setExpanded(undefined);
              setSelected([]);
              setPage({ ...page, pageNum: 1 });
            }
          },
          items: [
            {
              key: 'all',
              label: `全部商品（${counts.data ? counts.data.onShelf + counts.data.offShelf + counts.data.recycled : '—'}）`,
            },
            { key: 'ON_SHELF', label: `出售中（${counts.data?.onShelf ?? '—'}）` },
            { key: 'OFF_SHELF', label: `仓库中（${counts.data?.offShelf ?? '—'}）` },
            { key: 'SOLD_OUT', label: `已售罄（${counts.data?.soldOut ?? '—'}）` },
            { key: 'LOW_STOCK', label: `警戒库存（${counts.data?.lowStock ?? '—'}）` },
            { key: 'RECYCLED', label: `回收站（${counts.data?.recycled ?? '—'}）` },
          ],
        }}
        loadError={
          rows.isError
            ? {
                title: '商品列表读取失败',
                description: String(rows.error),
                retry: () => rows.refetch(),
              }
            : undefined
        }
        workspaceColumns={{ defaultHidden: ['sort'] }}
        search={{ span: { xs: 24, sm: 12, md: 12, lg: 8, xl: 6, xxl: 6 } }}
        options={{ reload: false }}
        rowKey="id"
        columns={columns}
        dataSource={rows.data?.data ?? []}
        loading={rows.isFetching}
        expandable={
          can('product:spu:query')
            ? {
                expandedRowKeys: expanded ? [expanded] : [],
                onExpand: (open, row) => setExpanded(open ? row.id : undefined),
                expandedRowRender: (row, _index, _indent, open) =>
                  open && row.id === expanded ? <SpuSkuPreview id={row.id} /> : null,
                columnWidth: 36,
              }
            : undefined
        }
        rowSelection={
          can('product:spu:edit')
            ? {
                selectedRowKeys: selectedRows.map((row) => row.id),
                onChange: (keys) => setSelected(keys.map(String)),
                getCheckboxProps: (row) => ({ disabled: busy || row.status === 'RECYCLED' }),
              }
            : false
        }
        tableAlertOptionRender={() => (
          <Space wrap>
            <Popconfirm
              title={`确认批量下架已选 ${selectedRows.length} 件商品？`}
              onConfirm={() => batchShelf(false)}
              disabled={busy || !canBatchShelf(false)}
            >
              <Button size="small" disabled={busy || !canBatchShelf(false)}>
                批量下架
              </Button>
            </Popconfirm>
            <Popconfirm
              title={`确认批量上架已选 ${selectedRows.length} 件商品？`}
              onConfirm={() => batchShelf(true)}
              disabled={busy || !canBatchShelf(true)}
            >
              <Button size="small" disabled={busy || !canBatchShelf(true)}>
                批量上架
              </Button>
            </Popconfirm>
            {can('product:spu:query') && (
              <Button
                size="small"
                disabled={busy || !batchReady || selectedRows.length > MAX_BULK_SPUS_FOR_STOCK}
                onClick={() => setBulkOperation({ mode: 'stock', products: [...selectedRows] })}
              >
                批量调整库存
              </Button>
            )}
            {can('product:category:list') && (
              <Button
                size="small"
                disabled={busy || !batchReady || !categories.isSuccess || categories.isFetching}
                onClick={() => setBulkOperation({ mode: 'category', products: [...selectedRows] })}
              >
                批量移动分类
              </Button>
            )}
            <Button type="link" size="small" onClick={() => setSelected([])}>
              取消选择
            </Button>
          </Space>
        )}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: rows.data?.total ?? 0,
          pageSizeOptions: [10, 20, 50, 100],
          onChange: (pageNum, pageSize) => {
            setExpanded(undefined);
            setSelected([]);
            setPage({ pageNum, pageSize });
          },
        }}
        onSubmit={(params) => {
          setExpanded(undefined);
          setSelected([]);
          setFilters({
            keyword: typeof params.keyword === 'string' ? params.keyword : undefined,
            categoryId: typeof params.categoryId === 'string' ? params.categoryId : undefined,
            brandId: typeof params.brandId === 'string' ? params.brandId : undefined,
          });
          setPage({ ...page, pageNum: 1 });
        }}
        onReset={() => {
          setExpanded(undefined);
          setSelected([]);
          setFilters({});
          setPage({ ...page, pageNum: 1 });
        }}
        toolBarRender={() => [
          can('product:spu:add') && (
            <Button key="add" type="primary" onClick={() => navigate('/mall/spu/edit')}>
              新增商品
            </Button>
          ),
          can('product:spu:export') && (
            <Button
              key="export"
              loading={exportFile.isPending}
              title="按当前筛选导出，最多10000件商品"
              onClick={async () => {
                if (exportFile.isPending || !can('product:spu:export')) return;
                try {
                  const blob = await exportFile.mutateAsync();
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = '商品.xlsx';
                  document.body.appendChild(link);
                  try {
                    link.click();
                    message.success('导出文件已生成');
                  } finally {
                    link.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }
                } catch (reason) {
                  message.error(String(reason));
                }
              }}
            >
              导出商品
            </Button>
          ),
          <Button
            key="refresh"
            onClick={() => refresh()}
            loading={rows.isFetching || counts.isFetching}
          >
            刷新
          </Button>,
        ]}
      />
      {bulkOperation && (
        <SpuBulkOperationModal
          mode={bulkOperation.mode}
          products={bulkOperation.products}
          categories={categories.data ?? []}
          onClose={() => setBulkOperation(undefined)}
          onFinished={async (anyApplied) => {
            setSelected([]);
            await refresh(anyApplied);
          }}
        />
      )}
    </AdminListPage>
  );
}

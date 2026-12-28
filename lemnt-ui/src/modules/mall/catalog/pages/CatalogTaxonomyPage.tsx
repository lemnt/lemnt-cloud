import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useRef, useState } from 'react';
import {
  ProFormText,
  ProFormDigit,
  ProFormRadio,
  ProFormSelect,
  ProFormTextArea,
  type ProColumns,
} from '@ant-design/pro-components';
import { Alert, App, Button, Form, Popconfirm, Result } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AdminTreePanel,
  filterAdminTree,
  mapAdminTree,
  adminTreeLevels,
} from '@/shared/components/AdminTreePanel';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/catalogApi';
import { catalogKeys } from '../hooks/catalogKeys';
import { taxonomyStatusEnum, taxonomyStatusOptions } from '../constants';
import { requireWriteSuccess } from '../catalogValidation';
import { CatalogImageInput } from '../components/CatalogImageInput';
import type { Category, CategoryTree, Brand, BrandQuery, TaxonomyStatus } from '../types';

interface TaxonomyFormValues {
  name: string;
  parentId?: string;
  picUrl?: string;
  description?: string;
  sort: number;
  status: TaxonomyStatus;
}
export default function CatalogTaxonomyPage({ kind }: { kind: 'category' | 'brand' }) {
  const isCategory = kind === 'category';
  const label = isCategory ? '分类' : '品牌';
  const { can } = usePermission();
  const permission = (action: string) => can(`product:${kind}:${action}`);
  const client = useQueryClient();
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useAdminListState<string | undefined>(
    'selectedCategory',
    undefined,
  );
  const [newParent, setNewParent] = useState<string>();
  const [editing, setEditing] = useState<Category | Brand>();
  const [isOpening, setIsOpening] = useState(false);
  const [uploading, setUploading] = useState(false);
  const operation = useRef(false);
  const [brandParams, setBrandParams] = useAdminListState<BrandQuery>('brandParams', {
    pageNum: 1,
    pageSize: 20,
  });
  const tree = useQuery({
    queryKey: catalogKeys.categoryTree(),
    queryFn: api.getCategoryTree,
    enabled: isCategory && permission('list'),
  });
  const brands = useQuery({
    queryKey: catalogKeys.brandPage(brandParams),
    queryFn: () => api.getBrandPage(brandParams),
    enabled: !isCategory && permission('list'),
  });
  const query = isCategory ? tree : brands;
  const data: (CategoryTree | Brand)[] = isCategory
    ? filterAdminTree(tree.data ?? [], selectedCategory, (row) => row.id)
    : (brands.data?.data ?? []);
  const save = useMutation<unknown, Error, TaxonomyFormValues>({
    mutationFn: (values: TaxonomyFormValues) => {
      if (isCategory) {
        const payload = {
          name: values.name,
          parentId: values.parentId ?? null,
          picUrl: values.picUrl,
          sort: values.sort,
          status: values.status,
        };
        return editing ? api.updateCategory(editing.id, payload) : api.createCategory(payload);
      }
      const payload = {
        name: values.name,
        picUrl: values.picUrl,
        description: values.description,
        sort: values.sort,
        status: values.status,
      };
      return editing ? api.updateBrand(editing.id, payload) : api.createBrand(payload);
    },
  });
  const deletion = useMutation({ mutationFn: isCategory ? api.deleteCategory : api.deleteBrand });
  const isBusy = save.isPending || deletion.isPending || isOpening || uploading;
  async function refresh() {
    try {
      await client.invalidateQueries({ queryKey: catalogKeys.all });
    } catch (reason) {
      message.warning(`操作已成功，刷新失败：${String(reason)}`);
    }
  }
  async function edit(id: string) {
    if (operation.current) return;
    operation.current = true;
    setIsOpening(true);
    try {
      const detail = isCategory
        ? await client.fetchQuery({
            queryKey: catalogKeys.category(id),
            queryFn: () => api.getCategoryDetail(id),
          })
        : await client.fetchQuery({
            queryKey: catalogKeys.brand(id),
            queryFn: () => api.getBrandDetail(id),
          });
      setEditing(detail);
      setOpen(true);
    } catch (reason) {
      message.error(String(reason));
    } finally {
      setIsOpening(false);
      operation.current = false;
    }
  }
  async function remove(id: string) {
    if (operation.current) return;
    operation.current = true;
    try {
      requireWriteSuccess((await deletion.mutateAsync(id)).data);
      message.success('删除成功');
      await refresh();
    } catch (reason) {
      message.error(String(reason));
    } finally {
      operation.current = false;
    }
  }
  const categoryLevels = adminTreeLevels(tree.data ?? [], (row) => row.id);
  const columns: ProColumns<Category | Brand>[] = [
    {
      title: `${label}名称`,
      dataIndex: 'name',
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          description={'编号：' + row.id}
          image={row.picUrl}
          compact
        />
      ),
    },
    ...(isCategory
      ? [
          {
            title: '层级',
            key: 'level',
            search: false,
            align: 'right' as const,
            render: (_: unknown, row: Category | Brand) => categoryLevels.get(row.id) ?? '—',
          },
          {
            title: '父分类',
            key: 'parent',
            search: false,
            render: (_: unknown, row: Category | Brand) =>
              'parentId' in row && row.parentId
                ? (filterAdminTree(tree.data ?? [], row.parentId, (item) => item.id)[0]?.name ??
                  row.parentId)
                : '根分类',
          },
        ]
      : [
          {
            title: '描述',
            dataIndex: 'description',
            search: false,
            ellipsis: true,
            renderText: (_: unknown, row: Category | Brand) =>
              'description' in row ? row.description || '—' : '—',
          },
        ]),
    { title: '排序', dataIndex: 'sort', search: false, align: 'right' },
    {
      title: '状态',
      dataIndex: 'status',
      valueEnum: taxonomyStatusEnum,
      render: (_, row) => (
        <AdminStateTag tone={row.status === 'ENABLED' ? 'success' : 'default'}>
          {row.status === 'ENABLED' ? '启用' : '停用'}
        </AdminStateTag>
      ),
    },
    {
      title: '操作',
      valueType: 'option',
      render: (_, row) => [
        permission('edit') && permission('query') && (
          <Button key="edit" type="link" disabled={isBusy} onClick={() => edit(row.id)}>
            {LIST_ACTION.edit}
          </Button>
        ),
        isCategory && permission('add') && (
          <Button
            key="child"
            type="link"
            disabled={isBusy}
            onClick={() => {
              setEditing(undefined);
              setNewParent(row.id);
              setOpen(true);
            }}
          >
            {LIST_ACTION.addChildCategory}
          </Button>
        ),
        permission('remove') && (
          <Popconfirm
            key="delete"
            title={`确认删除该${label}？被引用的记录无法删除。`}
            onConfirm={() => remove(row.id)}
            disabled={isBusy}
          >
            <Button type="link" danger disabled={isBusy}>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
  if (!permission('list')) return <Result status="403" title={`没有${label}查询权限`} />;
  const list = (
    <AdminProTable<Category | Brand>
      fitContent
      knownTotal={brands.isSuccess && !brands.isFetching ? brands.data?.total : undefined}
      rememberContext="main"
      rowKey="id"
      search={isCategory ? false : undefined}
      columns={columns}
      loading={query.isFetching}
      dataSource={data}
      pagination={
        isCategory
          ? false
          : {
              current: brandParams.pageNum,
              pageSize: brandParams.pageSize,
              total: brands.data?.total ?? 0,
              onChange: (pageNum, pageSize) =>
                setBrandParams((params) => ({ ...params, pageNum, pageSize })),
            }
      }
      onSubmit={(values) =>
        setBrandParams((params) => ({
          ...params,
          name: typeof values.name === 'string' ? values.name : undefined,
          status:
            values.status === 'ENABLED' || values.status === 'DISABLED' ? values.status : undefined,
          pageNum: 1,
        }))
      }
      onReset={() => setBrandParams((params) => ({ pageNum: 1, pageSize: params.pageSize }))}
      toolBarRender={() => [
        permission('add') && (
          <Button
            key="add"
            type="primary"
            disabled={isBusy}
            onClick={() => {
              setEditing(undefined);
              setNewParent(undefined);
              setOpen(true);
            }}
          >
            新增{label}
          </Button>
        ),
      ]}
    />
  );
  return (
    <AdminListPage title={`${label}管理`}>
      {query.isError && (
        <Alert
          type="error"
          title="列表加载失败"
          description={String(query.error)}
          action={<Button onClick={() => query.refetch()}>重试</Button>}
        />
      )}
      {isCategory ? (
        <AdminTreePanel
          title="分类树"
          nodes={mapAdminTree(
            tree.data ?? [],
            (row) => row.id,
            (row) => row.name,
          )}
          selected={selectedCategory}
          onSelect={setSelectedCategory}
          loading={tree.isLoading}
        >
          {list}
        </AdminTreePanel>
      ) : (
        list
      )}
      <AdminModalForm<TaxonomyFormValues>
        key={`${kind}-${editing?.id ?? 'new'}-${open}`}
        title={`${editing ? '修改' : '新增'}${label}`}
        open={open}
        onOpenChange={(next) => {
          if (!uploading) setOpen(next);
        }}
        initialValues={{
          ...editing,
          parentId: editing && 'parentId' in editing ? (editing.parentId ?? undefined) : newParent,
          sort: editing?.sort ?? 0,
          status: editing?.status ?? 'ENABLED',
        }}
        modalProps={{
          destroyOnHidden: true,
          maskClosable: false,
          closable: !uploading,
          keyboard: !uploading,
        }}
        submitter={{
          submitButtonProps: { loading: save.isPending, disabled: uploading },
          resetButtonProps: { disabled: uploading },
        }}
        onFinish={async (values) => {
          if (operation.current || uploading || !permission(editing ? 'edit' : 'add')) return false;
          operation.current = true;
          try {
            await save.mutateAsync(values);
            message.success('保存成功');
            setOpen(false);
            await refresh();
            return true;
          } catch (reason) {
            message.error(String(reason));
            return false;
          } finally {
            operation.current = false;
          }
        }}
      >
        <ProFormText
          name="name"
          label={`${label}名称`}
          rules={[{ required: true }, { max: 100 }]}
        />
        {isCategory && (
          <ProFormSelect
            name="parentId"
            label="父分类（留空为根分类）"
            disabled={Boolean(editing)}
            options={tree.data
              ?.filter((row) => row.parentId === null && row.id !== editing?.id)
              .map((row) => ({ label: row.name, value: row.id }))}
          />
        )}
        <Form.Item name="picUrl" label="图片 URL" rules={[{ max: 500 }]}>
          <CatalogImageInput label="图片 URL" disabled={isBusy} onUploadState={setUploading} />
        </Form.Item>
        {!isCategory && <ProFormTextArea name="description" label="描述" rules={[{ max: 2000 }]} />}
        <ProFormDigit
          name="sort"
          label="排序"
          min={0}
          fieldProps={{ precision: 0 }}
          rules={[{ required: true }]}
        />
        <ProFormRadio.Group
          name="status"
          label="状态"
          options={taxonomyStatusOptions}
          rules={[{ required: true }]}
        />
      </AdminModalForm>
    </AdminListPage>
  );
}

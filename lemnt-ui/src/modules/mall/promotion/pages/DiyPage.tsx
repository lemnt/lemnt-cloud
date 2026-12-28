import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { AdminRowActions } from '@/shared/components/AdminRowActions';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useRef, useState } from 'react';
import { ProFormText, ProFormTextArea, type ProColumns } from '@ant-design/pro-components';
import { ArrowLeftOutlined, AppstoreOutlined, UnorderedListOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Card,
  Drawer,
  Empty,
  Pagination,
  Segmented,
  Image,
  Input,
  Modal,
  Popconfirm,
  Result,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/diyApi';
import { isDiyId } from '../components/diy/diyDocument';
import {
  DIY_THEME_PRESETS,
  readDiyTheme,
  setDiyTheme,
  type DiyThemePreset,
} from '../components/diy/diyTheme';
import type { DiyPage, DiyTemplate, DiyReleaseVersion } from '../types';
import styles from './diyPage.module.css';

interface MetadataForm {
  name: string;
  remark?: string | null;
  previewPicUrls: string;
}

type Editor =
  { kind: 'template'; row?: DiyTemplate } | { kind: 'page'; templateId: string; row?: DiyPage };

const DIY_KEY = ['diy'] as const;
const DESIGNER = '/mall/promotion/diy/edit';
const CORE_NAMES = new Set(['首页', '我的']);
const DEFAULT_FILTER = { name: '', pageNum: 1, pageSize: 20 };

interface TemplateFilter {
  name: string;
  used?: boolean;
  pageNum: number;
  pageSize: number;
}

interface PageFilter {
  templateId: string;
  name: string;
  pageNum: number;
  pageSize: number;
}

function searchName(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function TemplateStatus({ used }: { used: boolean }) {
  return (
    <AdminStateTag tone={used ? 'success' : 'default'}>
      {used ? '已发布 · 当前使用' : '未使用'}
    </AdminStateTag>
  );
}

function urls(value: string) {
  const items = value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
  if (
    items.length > 9 ||
    items.some((item) => item.length > 500 || !/^https?:\/\/[^\s]+$/i.test(item))
  )
    throw Error('预览图最多9张，每张须为合法 HTTP(S) 地址（500字以内）');
  return items;
}

function Cover({ urls: values }: { urls: string[] }) {
  const url = values.find((value) => /^https?:\/\/[^\s]+$/i.test(value));
  return url ? (
    <Image
      src={url}
      width={54}
      height={66}
      className={styles.cover}
      preview={false}
      alt="装修预览图"
    />
  ) : (
    <div className={styles.emptyCover} aria-label="未配置预览图">
      无图
    </div>
  );
}

/** 装修管理：列表只负责模板生命周期、草稿页面导航和发布版本。 */
export function DiyPageView() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [pageView, setPageView] = useAdminListState<'cards' | 'table'>('pageView', 'cards');
  const rawTemplateId = params.get('templateId');
  const isPageView = rawTemplateId !== null;
  const templateId = isDiyId(rawTemplateId) ? rawTemplateId : undefined;
  const [selected, setSelected] = useState<DiyTemplate>();
  const [editor, setEditor] = useState<Editor>();
  const [history, setHistory] = useState<DiyTemplate>();
  const [property, setProperty] = useState<{ id: string; text: string }>();
  const [templateFilter, setTemplateFilter] = useAdminListState<TemplateFilter>(
    'templateFilter',
    DEFAULT_FILTER,
  );
  const [pageFilterState, setPageFilter] = useAdminListState<PageFilter>(
    'pageFilterState',
    { ...DEFAULT_FILTER, templateId: templateId ?? '' },
    templateId ?? 'templates',
  );
  const pageFilter: PageFilter =
    pageFilterState.templateId === templateId
      ? pageFilterState
      : { ...DEFAULT_FILTER, templateId: templateId ?? '' };
  const busy = useRef(false);
  const queryAllowed = can('mall:promotion:query');
  const editAllowed = can('mall:promotion:update');
  const listAllowed = can('mall:promotion:list');
  const templates = useQuery({
    queryKey: [...DIY_KEY, 'templates', templateFilter],
    queryFn: () => api.getDiyTemplatePage(templateFilter),
    enabled: listAllowed,
  });
  // 深链按真实模板编号定位。查询权限不足时不请求模板详情接口。
  const activeTemplate = useQuery({
    queryKey: [...DIY_KEY, 'templates-active'],
    queryFn: () => api.getDiyTemplatePage({ used: true, pageNum: 1, pageSize: 1 }),
    enabled: listAllowed && !isPageView,
  });
  const onlineTemplate = activeTemplate.isError ? undefined : activeTemplate.data?.records[0];
  const templateDetail = useQuery({
    queryKey: [...DIY_KEY, 'template', templateId],
    queryFn: () => api.getDiyTemplate(templateId!),
    enabled: listAllowed && queryAllowed && Boolean(templateId),
  });
  const selectedTemplate =
    (templateDetail.data?.id === templateId ? templateDetail.data : undefined) ??
    templates.data?.records.find((row) => row.id === templateId) ??
    (selected?.id === templateId ? selected : undefined);
  const detailReady =
    !queryAllowed || (templateDetail.isSuccess && templateDetail.data.id === templateId);
  const pages = useQuery({
    queryKey: [...DIY_KEY, 'pages', pageFilter],
    queryFn: () => api.getDiyPagePage(pageFilter),
    enabled: listAllowed && Boolean(templateId) && detailReady,
  });
  const versions = useQuery({
    queryKey: [...DIY_KEY, 'versions', history?.id],
    queryFn: () => api.getDiyVersions(history!.id),
    enabled: listAllowed && queryAllowed && !!history,
  });
  const write = useMutation({ mutationFn: (operation: () => Promise<unknown>) => operation() });
  async function run(operation: () => Promise<unknown>, success: string, after?: () => void) {
    if (busy.current) return false;
    busy.current = true;
    try {
      await write.mutateAsync(operation);
      message.success(success);
      after?.();
      try {
        await cache.invalidateQueries({ queryKey: DIY_KEY }, { throwOnError: true });
      } catch (reason) {
        message.warning('操作已成功，刷新失败：' + String(reason));
      }
      return true;
    } catch (reason) {
      message.error(String(reason));
      return false;
    } finally {
      busy.current = false;
    }
  }

  function selectTemplate(row: DiyTemplate) {
    setSelected(row);
    const next = new URLSearchParams(params);
    next.set('templateId', row.id);
    setParams(next);
  }

  function backToTemplates() {
    const next = new URLSearchParams(params);
    next.delete('templateId');
    setParams(next);
  }

  const templateColumns: ProColumns<DiyTemplate>[] = [
    {
      title: '模板名称',
      dataIndex: 'name',
      initialValue: templateFilter.name,
      width: 300,
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          description={`编号：${row.id}`}
          image={row.previewPicUrls.find((value) => /^https?:\/\//i.test(value)) ?? null}
          multiline
          onDetail={() => selectTemplate(row)}
        />
      ),
    },
    {
      title: '使用状态',
      dataIndex: 'used',
      search: false,
      width: 144,
      render: (_, row) => <TemplateStatus used={row.used} />,
    },
    {
      title: '最近启用时间',
      dataIndex: 'usedTime',
      search: false,
      width: 175,
      renderText: (v) => v ?? '—',
    },
    {
      title: '备注',
      width: 200,
      dataIndex: 'remark',
      search: false,
      ellipsis: true,
      renderText: (v) => v || '—',
    },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 198,
      render: (_, row) => [
        editAllowed && (
          <Button
            key="edit"
            type="link"
            disabled={write.isPending}
            onClick={() => setEditor({ kind: 'template', row })}
          >
            {LIST_ACTION.edit}
          </Button>
        ),
        queryAllowed && editAllowed && (
          <Popconfirm
            key="publish"
            title="确认发布此模板的全部已保存草稿页面？"
            description="发布后替换线上快照，并保留历史版本。未保存的编辑不会发布。"
            disabled={write.isPending}
            onConfirm={() =>
              run(async () => {
                if (!can('mall:promotion:update') || !can('mall:promotion:query'))
                  throw Error('没有发布权限');
                await api.useDiyTemplate(row.id);
              }, '模板已发布')
            }
          >
            <Button type="link" disabled={write.isPending}>
              {row.used ? '重新发布' : '发布启用'}
            </Button>
          </Popconfirm>
        ),
        queryAllowed && (
          <Button key="versions" type="link" onClick={() => setHistory(row)}>
            发布历史
          </Button>
        ),
        editAllowed && (
          <Button
            key="property"
            type="link"
            disabled={write.isPending}
            onClick={() => setProperty({ id: row.id, text: row.property })}
          >
            全局属性
          </Button>
        ),
        can('mall:promotion:delete') && !row.used && (
          <Popconfirm
            key="delete"
            title="确认删除模板？"
            description="未发布模板的页面也将删除；已发布历史版本受服务端保护。"
            disabled={write.isPending}
            onConfirm={() =>
              run(
                async () => {
                  if (!can('mall:promotion:delete')) throw Error('没有删除权限');
                  await api.deleteDiyTemplate(row.id);
                },
                '模板已删除',
                () => {
                  if (selected?.id === row.id) setSelected(undefined);
                },
              )
            }
          >
            <Button type="link" danger disabled={write.isPending}>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];

  const pageActions = (row: DiyPage, includePreview = true) => [
    queryAllowed && editAllowed && (
      <Button
        key="design"
        type="link"
        onClick={() => navigate(DESIGNER + '?id=' + encodeURIComponent(row.id))}
      >
        装修
      </Button>
    ),
    includePreview && queryAllowed && (
      <Button
        key="preview"
        type="link"
        onClick={() => navigate(DESIGNER + '?id=' + encodeURIComponent(row.id) + '&view=1')}
      >
        {LIST_ACTION.previewDraft}
      </Button>
    ),
    editAllowed && (
      <Button
        key="edit"
        type="link"
        disabled={write.isPending}
        onClick={() => setEditor({ kind: 'page', templateId: row.templateId, row })}
      >
        {LIST_ACTION.edit}
      </Button>
    ),
    can('mall:promotion:delete') && !CORE_NAMES.has(row.name) && (
      <Popconfirm
        key="delete"
        title="删除草稿页面？"
        description="已发布版本不受影响，重新发布后生效。"
        disabled={write.isPending}
        onConfirm={() =>
          run(async () => {
            if (!can('mall:promotion:delete')) throw Error('没有删除权限');
            await api.deleteDiyPage(row.id);
          }, '页面草稿已删除')
        }
      >
        <Button type="link" danger disabled={write.isPending}>
          {LIST_ACTION.remove}
        </Button>
      </Popconfirm>
    ),
  ];
  const pageColumns: ProColumns<DiyPage>[] = [
    {
      title: '页面名称',
      dataIndex: 'name',
      initialValue: pageFilter.name,
      width: 310,
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          description={`编号：${row.id}`}
          image={row.previewPicUrls.find((value) => /^https?:\/\//i.test(value)) ?? null}
          multiline
          onDetail={
            queryAllowed
              ? () => navigate(DESIGNER + '?id=' + encodeURIComponent(row.id) + '&view=1')
              : undefined
          }
        />
      ),
    },
    {
      title: '页面类型',
      search: false,
      width: 120,
      render: (_, row) =>
        CORE_NAMES.has(row.name) ? <Tag color="blue">核心页</Tag> : <Tag>自定义页</Tag>,
    },
    {
      title: '备注',
      width: 250,
      dataIndex: 'remark',
      search: false,
      ellipsis: true,
      renderText: (v) => v || '—',
    },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 160,
      render: (_, row) => pageActions(row, false),
    },
  ];

  const versionColumns: ProColumns<DiyReleaseVersion>[] = [
    { title: '版本', dataIndex: 'version', renderText: (v) => 'V' + v },
    { title: '发布时间', dataIndex: 'publishedTime' },
    {
      title: '状态',
      render: (_, row) => (row.active ? <Tag color="success">线上使用</Tag> : <Tag>历史版本</Tag>),
    },
    {
      title: '操作',
      valueType: 'option',
      render: (_, row) =>
        editAllowed &&
        !row.active &&
        history && (
          <Popconfirm
            title={`回滚至 V${row.version}？`}
            description="线上将使用此快照，现有草稿保持不变。"
            disabled={write.isPending}
            onConfirm={() =>
              run(async () => {
                if (!can('mall:promotion:update')) throw Error('没有回滚权限');
                await api.rollbackDiyVersion(history.id, row.id);
              }, '线上版本已回滚')
            }
          >
            <Button type="link" disabled={write.isPending}>
              回滚
            </Button>
          </Popconfirm>
        ),
    },
  ];

  if (!listAllowed)
    return (
      <AdminListPage title="装修管理">
        <Result status="403" title="没有装修管理权限" />
      </AdminListPage>
    );

  const initial = editor?.row;
  const metadata = editor
    ? {
        name: initial?.name ?? '',
        remark: initial?.remark ?? null,
        previewPicUrls: (initial?.previewPicUrls ?? []).join('\n'),
      }
    : undefined;

  return (
    <AdminListPage title="装修管理">
      <Alert
        className={styles.notice}
        type="info"
        showIcon
        title="保存草稿不会改变线上页面"
        description="在模板中管理首页、我的和自定义页面；完成装修后发布整个模板。历史版本可以单独回滚。"
      />
      {!isPageView ? (
        <>
          <Card size="small" className={styles.contextCard}>
            {activeTemplate.isError ? (
              <Alert
                type="warning"
                title="线上模板读取失败"
                action={<Button onClick={() => activeTemplate.refetch()}>重试</Button>}
              />
            ) : activeTemplate.isFetching && !onlineTemplate ? (
              <Spin />
            ) : onlineTemplate ? (
              <div className={styles.context}>
                <Cover urls={onlineTemplate.previewPicUrls} />
                <div>
                  <TemplateStatus used={onlineTemplate.used} />
                  <div>
                    <Typography.Text strong>{onlineTemplate.name}</Typography.Text>
                  </div>
                  <Typography.Text type="secondary">
                    最近启用：{onlineTemplate.usedTime ?? '—'}
                  </Typography.Text>
                </div>
                <Space wrap className={styles.onlineActions}>
                  <Button type="primary" onClick={() => selectTemplate(onlineTemplate)}>
                    查看页面
                  </Button>
                  {queryAllowed && (
                    <Button onClick={() => setHistory(onlineTemplate)}>发布历史</Button>
                  )}
                </Space>
              </div>
            ) : (
              <Typography.Text type="secondary">当前没有已启用的装修模板</Typography.Text>
            )}
          </Card>
          <AdminProTable<DiyTemplate>
            fitContent
            loadError={
              templates.isError
                ? {
                    title: '模板读取失败',
                    description: String(templates.error),
                    retry: () => templates.refetch(),
                  }
                : undefined
            }
            workspaceColumns={{}}
            knownTotal={
              templates.isSuccess && !templates.isFetching ? templates.data?.total : undefined
            }
            rememberContext="main"
            rowKey="id"
            columns={templateColumns}
            dataSource={templates.isError ? [] : (templates.data?.records ?? [])}
            loading={templates.isFetching}
            statusTabs={{
              activeKey:
                templateFilter.used == null ? 'all' : templateFilter.used ? 'used' : 'unused',
              items: [
                { key: 'all', label: '全部模板' },
                { key: 'used', label: '当前使用' },
                { key: 'unused', label: '未使用' },
              ],
              onChange: (key) => {
                if (key !== 'all' && key !== 'used' && key !== 'unused') return;
                setTemplateFilter((v) => ({
                  ...v,
                  used: key === 'all' ? undefined : key === 'used',
                  pageNum: 1,
                }));
              },
            }}

            onSubmit={(value) =>
              setTemplateFilter((v) => ({ ...v, name: searchName(value.name), pageNum: 1 }))
            }
            onReset={() => setTemplateFilter((v) => ({ ...v, name: '', pageNum: 1 }))}
            pagination={{
              current: templateFilter.pageNum,
              pageSize: templateFilter.pageSize,
              total: templates.isError ? 0 : (templates.data?.total ?? 0),
              onChange: (pageNum, pageSize) =>
                setTemplateFilter((v) => ({ ...v, pageNum, pageSize })),
            }}
            toolBarRender={() => [
              can('mall:promotion:create') && (
                <Button
                  key="create"
                  type="primary"
                  disabled={write.isPending}
                  onClick={() => setEditor({ kind: 'template' })}
                >
                  新增模板
                </Button>
              ),
              <Button
                key="refresh"
                loading={templates.isFetching}
                onClick={() => templates.refetch()}
              >
                刷新
              </Button>,
            ]}
          />
        </>
      ) : (
        <>
          <Card size="small" className={styles.contextCard}>
            <div className={styles.context}>
              <Button type="text" icon={<ArrowLeftOutlined />} onClick={backToTemplates}>
                返回模板列表
              </Button>
              <span className={styles.contextDivider} aria-hidden="true" />
              <div className={styles.contextTitle}>
                <Typography.Text strong>
                  {selectedTemplate?.name ?? (templateId ? '模板编号：' + templateId : '页面管理')}
                </Typography.Text>
                {selectedTemplate && detailReady && <TemplateStatus used={selectedTemplate.used} />}
              </div>
              <Typography.Text type="secondary">页面管理</Typography.Text>
            </div>
          </Card>
          {!templateId ? (
            <Result status="404" title="模板编号不合法" />
          ) : queryAllowed && templateDetail.isError ? (
            <Alert
              type="error"
              title="模板详情读取失败"
              description={String(templateDetail.error)}
              action={<Button onClick={() => templateDetail.refetch()}>重试</Button>}
            />
          ) : !detailReady ? (
            <Card size="small">
              <Spin />
            </Card>
          ) : (
            <>
              {pages.isError && (
                <Alert
                  type="error"
                  title="页面读取失败"
                  description={String(pages.error)}
                  action={<Button onClick={() => pages.refetch()}>重试</Button>}
                />
              )}
              <Card size="small" className={styles.contextCard}>
                <Space wrap>
                  <Segmented<'cards' | 'table'>
                    value={pageView}
                    onChange={setPageView}
                    options={[
                      { value: 'cards', label: '卡片', icon: <AppstoreOutlined /> },
                      { value: 'table', label: '列表', icon: <UnorderedListOutlined /> },
                    ]}
                  />
                  <Input.Search
                    key={templateId}
                    defaultValue={pageFilter.name}
                    placeholder="搜索页面名称"
                    allowClear
                    onSearch={(name) =>
                      setPageFilter({ ...pageFilter, name: searchName(name), pageNum: 1 })
                    }
                  />
                  {can('mall:promotion:create') && (
                    <Button
                      type="primary"
                      disabled={write.isPending || !selectedTemplate}
                      onClick={() => setEditor({ kind: 'page', templateId })}
                    >
                      新增页面
                    </Button>
                  )}
                  <Button loading={pages.isFetching} onClick={() => void pages.refetch()}>
                    刷新
                  </Button>
                </Space>
              </Card>
              {pageView === 'table' ? (
                <AdminProTable<DiyPage>
                  fitContent
                  workspaceColumns={{}}
                  knownTotal={pages.isSuccess && !pages.isFetching ? pages.data?.total : undefined}
                  rememberContext="list-2"
                  rememberScope={templateId}
                  key={templateId}
                  rowKey="id"
                  columns={pageColumns}
                  search={false}
                  dataSource={pages.isError ? [] : (pages.data?.records ?? [])}
                  loading={pages.isFetching}

                  onSubmit={(value) =>
                    setPageFilter({ ...pageFilter, name: searchName(value.name), pageNum: 1 })
                  }
                  onReset={() => setPageFilter({ ...pageFilter, name: '', pageNum: 1 })}
                  pagination={{
                    current: pageFilter.pageNum,
                    pageSize: pageFilter.pageSize,
                    total: pages.isError ? 0 : (pages.data?.total ?? 0),
                    onChange: (pageNum, pageSize) =>
                      setPageFilter({ ...pageFilter, pageNum, pageSize }),
                  }}
                  toolBarRender={() => [
                    can('mall:promotion:create') && (
                      <Button
                        key="create"
                        type="primary"
                        disabled={write.isPending || !selectedTemplate}
                        onClick={() => setEditor({ kind: 'page', templateId })}
                      >
                        新增页面
                      </Button>
                    ),
                    <Button
                      key="refresh"
                      loading={pages.isFetching}
                      onClick={() => {
                        void pages.refetch();
                        if (queryAllowed) void templateDetail.refetch();
                      }}
                    >
                      刷新
                    </Button>,
                  ]}
                />
              ) : (
                <Spin spinning={pages.isFetching}>
                  <div className={styles.pageGallery}>
                    {!pages.isError &&
                      (pages.data?.records ?? []).map((row) => (
                        <Card key={row.id} size="small" className={styles.pageTile}>
                          <div className={styles.tileCover}>
                            {row.previewPicUrls.find((value) => /^https?:\/\//i.test(value)) ? (
                              <Image
                                alt={row.name}
                                preview={false}
                                src={row.previewPicUrls.find((value) =>
                                  /^https?:\/\//i.test(value),
                                )}
                              />
                            ) : (
                              <div className={styles.tilePlaceholder}>
                                <AppstoreOutlined />
                                <Typography.Text type="secondary">未配置预览图</Typography.Text>
                              </div>
                            )}
                          </div>
                          <div className={styles.tileHeading}>
                            <AdminDetailLink
                              value={row.name}
                              onDetail={
                                queryAllowed
                                  ? () =>
                                      navigate(
                                        DESIGNER + '?id=' + encodeURIComponent(row.id) + '&view=1',
                                      )
                                  : undefined
                              }
                            />
                            {CORE_NAMES.has(row.name) ? (
                              <AdminStateTag tone="processing">核心页</AdminStateTag>
                            ) : (
                              <AdminStateTag>自定义页</AdminStateTag>
                            )}
                          </div>
                          <Typography.Text
                            type="secondary"
                            ellipsis={{ tooltip: row.remark || row.id }}
                          >
                            编号：{row.id}
                          </Typography.Text>
                          {row.remark && (
                            <div>
                              <Typography.Text type="secondary" ellipsis={{ tooltip: row.remark }}>
                                {row.remark}
                              </Typography.Text>
                            </div>
                          )}
                          <div className={styles.tileActions}>
                            <AdminRowActions>{pageActions(row)}</AdminRowActions>
                          </div>
                        </Card>
                      ))}
                  </div>
                  {!pages.isFetching && !pages.isError && !pages.data?.records.length && (
                    <Card>
                      <Empty description="暂无页面" />
                    </Card>
                  )}
                  <Pagination
                    className={styles.galleryPagination}
                    current={pageFilter.pageNum}
                    pageSize={pageFilter.pageSize}
                    total={pages.isError ? 0 : (pages.data?.total ?? 0)}
                    showSizeChanger
                    pageSizeOptions={[10, 20, 50, 100]}
                    showTotal={(total) => `共 ${total} 条`}
                    onChange={(pageNum, pageSize) =>
                      setPageFilter({ ...pageFilter, pageNum, pageSize })
                    }
                  />
                </Spin>
              )}
            </>
          )}
        </>
      )}
      {editor && (
        <AdminModalForm<MetadataForm>
          key={editor.kind + (editor.row?.id ?? 'new')}
          open
          title={(editor.row ? '编辑' : '新增') + (editor.kind === 'template' ? '模板' : '页面')}
          initialValues={metadata}
          description="基础资料仅保存草稿；修改后需重新发布模板才会影响线上页面。"
          modalProps={{ destroyOnHidden: true, maskClosable: false }}
          onOpenChange={(open) => {
            if (!open && !busy.current) setEditor(undefined);
          }}
          submitter={{ submitButtonProps: { loading: write.isPending } }}
          onFinish={(value) =>
            run(
              async () => {
                if (!(editor.row ? can('mall:promotion:update') : can('mall:promotion:create')))
                  throw Error('没有保存权限');
                const data = {
                  name: value.name.trim(),
                  remark: value.remark,
                  previewPicUrls: urls(value.previewPicUrls || ''),
                };
                if (editor.kind === 'template') {
                  if (editor.row) await api.updateDiyTemplate(editor.row.id, data);
                  else await api.createDiyTemplate(data);
                } else if (editor.row)
                  await api.updateDiyPage(editor.row.id, {
                    ...data,
                    templateId: editor.templateId,
                  });
                else await api.createDiyPage({ ...data, templateId: editor.templateId });
              },
              '资料已保存',
              () => setEditor(undefined),
            )
          }
        >
          <ProFormText
            name="name"
            label="名称"
            disabled={editor.kind === 'page' && !!editor.row && CORE_NAMES.has(editor.row.name)}
            rules={[{ required: true, whitespace: true, max: 100 }]}
          />
          <ProFormTextArea name="remark" label="备注" fieldProps={{ maxLength: 255 }} />
          <ProFormTextArea name="previewPicUrls" label="预览图（每行一个 HTTP(S) 地址，最多9张）" />
        </AdminModalForm>
      )}
      <Drawer
        title={history ? history.name + ' · 发布历史' : '发布历史'}
        open={!!history && queryAllowed}
        size="large"
        destroyOnHidden
        onClose={() => {
          if (!busy.current) setHistory(undefined);
        }}
      >
        <Alert type="info" title="历史版本为只读快照，回滚只切换线上版本，不修改草稿。" />
        {versions.isError && (
          <Alert
            type="error"
            title="发布历史读取失败"
            description={String(versions.error)}
            action={<Button onClick={() => versions.refetch()}>重试</Button>}
          />
        )}
        <AdminProTable<DiyReleaseVersion>
          fitContent
          rowKey="id"
          columns={versionColumns}
          dataSource={versions.data ?? []}
          loading={versions.isFetching}
          search={false}
          options={false}
          pagination={{ defaultPageSize: 10 }}
        />
      </Drawer>
      <Modal
        open={!!property}
        title="全局主题与属性"
        width={800}
        maskClosable={false}
        confirmLoading={write.isPending}
        onCancel={() => {
          if (!busy.current) setProperty(undefined);
        }}
        onOk={() =>
          run(
            async () => {
              if (!property || !can('mall:promotion:update')) throw Error('没有保存权限');
              const parsed: unknown = JSON.parse(property.text);
              if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
                throw Error('全局属性必须是 JSON 对象');
              await api.updateDiyTemplateProperty(property.id, property.text);
            },
            '全局草稿已保存',
            () => setProperty(undefined),
          )
        }
      >
        <Alert
          type="info"
          title="全局主题作用于小程序全部页面；首页、我的、专题布局仍在装修工作台编辑。保存仅修改草稿，重新发布后生效。"
        />
        <Typography.Text strong style={{ display: 'block', marginTop: 16, marginBottom: 8 }}>
          主题预设
        </Typography.Text>
        <Segmented
          block
          value={readDiyTheme(property?.text ?? '')}
          disabled={!property || readDiyTheme(property.text) === undefined || write.isPending}
          options={DIY_THEME_PRESETS.map((entry) => ({
            value: entry.value,
            label: (
              <Space size={8}>
                <span
                  aria-hidden
                  style={{
                    display: 'inline-block',
                    width: 14,
                    height: 14,
                    borderRadius: 4,
                    background: entry.color,
                  }}
                />
                {entry.label}
              </Space>
            ),
          }))}
          onChange={(value) => {
            if (property)
              setProperty({
                ...property,
                text: setDiyTheme(property.text, value as DiyThemePreset),
              });
          }}
        />
        <Typography.Text type="secondary" style={{ display: 'block', margin: '16px 0 8px' }}>
          兼容其他模板属性（JSON）
        </Typography.Text>
        <Input.TextArea
          rows={14}
          spellCheck={false}
          value={property?.text ?? ''}
          onChange={(event) => property && setProperty({ ...property, text: event.target.value })}
        />
      </Modal>
    </AdminListPage>
  );
}

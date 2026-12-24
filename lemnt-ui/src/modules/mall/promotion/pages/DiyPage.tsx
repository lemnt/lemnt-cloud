import { useRef, useState } from 'react';
import { ProFormText, ProFormTextArea, type ProColumns } from '@ant-design/pro-components';
import {
  Alert,
  App,
  Button,
  Card,
  Drawer,
  Image,
  Input,
  Modal,
  Popconfirm,
  Result,
  Space,
  Tag,
  Typography,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/diyApi';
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
      width={44}
      height={52}
      className={styles.cover}
      preview={false}
      alt="模板预览"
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
  const [selected, setSelected] = useState<DiyTemplate>();
  const [editor, setEditor] = useState<Editor>();
  const [history, setHistory] = useState<DiyTemplate>();
  const [property, setProperty] = useState<{ id: string; text: string }>();
  const [templateFilter, setTemplateFilter] = useState({ name: '', pageNum: 1, pageSize: 20 });
  const [pageFilter, setPageFilter] = useState({ name: '', pageNum: 1, pageSize: 20 });
  const busy = useRef(false);
  const queryAllowed = can('mall:promotion:query');
  const editAllowed = can('mall:promotion:update');
  const listAllowed = can('mall:promotion:list');
  const templates = useQuery({
    queryKey: [...DIY_KEY, 'templates', templateFilter],
    queryFn: () => api.getDiyTemplatePage(templateFilter),
    enabled: listAllowed,
  });
  const selectedTemplate =
    templates.data?.records.find((row) => row.id === selected?.id) ?? selected;
  const pages = useQuery({
    queryKey: [...DIY_KEY, 'pages', selectedTemplate?.id, pageFilter],
    queryFn: () => api.getDiyPagePage({ ...pageFilter, templateId: selectedTemplate!.id }),
    enabled: listAllowed && !!selectedTemplate,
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
    setPageFilter({ name: '', pageNum: 1, pageSize: 20 });
  }

  const templateColumns: ProColumns<DiyTemplate>[] = [
    {
      title: '模板',
      dataIndex: 'name',
      width: 240,
      render: (_, row) => (
        <Space>
          <Cover urls={row.previewPicUrls} />
          <div>
            <Typography.Text strong>{row.name}</Typography.Text>
            <div>{row.used ? <Tag color="success">已发布 · 当前使用</Tag> : <Tag>未使用</Tag>}</div>
          </div>
        </Space>
      ),
    },
    { title: '最近启用时间', dataIndex: 'usedTime', width: 180, renderText: (v) => v ?? '—' },
    { title: '备注', dataIndex: 'remark', ellipsis: true, renderText: (v) => v || '—' },
    {
      title: '操作',
      valueType: 'option',
      width: 300,
      render: (_, row) => [
        <Button key="pages" type="link" onClick={() => selectTemplate(row)}>
          页面管理
        </Button>,
        queryAllowed && (
          <Button key="versions" type="link" onClick={() => setHistory(row)}>
            发布历史
          </Button>
        ),
        editAllowed && (
          <Button
            key="edit"
            type="link"
            disabled={write.isPending}
            onClick={() => setEditor({ kind: 'template', row })}
          >
            编辑资料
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
              删除
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];

  const pageColumns: ProColumns<DiyPage>[] = [
    {
      title: '页面名称',
      dataIndex: 'name',
      width: 220,
      render: (_, row) => (
        <Space>
          <Cover urls={row.previewPicUrls} />
          <span>{row.name}</span>
          {CORE_NAMES.has(row.name) && <Tag>核心页</Tag>}
        </Space>
      ),
    },
    { title: '备注', dataIndex: 'remark', ellipsis: true, renderText: (v) => v || '—' },
    {
      title: '操作',
      valueType: 'option',
      width: 260,
      render: (_, row) => [
        queryAllowed && editAllowed && (
          <Button
            key="design"
            type="link"
            onClick={() => navigate(DESIGNER + '?id=' + encodeURIComponent(row.id))}
          >
            装修
          </Button>
        ),
        queryAllowed && (
          <Button
            key="preview"
            type="link"
            onClick={() => navigate(DESIGNER + '?id=' + encodeURIComponent(row.id) + '&view=1')}
          >
            预览草稿
          </Button>
        ),
        editAllowed && (
          <Button
            key="edit"
            type="link"
            disabled={write.isPending}
            onClick={() => setEditor({ kind: 'page', templateId: row.templateId, row })}
          >
            编辑资料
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
              删除
            </Button>
          </Popconfirm>
        ),
      ],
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
      <div className={styles.workspace}>
        <Card title="装修模板" size="small">
          {templates.isError && (
            <Alert
              type="error"
              title="模板读取失败"
              description={String(templates.error)}
              action={<Button onClick={() => templates.refetch()}>重试</Button>}
            />
          )}
          <AdminProTable<DiyTemplate>
            rowKey="id"
            columns={templateColumns}
            dataSource={templates.data?.records ?? []}
            rowClassName={(row) => (row.id === selectedTemplate?.id ? styles.selected : '')}
            loading={templates.isFetching}
            search={false}
            options={false}
            scroll={{ x: 780 }}
            pagination={{
              current: templateFilter.pageNum,
              pageSize: templateFilter.pageSize,
              total: templates.data?.total ?? 0,
              onChange: (pageNum, pageSize) =>
                setTemplateFilter((v) => ({ ...v, pageNum, pageSize })),
            }}
            toolBarRender={() => [
              <Input.Search
                key="search"
                allowClear
                placeholder="搜索模板"
                onSearch={(name) => setTemplateFilter((v) => ({ ...v, name, pageNum: 1 }))}
              />,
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
            ]}
          />
        </Card>
        <Card
          title={selectedTemplate ? '页面 · ' + selectedTemplate.name : '页面管理'}
          size="small"
        >
          {!selectedTemplate ? (
            <Result
              status="info"
              title="请选择一个装修模板"
              subTitle="模板创建后会自动生成首页和我的页面。"
            />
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
              <AdminProTable<DiyPage>
                key={selectedTemplate.id}
                rowKey="id"
                columns={pageColumns}
                dataSource={pages.data?.records ?? []}
                loading={pages.isFetching}
                search={false}
                options={false}
                scroll={{ x: 620 }}
                pagination={{
                  current: pageFilter.pageNum,
                  pageSize: pageFilter.pageSize,
                  total: pages.data?.total ?? 0,
                  onChange: (pageNum, pageSize) =>
                    setPageFilter((v) => ({ ...v, pageNum, pageSize })),
                }}
                toolBarRender={() => [
                  <Input.Search
                    key="search"
                    allowClear
                    placeholder="搜索页面"
                    onSearch={(name) => setPageFilter((v) => ({ ...v, name, pageNum: 1 }))}
                  />,
                  can('mall:promotion:create') && (
                    <Button
                      key="create"
                      type="primary"
                      disabled={write.isPending}
                      onClick={() => setEditor({ kind: 'page', templateId: selectedTemplate.id })}
                    >
                      新增页面
                    </Button>
                  ),
                ]}
              />
            </>
          )}
        </Card>
      </div>
      {editor && (
        <AdminModalForm<MetadataForm>
          key={editor.kind + (editor.row?.id ?? 'new')}
          open
          title={(editor.row ? '编辑' : '新增') + (editor.kind === 'template' ? '模板' : '页面')}
          initialValues={metadata}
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
        title="全局属性 · 原始 JSON（兼容配置）"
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
        <Alert type="info" title="兼容现有模板级配置，页面组件请通过装修工作台编辑。" />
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

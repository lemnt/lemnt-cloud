import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { useRef, useState } from 'react';
import {
  ProFormTextArea,
  ProFormText,
  ProFormDigit,
  ProDescriptions,
  type ActionType,
  type ProColumns,
} from '@ant-design/pro-components';
import { Alert, App, Button, Drawer, Image, Popconfirm, Result, Space, Typography } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/commentApi';
import type { ProductCommentRecord, ProductCommentQuery } from '../commentTypes';
function filterFlag(value: unknown) {
  return value === true || value === 'true'
    ? true
    : value === false || value === 'false'
      ? false
      : undefined;
}
function safeImage(url: string | null) {
  return url && /^https?:\/\//.test(url) ? url : undefined;
}
export default function CommentPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const client = useQueryClient();
  const action = useRef<ActionType | undefined>(undefined);
  const operation = useRef(false);
  const [creating, setCreating] = useState(false);
  const [createPending, setCreatePending] = useState(false);
  const [createUnknown, setCreateUnknown] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<ProductCommentRecord>();
  const [replying, setReplying] = useState<ProductCommentRecord>();
  const [isOpening, setIsOpening] = useState(false);
  const reply = useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) => api.replyComment(id, content),
  });
  const visible = useMutation({
    mutationFn: ({ id, value }: { id: string; value: boolean }) => api.setCommentVisible(id, value),
  });
  const busy = isOpening || reply.isPending || visible.isPending;
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['mall-comment'] });
    action.current?.reload();
  }
  async function show(row: ProductCommentRecord, replyMode = false) {
    if (operation.current) return;
    operation.current = true;
    setIsOpening(true);
    try {
      const value = await client.fetchQuery({
        queryKey: ['mall-comment', 'detail', row.id],
        queryFn: () => api.getComment(row.id),
      });
      if (replyMode) setReplying(value);
      else setDetail(value);
    } catch (reason) {
      message.error(String(reason));
    } finally {
      setIsOpening(false);
      operation.current = false;
    }
  }
  const columns: ProColumns<ProductCommentRecord>[] = [
    {
      title: '评价时间范围',
      dataIndex: 'createTimeRange',
      hideInTable: true,
      valueType: 'dateTimeRange',
      search: {
        transform: (value: string[]) => ({
          createTimeStart: value[0]?.replace(' ', 'T'),
          createTimeEnd: value[1]?.replace(' ', 'T'),
        }),
      },
    },
    {
      title: '评价内容',
      dataIndex: 'content',
      search: false,
      width: 240,
      render: (_, row) => (
        <Space orientation="vertical" size={4}>
          {can('product:comment:query') ? (
            <AdminDetailLink
              value={row.content || row.id}
              onDetail={() => show(row)}
              disabled={busy}
              multiline
            />
          ) : (
            <Typography.Paragraph ellipsis={{ rows: 2, tooltip: row.content }}>
              {row.content}
            </Typography.Paragraph>
          )}
          <Image.PreviewGroup>
            {(row.picUrls ?? [])
              .filter((url) => safeImage(url))
              .slice(0, 3)
              .map((url, index) => (
                <Image key={index} src={url} alt={`评价图片 ${index + 1}`} width={40} height={40} />
              ))}
          </Image.PreviewGroup>
          {(row.picUrls?.length ?? 0) > 3 && (
            <Typography.Text type="secondary">更多图片见详情</Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: '商品快照',
      dataIndex: 'spuName',
      width: 220,
      render: (_, row) => (
        <Space align="start">
          {safeImage(row.skuPicUrl) && (
            <Image width={48} height={48} src={safeImage(row.skuPicUrl)} alt="商品 SKU 图片" />
          )}
          <Space orientation="vertical" size={2}>
            <BusinessDetailLink target="spu" value={row.spuId}>
              {row.spuName ?? row.spuId}
            </BusinessDetailLink>
            {row.orderNo && <BusinessDetailLink target="order" value={row.orderNo} />}
          </Space>
        </Space>
      ),
    },
    {
      title: '会员昵称快照',
      dataIndex: 'userNickname',
      render: (_, row) => (
        <Space orientation="vertical" size={2}>
          {row.userNickname ?? '未记录'}
          {row.memberId === '0' ? (
            '后台自评'
          ) : (
            <BusinessDetailLink target="member" value={row.memberId} />
          )}
        </Space>
      ),
    },
    {
      title: '综合评分',
      dataIndex: 'score',
      valueType: 'select',
      valueEnum: {
        1: { text: '1分' },
        2: { text: '2分' },
        3: { text: '3分' },
        4: { text: '4分' },
        5: { text: '5分' },
      },
    },
    {
      title: '可见',
      dataIndex: 'visible',
      render: (_, row) => (
        <Space orientation="vertical" size={2}>
          {row.visible ? '显示' : '隐藏'}
          {row.replyStatus ? '已回复' : '未回复'}
        </Space>
      ),
      valueType: 'select',
      valueEnum: { true: { text: '显示' }, false: { text: '隐藏' } },
    },
    {
      title: '回复状态',
      dataIndex: 'replied',
      hideInTable: true,
      valueType: 'select',
      valueEnum: { true: { text: '已回复' }, false: { text: '未回复' } },
      render: (_, row) => (row.replyStatus ? '已回复' : '未回复'),
    },
    { title: '评价时间', dataIndex: 'createTime', search: false },
    {
      title: '订单编号',
      dataIndex: 'orderNo',
      hideInTable: true,
      order: 100,
      fieldProps: { maxLength: 40 },
    },
    { title: '商品编号', dataIndex: 'spuId', hideInTable: true },
    { title: '会员编号', dataIndex: 'memberId', hideInTable: true },
    { title: '订单 ID', dataIndex: 'orderId', hideInTable: true },
    {
      title: '操作',
      valueType: 'option',
      width: 145,
      fixed: 'right',
      render: (_, row) => [
        can('product:comment:query') && can('product:comment:reply') ? (
          <Button key="reply" type="link" disabled={busy} onClick={() => show(row, true)}>
            回复
          </Button>
        ) : null,
        can('product:comment:edit') ? (
          <Popconfirm
            key="visible"
            title={row.visible ? '隐藏此评价？' : '显示此评价？'}
            onConfirm={async () => {
              if (operation.current) return;
              operation.current = true;
              try {
                await visible.mutateAsync({ id: row.id, value: !row.visible });
                message.success('显隐已修改');
                try {
                  await refresh();
                } catch (reason) {
                  message.warning('修改已成功，刷新失败：' + String(reason));
                }
              } catch (reason) {
                message.error(String(reason));
              } finally {
                operation.current = false;
              }
            }}
          >
            <Button type="link" disabled={busy}>
              {row.visible ? '隐藏' : '显示'}
            </Button>
          </Popconfirm>
        ) : null,
      ],
    },
  ];
  if (!can('product:comment:list')) return <Result status="403" title="无商品评价查询权限" />;
  return (
    <AdminListPage title="商品评价">
      {error ? <Alert type="error" showIcon message={error} /> : null}
      <AdminProTable<ProductCommentRecord>
        fitContent
        rememberContext="main"
        toolBarRender={() =>
          can('product:comment:create')
            ? [
                <Button
                  key="create"
                  type="primary"
                  onClick={() => {
                    setCreateUnknown(false);
                    setCreating(true);
                  }}
                >
                  新增自评
                </Button>,
              ]
            : []
        }
        columns={columns}
        actionRef={action}
        rowKey="id"
        pagination={{ defaultPageSize: 20, showSizeChanger: true, pageSizeOptions: [20, 50, 100] }}
        request={async (params) => {
          const query: ProductCommentQuery = {
            userNickname: params.userNickname?.trim() || undefined,
            orderNo: params.orderNo?.trim() || undefined,
            orderId: params.orderId || undefined,
            spuName: params.spuName?.trim() || undefined,
            createTimeStart: params.createTimeStart,
            createTimeEnd: params.createTimeEnd,
            spuId: params.spuId || undefined,
            memberId: params.memberId || undefined,
            score:
              params.score === undefined || params.score === '' ? undefined : Number(params.score),
            visible: filterFlag(params.visible),
            replied: filterFlag(params.replied),
            pageNum: params.current ?? 1,
            pageSize: params.pageSize ?? 20,
          };
          try {
            const result = await client.fetchQuery({
              queryKey: ['mall-comment', 'page', query],
              queryFn: () => api.getComments(query),
            });
            setError('');
            return result;
          } catch (reason) {
            setError(String(reason));
            return { data: [], total: 0, success: false };
          }
        }}
      />
      <AdminModalForm<{
        userNickname: string;
        userAvatar: string;
        skuId: string;
        descriptionScores: number;
        benefitScores: number;
        content: string;
        pictures?: string;
      }>
        title="添加后台自评"
        open={creating}
        onOpenChange={setCreating}
        loading={createPending}
        modalProps={{ destroyOnHidden: true, maskClosable: false }}
        onFinish={async (values) => {
          if (operation.current || createUnknown) return false;
          const picUrls = values.pictures?.split(/\s+/).filter(Boolean) ?? [];
          if (picUrls.length > 9 || picUrls.some((url) => !/^https:\/\/[^\s]+$/.test(url))) {
            message.error('最多9张图片，填写HTTPS地址');
            return false;
          }
          operation.current = true;
          setCreatePending(true);
          try {
            await api.createSelfComment({
              userNickname: values.userNickname,
              userAvatar: values.userAvatar,
              skuId: values.skuId,
              descriptionScores: values.descriptionScores,
              benefitScores: values.benefitScores,
              content: values.content,
              picUrls,
            });
            setCreating(false);
            message.success('自评已创建');
            try {
              await refresh();
            } catch {
              message.warning('已创建，刷新失败，请手动刷新');
            }
            return true;
          } catch (reason) {
            setCreateUnknown(true);
            message.error('创建未确认，请先关闭并查询评价列表核对，勿重复提交：' + String(reason));
            return false;
          } finally {
            operation.current = false;
            setCreatePending(false);
          }
        }}
      >
        <p>后台自评不关联真实会员、订单，也不更新订单评价状态。</p>
        {createUnknown ? <Alert type="warning" message="结果未确认，请先查询列表核对" /> : null}
        <ProFormText
          name="skuId"
          label="SKU编号"
          rules={[{ required: true, pattern: /^[1-9]\d*$/ }]}
        />
        <ProFormText
          name="userNickname"
          label="评价人昵称"
          rules={[{ required: true, whitespace: true, max: 80 }]}
        />
        <ProFormText
          name="userAvatar"
          label="头像HTTPS地址"
          rules={[{ required: true, pattern: /^https:\/\/[^\s]+$/, max: 1024 }]}
        />
        <ProFormDigit
          name="descriptionScores"
          label="描述评分"
          min={1}
          max={5}
          fieldProps={{ precision: 0 }}
          rules={[{ required: true }]}
        />
        <ProFormDigit
          name="benefitScores"
          label="服务评分"
          min={1}
          max={5}
          fieldProps={{ precision: 0 }}
          rules={[{ required: true }]}
        />
        <ProFormTextArea
          name="content"
          label="评价内容"
          rules={[{ required: true, whitespace: true, max: 1000 }]}
        />
        <ProFormTextArea name="pictures" label="图片HTTPS地址（每行一项，最多9张）" />
      </AdminModalForm>
      <Drawer
        title="评价详情"
        open={!!detail}
        onClose={() => setDetail(undefined)}
        size="min(760px, 100vw)"
      >
        {detail ? (
          <>
            <ProDescriptions
              dataSource={detail}
              className="comment-detail"
              column={2}
              columns={[
                { title: '评价编号', dataIndex: 'id' },
                {
                  title: '商品编号',
                  render: () => <BusinessDetailLink target="spu" value={detail.spuId} />,
                },
                { title: '订单 ID', dataIndex: 'orderId' },
                {
                  title: '订单编号',
                  render: () => <BusinessDetailLink target="order" value={detail.orderNo} />,
                },
                { title: '订单项编号', dataIndex: 'orderItemId' },
                {
                  title: '会员编号',
                  render: () =>
                    detail.memberId === '0' ? (
                      '后台自评'
                    ) : (
                      <BusinessDetailLink target="member" value={detail.memberId} />
                    ),
                },
                { title: '昵称快照', dataIndex: 'userNickname' },
                {
                  title: '会员头像',
                  render: () =>
                    safeImage(detail.userAvatar) ? (
                      <Image src={safeImage(detail.userAvatar)} width={80} />
                    ) : (
                      '未记录'
                    ),
                },
                {
                  title: '原商品图片',
                  render: () =>
                    safeImage(detail.skuPicUrl) ? (
                      <Image src={safeImage(detail.skuPicUrl)} width={100} />
                    ) : (
                      '未记录'
                    ),
                },
                {
                  title: '是否匿名',
                  render: () =>
                    detail.anonymous == null ? '未记录' : detail.anonymous ? '是' : '否',
                },
                { title: '原商品名称', dataIndex: 'spuName' },
                { title: '综合评分', dataIndex: 'score' },
                { title: '描述评分', dataIndex: 'descriptionScores' },
                { title: '服务评分', dataIndex: 'benefitScores' },
                {
                  title: '规格快照',
                  render: () =>
                    detail.skuProperties
                      ?.map((v) => v.specName + '：' + v.specValueName)
                      .join(' / ') ?? '未记录',
                },
                { title: '评价时间', dataIndex: 'createTime' },
                { title: '内容', dataIndex: 'content', span: 2 },
                { title: '回复内容', dataIndex: 'replyContent', span: 2 },
                { title: '回复人编号', dataIndex: 'replyUserId' },
                { title: '回复时间', dataIndex: 'replyTime' },
              ]}
            />
            <Image.PreviewGroup>
              {detail.picUrls
                ?.filter((url) => safeImage(url))
                .map((url) => (
                  <Image key={url} src={url} width={120} />
                ))}
            </Image.PreviewGroup>
          </>
        ) : null}
      </Drawer>
      <AdminModalForm<{ content: string }>
        key={replying?.id ?? 'reply'}
        title="回复商品评价"
        open={!!replying}
        onOpenChange={(open) => {
          if (!open) setReplying(undefined);
        }}
        initialValues={{ content: replying?.replyContent ?? '' }}
        loading={reply.isPending}
        modalProps={{ destroyOnHidden: true, maskClosable: false }}
        onFinish={async (values) => {
          if (operation.current || !replying) return false;
          operation.current = true;
          try {
            const saved = await reply.mutateAsync({ id: replying.id, content: values.content });
            if (!saved.replyStatus || saved.id !== replying.id) throw Error('回复结果未确认');
            setReplying(undefined);
            message.success('回复已保存');
            try {
              await refresh();
            } catch (reason) {
              message.warning('回复已成功，刷新失败：' + String(reason));
            }
            return true;
          } catch (reason) {
            message.error(String(reason));
            return false;
          } finally {
            operation.current = false;
          }
        }}
      >
        <p>{replying?.content}</p>
        <ProFormTextArea
          name="content"
          label="回复内容"
          rules={[{ required: true, whitespace: true }, { max: 1000 }]}
        />
      </AdminModalForm>
    </AdminListPage>
  );
}

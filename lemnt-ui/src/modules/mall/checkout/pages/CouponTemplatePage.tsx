import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useRef, useState } from 'react';
import { type ProColumns } from '@ant-design/pro-components';
import {
  App,
  Button,
  Popconfirm,
  Result,
  Progress,
  Space,
  Input,
  Select,
  Card,
  Typography,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { listContextEpoch } from '@/shared/listContext/listContextMemory';
import {
  getCouponTemplatePage,
  deleteCouponTemplate,
  enableCouponTemplate,
} from '../api/checkoutApi';
import { checkoutKeys } from '../hooks/checkoutKeys';
import { couponKindEnum } from '../constants';
import { CouponBatchIssueDialog } from '../components/CouponBatchIssueDialog';
import type { CouponTemplate } from '../types';

const EDIT_PATH = '/mall/coupon/edit';

export default function CouponTemplatePage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [issuing, setIssuing] = useState<CouponTemplate>();
  const [recovering, setRecovering] = useState(false);
  const [keyword, setKeyword] = useAdminListState('keyword', '');
  const [searchText, setSearchText] = useState(keyword);
  const [kind, setKind] = useAdminListState<CouponTemplate['kind'] | undefined>('kind', undefined);
  const [enabled, setEnabled] = useAdminListState<boolean | undefined>('enabled', undefined);
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const params = { ...page, keyword: keyword.trim() || undefined, kind, enabled };
  const templates = useQuery({
    queryKey: checkoutKeys.templatePage(params),
    queryFn: () => getCouponTemplatePage(params),
    enabled: can('mall:coupon-template:list'),
  });
  const deleting = useRef(false);
  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (!(await deleteCouponTemplate(id))) throw Error('模板未确认删除成功');
    },
  });
  const enable = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      enableCouponTemplate(id, enabled),
  });
  async function refresh() {
    try {
      await client.invalidateQueries({ queryKey: checkoutKeys.all }, { throwOnError: true });
    } catch (reason) {
      message.warning(`已保存，但刷新失败：${String(reason)}`);
    }
  }
  const columns: ProColumns<CouponTemplate>[] = [
    {
      title: '优惠券模板',
      width: 204,
      dataIndex: 'name',
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          multiline
          description={`${row.code} · ID ${row.id}`}
          onDetail={
            can('mall:coupon-template:list')
              ? () => navigate(EDIT_PATH + '?id=' + encodeURIComponent(row.id) + '&view=1')
              : undefined
          }
        />
      ),
    },
    { title: '类型', width: 85, dataIndex: 'kind', valueEnum: couponKindEnum },
    {
      title: '优惠规则',
      key: 'rule',
      width: 155,
      render: (_, row) => (
        <AdminEntityCell
          title={
            row.kind === 'FIXED'
              ? `减 ${row.fixedAmount} 元`
              : `支付 ${row.discountPercent}%${row.discountLimit ? `，最多减 ${row.discountLimit} 元` : ''}`
          }
          description={`门槛：${row.threshold} 元`}
          multiline
        />
      ),
    },
    {
      title: '发放进度',
      key: 'progress',
      width: 112,
      render: (_, row) => (
        <div style={{ minWidth: 100 }}>
          {row.takeType === 'USER' && row.totalCount > 0 && (
            <Progress
              percent={Math.min(
                100,
                Math.max(0, Math.floor((row.issuedCount / row.totalCount) * 100)),
              )}
              showInfo={false}
              size="small"
            />
          )}
          <span>
            {row.issuedCount} /{' '}
            {row.takeType !== 'USER' || row.totalCount === -1 ? '不限' : row.totalCount}
          </span>
        </div>
      ),
    },
    {
      title: '有效期',
      key: 'validity',
      width: 164,
      render: (_, row) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text ellipsis={{ tooltip: true }}>
            {row.validityType === 'TERM'
              ? `领取 ${row.fixedStartTerm} 天后生效`
              : (row.validFrom ?? '—')}
          </Typography.Text>
          <Typography.Text type="secondary" ellipsis={{ tooltip: true }}>
            {row.validityType === 'TERM'
              ? `有效 ${row.fixedEndTerm} 天`
              : `至 ${row.validUntil ?? '—'}`}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: '状态',
      key: 'enabled',
      width: 84,
      render: (_, row) => (
        <AdminStateTag tone={row.enabled ? 'success' : 'default'}>
          {row.enabled ? '启用' : '停用'}
        </AdminStateTag>
      ),
    },
    {
      title: '发放方式',
      width: 106,
      dataIndex: 'takeType',
      valueEnum: {
        USER: { text: '会员领取' },
        ADMIN: { text: '后台发放' },
        REGISTER: { text: '注册赠送' },
      },
    },
    { title: '门槛（元）', width: 100, dataIndex: 'threshold' },
    { title: '过期时间', width: 164, dataIndex: 'validUntil' },
    {
      title: '操作',
      width: 150,
      fixed: 'right',
      valueType: 'option',
      render: (_, row) => [
        can('mall:coupon-template:edit') && (
          <Button key="edit" type="link" onClick={() => navigate(`${EDIT_PATH}?id=${row.id}`)}>
            {LIST_ACTION.edit}
          </Button>
        ),
        row.enabled && row.takeType === 'ADMIN' && can('mall:coupon:issue') && (
          <Button key="issue" type="link" onClick={() => setIssuing(row)}>
            {LIST_ACTION.issueCoupon}
          </Button>
        ),
        can('mall:coupon-template:remove') && (
          <Popconfirm
            key="delete"
            title="删除模板？已发券继续有效。"
            okButtonProps={{ loading: remove.isPending }}
            onConfirm={async () => {
              if (deleting.current || !can('mall:coupon-template:remove')) return;
              deleting.current = true;
              try {
                await remove.mutateAsync(row.id);
                message.success('已删除');
                await refresh();
              } catch (e) {
                message.error(String(e));
              } finally {
                deleting.current = false;
              }
            }}
          >
            <Button type="link" danger disabled={remove.isPending}>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
        can('mall:coupon-template:edit') && (
          <Popconfirm
            key="enable"
            title={row.enabled ? '停用后禁止新发放，会员已领券继续有效。确认停用？' : '确认启用？'}
            onConfirm={async () => {
              try {
                if (!(await enable.mutateAsync({ id: row.id, enabled: !row.enabled })))
                  throw new Error('模板不存在');
                message.success('状态已更新');
                await refresh();
              } catch (reason) {
                message.error(String(reason));
              }
            }}
          >
            <Button type="link" disabled={enable.isPending}>
              {row.enabled ? '停用' : '启用'}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
  if (!can('mall:coupon-template:list'))
    return <Result status="403" title="没有优惠券模板查询权限" />;
  return (
    <AdminListPage title="优惠券模板与发放">
      <Card size="small" style={{ marginBottom: 12 }}>
        <Space wrap>
          <Input.Search
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            onSearch={(value) => {
              setKeyword(value.trim());
              setPage({ ...page, pageNum: 1 });
            }}
            maxLength={100}
            enterButton="搜索"
            allowClear
            placeholder="搜索优惠券名称、编码或编号"
            style={{ width: 260 }}
          />
          <Select
            value={kind}
            onChange={(value) => {
              setKind(value);
              setPage({ ...page, pageNum: 1 });
            }}
            allowClear
            placeholder="优惠券类型"
            style={{ width: 160 }}
            options={Object.entries(couponKindEnum).map(([value, label]) => ({
              value,
              label: typeof label === 'string' ? label : label.text,
            }))}
          />
          <Button
            onClick={() => {
              setSearchText('');
              setKeyword('');
              setKind(undefined);
              setEnabled(undefined);
              setPage({ ...page, pageNum: 1 });
            }}
          >
            重置
          </Button>
        </Space>
      </Card>
      <AdminProTable<CouponTemplate>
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
        workspaceColumns={{ defaultHidden: ['validUntil', 'threshold'] }}
        rememberContext="main"
        rowKey="id"
        search={false}
        columns={columns}
        loading={templates.isFetching}
        dataSource={templates.isError ? [] : (templates.data?.records ?? [])}
        knownTotal={templates.isSuccess && !templates.isFetching ? templates.data.total : undefined}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: templates.data?.total ?? 0,
          showSizeChanger: true,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
        statusTabs={{
          activeKey: enabled === undefined ? 'all' : String(enabled),
          items: [
            { key: 'all', label: '全部模板' },
            { key: 'true', label: '启用' },
            { key: 'false', label: '停用' },
          ],
          onChange: (key) => {
            setEnabled(key === 'all' ? undefined : key === 'true');
            setPage({ ...page, pageNum: 1 });
          },
        }}

        toolBarRender={() => [
          can('mall:coupon:issue') && (
            <Button key="recover" onClick={() => setRecovering(true)}>
              查询发券批次
            </Button>
          ),
          can('mall:coupon-template:add') && (
            <Button key="add" type="primary" onClick={() => navigate(EDIT_PATH)}>
              新增优惠券模板
            </Button>
          ),
        ]}
      />
      {can('mall:coupon:issue') && (issuing || recovering) && (
        <CouponBatchIssueDialog
          key={listContextEpoch() + ':' + (issuing?.id ?? 'recover')}
          template={issuing}
          onRefresh={refresh}
          onClose={() => {
            setIssuing(undefined);
            setRecovering(false);
          }}
        />
      )}
    </AdminListPage>
  );
}

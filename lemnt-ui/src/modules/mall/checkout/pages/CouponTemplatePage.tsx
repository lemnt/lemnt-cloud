import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';
import { ProFormText, type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Popconfirm, Result, Progress, Space, Input, Select, Card } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  getCouponTemplates,
  deleteCouponTemplate,
  enableCouponTemplate,
  issueCoupon,
  getPublicCouponTemplates,
  setCouponPublicClaim,
} from '../api/checkoutApi';
import { positiveId } from '../checkoutDecoders';
import { checkoutKeys } from '../hooks/checkoutKeys';
import { couponKindEnum } from '../constants';
import { CouponMemberField } from '../components/CouponMemberPicker';
import type { CouponTemplate } from '../types';

const EDIT_PATH = '/mall/coupon/edit';

export default function CouponTemplatePage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [issuing, setIssuing] = useState<CouponTemplate>();
  const [keyword, setKeyword] = useAdminListState('keyword', '');
  const [kind, setKind] = useAdminListState<CouponTemplate['kind'] | undefined>('kind', undefined);
  const [enabled, setEnabled] = useAdminListState<boolean | undefined>('enabled', undefined);
  const templates = useQuery({
    queryKey: checkoutKeys.templates(),
    queryFn: getCouponTemplates,
    enabled: can('mall:coupon-template:list'),
  });
  const publicClaims = useQuery({
    queryKey: checkoutKeys.publicClaims(),
    queryFn: getPublicCouponTemplates,
    enabled: can('mall:coupon-template:list'),
  });
  const publish = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      setCouponPublicClaim(id, enabled),
  });
  const enable = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      enableCouponTemplate(id, enabled),
  });
  const issue = useMutation({
    mutationFn: ({ memberId, templateId }: { memberId: string; templateId: string }) =>
      issueCoupon(memberId, templateId),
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
      dataIndex: 'name',
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          description={`${row.code} · ID ${row.id}`}
          onDetail={
            can('mall:coupon-template:list')
              ? () => navigate(EDIT_PATH + '?id=' + encodeURIComponent(row.id) + '&view=1')
              : undefined
          }
        />
      ),
    },
    { title: '类型', dataIndex: 'kind', valueEnum: couponKindEnum },
    {
      title: '优惠规则',
      renderText: (_, row) =>
        row.kind === 'FIXED'
          ? `减 ${row.fixedAmount} 元`
          : `支付 ${row.discountPercent}%${row.discountLimit ? `，最多减 ${row.discountLimit} 元` : ''}`,
    },
    {
      title: '发放进度',
      render: (_, row) => (
        <div style={{ minWidth: 100 }}>
          {row.totalCount > 0 && (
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
            {row.issuedCount} / {row.totalCount === -1 ? '不限' : row.totalCount}
          </span>
        </div>
      ),
    },
    {
      title: '有效期',
      renderText: (_, row) =>
        row.validityType === 'TERM'
          ? `领取 ${row.fixedStartTerm} 天后生效，有效 ${row.fixedEndTerm} 天`
          : `${row.validFrom} 至 ${row.validUntil}`,
    },
    {
      title: '状态',
      render: (_, row) => (
        <AdminStateTag tone={row.enabled ? 'success' : 'default'}>
          {row.enabled ? '启用' : '停用'}
        </AdminStateTag>
      ),
    },
    {
      title: '会员自助领取',
      renderText: (_, row) =>
        publicClaims.isSuccess
          ? publicClaims.data.includes(row.id)
            ? '已开放'
            : '未开放'
          : '读取未完成',
    },
    { title: '门槛（元）', dataIndex: 'threshold' },
    { title: '过期时间', dataIndex: 'validUntil' },
    {
      title: '操作',
      valueType: 'option',
      render: (_, row) => [
        can('mall:coupon-template:edit') && (
          <Button key="edit" type="link" onClick={() => navigate(`${EDIT_PATH}?id=${row.id}`)}>
            {LIST_ACTION.edit}
          </Button>
        ),
        can('mall:coupon-template:remove') && (
          <Popconfirm
            key="delete"
            title="删除模板？已发券继续有效。"
            onConfirm={async () => {
              try {
                await deleteCouponTemplate(row.id);
                message.success('已删除');
                await refresh();
              } catch (e) {
                message.error(String(e));
              }
            }}
          >
            <Button type="link" danger>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
        can('mall:coupon-template:edit') && publicClaims.isSuccess && (
          <Popconfirm
            key="public"
            title={
              publicClaims.data.includes(row.id)
                ? '关闭会员自助领取？已领券不受此开关影响。'
                : '开放会员自助领取？仍受模板启用、有效期、名额与每人限领规则约束。'
            }
            onConfirm={async () => {
              try {
                await publish.mutateAsync({
                  id: row.id,
                  enabled: !publicClaims.data.includes(row.id),
                });
                message.success('公开领取设置已保存');
                await refresh();
              } catch (e) {
                message.error(String(e));
              }
            }}
          >
            <Button type="link" disabled={publish.isPending}>
              {publicClaims.data.includes(row.id) ? '关闭自助领取' : '开放自助领取'}
            </Button>
          </Popconfirm>
        ),
        can('mall:coupon:issue') && (
          <Button
            key="issue"
            type="link"
            disabled={!row.enabled || row.takeType !== 'ADMIN' || issue.isPending}
            onClick={() => setIssuing(row)}
          >
            {LIST_ACTION.issueCoupon}
          </Button>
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
      <Alert
        type="info"
        title="后台授权操作；领取次数、适用范围和有效期按模板配置；已发券保留领取时的权益。"
      />
      {publicClaims.isError && (
        <Alert
          type="error"
          title="公开领取设置读取失败，操作已禁止"
          action={<Button onClick={() => publicClaims.refetch()}>重试</Button>}
        />
      )}
      {templates.isError && (
        <Alert
          type="error"
          title="模板读取失败"
          description={String(templates.error)}
          action={<Button onClick={() => templates.refetch()}>重试</Button>}
        />
      )}
      <Card size="small" style={{ marginBottom: 12 }}>
        <Space wrap>
          <Input.Search
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            allowClear
            placeholder="搜索优惠券名称、编码或编号"
            style={{ width: 260 }}
          />
          <Select
            value={kind}
            onChange={setKind}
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
              setKeyword('');
              setKind(undefined);
              setEnabled(undefined);
            }}
          >
            重置
          </Button>
        </Space>
      </Card>
      <AdminProTable<CouponTemplate>
        rememberContext="main"
        rowKey="id"
        search={false}
        columns={columns}
        loading={templates.isFetching}
        dataSource={(templates.data ?? []).filter(
          (row) =>
            (!keyword.trim() ||
              [row.name, row.code, row.id].some((value) =>
                value.toLowerCase().includes(keyword.trim().toLowerCase()),
              )) &&
            (!kind || row.kind === kind) &&
            (enabled === undefined || row.enabled === enabled),
        )}
        statusTabs={{
          activeKey: enabled === undefined ? 'all' : String(enabled),
          items: [
            { key: 'all', label: '全部模板' },
            { key: 'true', label: '启用' },
            { key: 'false', label: '停用' },
          ],
          onChange: (key) => setEnabled(key === 'all' ? undefined : key === 'true'),
        }}
        scroll={{ x: 1200 }}
        toolBarRender={() => [
          can('mall:coupon-template:add') && (
            <Button key="add" type="primary" onClick={() => navigate(EDIT_PATH)}>
              新增优惠券模板
            </Button>
          ),
        ]}
      />
      <AdminModalForm<{ memberId: string }>
        key={issuing?.id ?? 'issue'}
        title={`发放：${issuing?.name ?? ''}`}
        open={Boolean(issuing)}
        onOpenChange={(value) => {
          if (!value) setIssuing(undefined);
        }}
        modalProps={{ destroyOnHidden: true, maskClosable: false }}
        submitter={{ submitButtonProps: { loading: issue.isPending } }}
        onFinish={async ({ memberId }) => {
          if (!issuing || issue.isPending || !can('mall:coupon:issue')) return false;
          try {
            const coupon = await issue.mutateAsync({
              memberId: positiveId(memberId.trim()),
              templateId: issuing.id,
            });
            message.success(`已发放优惠券 ${coupon.id}，状态 ${coupon.status}`);
            setIssuing(undefined);
            await refresh();
            return true;
          } catch (reason) {
            message.error(String(reason));
            return false;
          }
        }}
      >
        {can('member:user:query') ? (
          <CouponMemberField />
        ) : (
          <ProFormText
            name="memberId"
            label="目标会员编号"
            tooltip="无会员查询权限时，仅可按已知编号发放"
            rules={[
              { required: true },
              { pattern: /^[1-9]\d{0,18}$/, message: '请输入正整数编号' },
            ]}
          />
        )}
      </AdminModalForm>
    </AdminListPage>
  );
}

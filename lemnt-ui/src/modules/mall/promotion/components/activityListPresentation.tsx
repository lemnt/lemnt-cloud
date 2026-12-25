import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { Typography } from 'antd';
import styles from './activityListPresentation.module.css';
import type { ActivityLifecycle, ActivityListRow } from '../types';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import type { AdminTableStatusTabs } from '@/shared/components/AdminProTable';

/** 当前契约仅有开/关两个服务端状态，不将当前分页行数伪装成全量统计。 */
export function activityStatusTabs(
  status: 0 | 1 | undefined,
  change: (status?: 0 | 1) => void,
): AdminTableStatusTabs {
  return {
    activeKey: status === undefined ? 'all' : String(status),
    items: [
      { key: 'all', label: '全部活动' },
      { key: '0', label: '开启' },
      { key: '1', label: '关闭' },
    ],
    onChange: (key) => change(key === '0' ? 0 : key === '1' ? 1 : undefined),
  };
}
const lifecycleLabels = {
  UPCOMING: '未开始',
  ACTIVE: '进行中',
  ENDED: '已结束',
  CLOSED: '已关闭',
} as const;
const lifecycleTones = {
  UPCOMING: 'warning',
  ACTIVE: 'success',
  ENDED: 'default',
  CLOSED: 'default',
} as const;

/** 时间型活动统一用服务端筛选；积分商城仍使用启停状态。总量由当前筛选分页返回。 */
export function activityLifecycleTabs(
  lifecycle: ActivityLifecycle | undefined,
  change: (lifecycle?: ActivityLifecycle) => void,
): AdminTableStatusTabs {
  return {
    activeKey: lifecycle ?? 'all',
    items: [
      { key: 'all', label: '全部活动' },
      ...Object.entries(lifecycleLabels).map(([key, label]) => ({ key, label })),
    ],
    onChange: (key) =>
      change(Object.hasOwn(lifecycleLabels, key) ? (key as ActivityLifecycle) : undefined),
  };
}

export function ActivityLifecycleTag({
  row,
  seckill = false,
}: {
  row: { status: 0 | 1; lifecycle?: ActivityLifecycle };
  seckill?: boolean;
}) {
  const lifecycle = row.lifecycle ?? (row.status === 1 ? 'CLOSED' : undefined);
  return (
    <span
      title={
        !lifecycle
          ? '服务端未返回生命周期，请升级营销服务后刷新'
          : seckill
            ? '活动日期范围；实际参与仍受每日秒杀时段、库存和资格限制'
            : '按列表查询时的服务端活动时间判断；实际参与仍受商品和资格限制'
      }
    >
      <AdminStateTag tone={lifecycle ? lifecycleTones[lifecycle] : 'default'}>
        {lifecycle ? lifecycleLabels[lifecycle] : '开启（时间未知）'}
      </AdminStateTag>
    </span>
  );
}

export function ActivityEntity({
  name,
  id,
  onDetail,
}: {
  name: string;
  id: string;
  onDetail?: () => void;
}) {
  return (
    <AdminEntityCell title={name} onDetail={onDetail} description={`活动编号：${id}`} multiline />
  );
}

/** 概览只来自分页 DTO，不按当前页商品数量猜测全量规则，也不发逐行详情请求。 */
export function rewardRuleOverview(row: ActivityListRow): string {
  const total = row.rewardOverview?.ruleCount ?? row.rules?.length;
  if (total === undefined || !row.conditionType) return '未返回规则';
  if (total === 0) return '无规则';
  const compact = row.rewardOverview?.first;
  const old = row.rules?.[0];
  const first = compact ?? old;
  if (!first) return '未返回规则';
  const unit = row.conditionType === 'COUNT' ? '件' : '元';
  const gifts = [
    first.freeDelivery && '包邮',
    first.point ? `赠${first.point}积分` : '',
    (compact?.couponGift ?? Object.keys(old?.giveCouponTemplateCounts ?? {}).length > 0) && '赠券',
  ].filter(Boolean);
  return [`满${first.limit}${unit}减${first.discountPrice}元`, ...gifts, `共${total}档`].join(
    ' · ',
  );
}
export function discountRuleOverview(row: ActivityListRow): string {
  const total = row.discountOverview?.ruleCount ?? row.products?.length;
  if (total === undefined) return '未返回规则';
  if (total === 0) return '无规则';
  const first = row.discountOverview?.first ?? row.products?.[0];
  if (!first) return '未返回规则';
  const rule =
    first.discountType === 'PERCENT'
      ? `${first.discountPercent! / 1000}折`
      : `每件减${first.discountPrice}元`;
  return `${rule} · 共${total}个SKU规则`;
}
export function discountProductCount(row: ActivityListRow): string {
  const count =
    row.discountOverview?.productCount ??
    (row.products ? new Set(row.products.map((v) => v.spuId)).size : undefined);
  return count === undefined ? '未返回商品' : `${count}件商品`;
}

/** 真实开始/结束时间逐行展示，避免长时间范围压缩活动操作列。 */
export function ActivityTimeRange({ start, end }: { start: string; end: string }) {
  return (
    <div className={styles.timeRange}>
      <Typography.Text ellipsis={{ tooltip: start }}>{start}</Typography.Text>
      <Typography.Text type="secondary" ellipsis={{ tooltip: end }}>
        至 {end}
      </Typography.Text>
    </div>
  );
}

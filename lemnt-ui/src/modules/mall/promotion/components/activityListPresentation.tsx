import type { ActivityListRow } from '../types';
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
export function ActivityEntity({
  name,
  id,
  onDetail,
}: {
  name: string;
  id: string;
  onDetail?: () => void;
}) {
  return <AdminEntityCell title={name} onDetail={onDetail} description={`活动编号：${id}`} />;
}

/** 概览只来自分页 DTO，不按当前页商品数量猜测全量规则，也不发逐行详情请求。 */
export function rewardRuleOverview(row: ActivityListRow): string {
  if (!row.rules || !row.conditionType) return '未返回规则';
  if (row.rules.length === 0) return '无规则';
  const first = row.rules[0];
  const unit = row.conditionType === 'COUNT' ? '件' : '元';
  const gifts = [
    first.freeDelivery && '包邮',
    first.point ? `赠${first.point}积分` : '',
    Object.keys(first.giveCouponTemplateCounts ?? {}).length > 0 && '赠券',
  ].filter(Boolean);
  return [
    `满${first.limit}${unit}减${first.discountPrice}元`,
    ...gifts,
    `共${row.rules.length}档`,
  ].join(' · ');
}
export function discountRuleOverview(row: ActivityListRow): string {
  if (!row.products) return '未返回规则';
  if (!row.products.length) return '无规则';
  const first = row.products[0];
  const rule =
    first.discountType === 'PERCENT'
      ? `${first.discountPercent! / 1000}折`
      : `每件减${first.discountPrice}元`;
  return `${rule} · 共${row.products.length}个SKU规则`;
}
export function discountProductCount(row: ActivityListRow): string {
  return row.products ? `${new Set(row.products.map((v) => v.spuId)).size}件商品` : '未返回商品';
}

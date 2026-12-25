import type { ActivityLifecycle } from './types';

export function decodeActivityLifecycle(value: unknown): ActivityLifecycle | undefined {
  if (value == null) return undefined;
  if (value === 'UPCOMING' || value === 'ACTIVE' || value === 'ENDED' || value === 'CLOSED')
    return value;
  throw new Error('活动生命周期不合法');
}

/** 防止旧服务忽略筛选后仍把不匹配的分页数据展示为已筛选结果。 */
export function assertActivityLifecyclePage<T extends { lifecycle?: ActivityLifecycle }>(
  page: { records: T[]; total: number },
  lifecycle?: ActivityLifecycle,
) {
  if (lifecycle && page.records.some((row) => row.lifecycle !== lifecycle))
    throw new Error('活动生命周期筛选结果不一致，请刷新或升级营销服务');
  return page;
}

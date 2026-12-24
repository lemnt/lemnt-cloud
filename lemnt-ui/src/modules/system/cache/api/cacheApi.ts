import { request } from '@/api/request';

export type SystemCacheKind = 'configuration' | 'dictionary';

const CACHE_ENDPOINTS: Record<SystemCacheKind, string> = {
  configuration: '/system/configurations/refresh-cache',
  dictionary: '/system/dictionary-types/refresh-cache',
};

/** 仅刷新已明确提供的两类系统缓存，不操作 Redis 全库或其他业务数据。 */
export async function refreshSystemCache(kind: SystemCacheKind): Promise<void> {
  const response = await request<boolean>({
    url: CACHE_ENDPOINTS[kind],
    method: 'DELETE',
  });
  if (response.data !== true) throw new Error('缓存刷新未成功，请检查服务状态后重试');
}

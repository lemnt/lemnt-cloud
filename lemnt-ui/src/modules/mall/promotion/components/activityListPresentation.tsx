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
export function ActivityEntity({ name, id }: { name: string; id: string }) {
  return <AdminEntityCell title={name} description={`活动编号：${id}`} />;
}

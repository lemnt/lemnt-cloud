import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { MemberProfile } from '../types';

/** 会员详情页和快捷查看共用同一组概况字段。 */
export function MemberOverview({ value, compact }: { value: MemberProfile; compact?: boolean }) {
  return (
    <AdminDetailSection
      compact={compact}
      title={value.nickname || `会员 ${value.id}`}
      items={[
        { key: 'id', label: '会员编号', children: value.id },
        { key: 'status', label: '状态', children: value.status === 1 ? '启用' : '停用' },
        {
          key: 'level',
          label: '会员等级',
          children: value.levelName ?? (value.levelId ? `ID ${value.levelId}` : '未设置'),
        },
        { key: 'points', label: '积分', children: value.points },
        { key: 'experience', label: '经验', children: value.experience },
        { key: 'mobile', label: '手机号', children: value.mobile },
      ]}
    />
  );
}

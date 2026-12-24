import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { memberSexLabels, type MemberProfile } from '../types';

interface MemberProfileDetailsProps {
  value: MemberProfile;
  areaText: string;
  tagsText: string;
}

export function MemberProfileDetails({ value, areaText, tagsText }: MemberProfileDetailsProps) {
  return (
    <>
      <AdminDetailSection
        compact
        title="基本资料"
        items={[
          { key: 'id', label: '会员编号', children: value.id },
          { key: 'nickname', label: '昵称', children: value.nickname },
          { key: 'name', label: '真实姓名', children: value.name ?? '未记录' },
          { key: 'sex', label: '性别', children: memberSexLabels[value.sex ?? 0] ?? '未记录' },
          { key: 'status', label: '状态', children: value.status === 1 ? '启用' : '停用' },
          { key: 'birthday', label: '生日', children: value.birthday ?? '未设置' },
          { key: 'mark', label: '后台备注', children: value.mark ?? '未记录', span: 'filled' },
        ]}
      />
      <AdminDetailSection
        compact
        title="联系信息"
        items={[
          { key: 'mobile', label: '手机', children: value.mobile ?? '未设置' },
          { key: 'email', label: '邮箱', children: value.email ?? '未设置' },
          { key: 'area', label: '地区', children: areaText, span: 'filled' },
        ]}
      />
      <AdminDetailSection
        compact
        title="会员权益"
        items={[
          {
            key: 'level',
            label: '等级',
            children: value.levelName ?? (value.levelId ? `ID ${value.levelId}` : '未设置'),
          },
          {
            key: 'group',
            label: '分组',
            children: value.groupName ?? (value.groupId ? `ID ${value.groupId}` : '未设置'),
          },
          { key: 'points', label: '积分', children: value.points },
          { key: 'experience', label: '经验', children: value.experience },
          { key: 'tags', label: '会员标签', children: tagsText, span: 'filled' },
        ]}
      />
      <AdminDetailSection
        compact
        title="注册与登录"
        items={[
          { key: 'created', label: '创建时间', children: value.createTime ?? '未设置' },
          { key: 'login', label: '最近成功登录', children: value.loginDate ?? '未记录' },
          { key: 'ip', label: '登录连接IP', children: value.loginIp ?? '未记录' },
        ]}
      />
    </>
  );
}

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
          { key: 'name', label: '真实姓名', children: value.name ?? '未记录' },
          { key: 'sex', label: '性别', children: memberSexLabels[value.sex ?? 0] ?? '未记录' },
          { key: 'birthday', label: '生日', children: value.birthday ?? '未设置' },
          { key: 'mark', label: '后台备注', children: value.mark ?? '未记录', span: 'filled' },
        ]}
      />
      <AdminDetailSection
        compact
        title="联系信息"
        items={[
          { key: 'email', label: '邮箱', children: value.email ?? '未设置' },
          { key: 'area', label: '地区', children: areaText, span: 'filled' },
        ]}
      />
      <AdminDetailSection
        compact
        title="分组与标签"
        items={[
          {
            key: 'group',
            label: '分组',
            children: value.groupName ?? (value.groupId ? `ID ${value.groupId}` : '未设置'),
          },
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

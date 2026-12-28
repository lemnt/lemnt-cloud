import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Drawer, Spin } from 'antd';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { businessDetailPath } from '@/shared/components/BusinessDetailLink';
import { usePermission } from '@/shared/hooks/usePermission';
import { useSession } from '@/stores/userStore';
import { getMember, type MemberBrief } from '../api/memberApi';
import { memberKeys } from '../types';
import { MemberOverview } from './MemberOverview';

/** 仅打开抽屉后查询完整资料，列表继续使用批量摘要。 */
export function MemberQuickPanel({
  id,
  path,
  onClose,
}: {
  id: string;
  path: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const profile = useQuery({ queryKey: memberKeys.detail(id), queryFn: () => getMember(id) });
  return (
    <Drawer
      open
      title="会员快捷查看"
      size="min(480px, 100vw)"
      onClose={onClose}
      footer={
        <Button
          onClick={() => {
            onClose();
            navigate(path, { state: { businessOrigin: location.pathname } });
          }}
        >
          完整详情
        </Button>
      }
    >
      {profile.isError ? (
        <Alert
          type="error"
          title="会员详情读取失败"
          action={<Button onClick={() => profile.refetch()}>重试</Button>}
        />
      ) : profile.data ? (
        <MemberOverview compact value={profile.data} />
      ) : (
        <Spin />
      )}
    </Drawer>
  );
}

/** 会员编号和昵称共用一个入口，无会员详情权限时只展示文本。 */
export function MemberQuickLink({
  id,
  brief,
  showIdLabel,
}: {
  id: string;
  brief?: MemberBrief;
  showIdLabel?: boolean;
}) {
  const { can } = usePermission();
  const menus = useSession((state) => state.menus);
  const path = businessDetailPath('member', id, menus, can);
  const [openId, setOpenId] = useState<string>();
  const show = path ? () => setOpenId(id) : undefined;
  const link = (
    <AdminDetailLink value={id} onDetail={show} multiline={showIdLabel}>
      {showIdLabel ? `会员编号：${id}` : id}
    </AdminDetailLink>
  );
  return (
    <>
      {brief?.nickname ? (
        <AdminEntityCell
          title={brief.nickname}
          description={link}
          image={brief.avatar}
          compact
          avatar
          multiline
          onDetail={show}
        />
      ) : (
        link
      )}
      {path && openId === id && (
        <MemberQuickPanel id={id} path={path} onClose={() => setOpenId(undefined)} />
      )}
    </>
  );
}

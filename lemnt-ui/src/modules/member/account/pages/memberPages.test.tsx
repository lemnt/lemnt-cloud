import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import MemberUserPage from './MemberUserPage';
import MemberUserEditPage from './MemberUserEditPage';
import { MemberLevelPage, MemberGroupPage, MemberTagPage } from './MemberMetadataPage';
import MemberRecordPage from './MemberRecordPage';
import MemberConfigPage from './MemberConfigPage';
import type { ReactNode } from 'react';
import { memberKeys, type MemberPointConfig, type MemberProfile } from '../types';
const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (v: string) => permissions.has(v) }),
}));
function render(
  child: ReactNode,
  pointConfig?: MemberPointConfig | null,
  pathname = '/',
  profile?: MemberProfile,
) {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  if (pointConfig !== undefined) cache.setQueryData(memberKeys.config, pointConfig);
  if (profile) {
    cache.setQueryData(memberKeys.detail(profile.id), profile);
    cache.setQueryData(['system-area-tree'], []);
  }
  const router = createMemoryRouter([{ path: '*', element: child }], {
    initialEntries: [pathname],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}
describe('会员页面权限和首次加载状态', () => {
  it('所有页面在无权限时明确拒绝，不显示操作表单', () => {
    permissions.clear();
    for (const Page of [
      MemberUserPage,
      MemberLevelPage,
      MemberGroupPage,
      MemberTagPage,
      MemberRecordPage,
      MemberConfigPage,
    ]) {
      const html = render(<Page />);
      expect(html).toContain('没有');
      expect(html).toContain('权限');
      expect(html).not.toContain('新增规则');
    }
  });
  it('仅配置读取权限不会显示保存和签到规则操作', () => {
    permissions.clear();
    permissions.add('member:config:query');
    const html = render(<MemberConfigPage />);
    expect(html).toContain('积分交易配置');
    expect(html).toContain('已接入结算');
    expect(html).not.toContain('新增规则');
  });
  it('仅积分查询权限默认只提供积分记录类型', () => {
    permissions.clear();
    permissions.add('member:point:query');
    const html = render(<MemberRecordPage />);
    expect(html).toContain('积分流水');
    expect(html).not.toContain('调整积分');
    expect(html).not.toContain('经验流水');
  });
  it('仅显示授权的业务记录页签且默认积分流水', () => {
    permissions.clear();
    permissions.add('member:point:query');
    permissions.add('member:signin:query');
    const html = render(<MemberRecordPage />);
    expect(html).toContain('admin-section-tabs');
    expect(html).toContain('积分流水');
    expect(html).toContain('签到记录');
    expect(html).not.toContain('经验流水');
    expect(html).not.toContain('等级记录');
    expect(html).toContain('积分标题');
    expect(html).not.toContain('签到日期');
  });
  it('签到规则新增权限独立于修改权限', () => {
    permissions.clear();
    permissions.add('member:sign-in-config:query');
    permissions.add('member:sign-in-config:update');
    expect(render(<MemberConfigPage />)).not.toContain('新增规则');
    permissions.add('member:sign-in-config:create');
    expect(render(<MemberConfigPage />)).toContain('新增规则');
  });
  it('未配置时提供明确的未保存草稿，积分上限按积分展示', () => {
    permissions.clear();
    permissions.add('member:config:query');
    permissions.add('member:config:update');
    const html = render(<MemberConfigPage />, null);
    expect(html).toContain('尚未设置积分配置');
    expect(html).toContain('每单抵扣积分上限');
    expect(html).not.toContain('抵扣上限（分）');
  });
});

describe('会员资料独立编辑页', () => {
  const profile: MemberProfile = {
    id: '9007199254740993',
    nickname: '测试会员',
    name: '测试姓名',
    mobile: '13912345678',
    email: 'test@example.com',
    avatar: 'https://example.com/avatar.jpg',
    status: 1,
    points: 123,
    experience: 456,
    levelId: '17',
    groupId: null,
    sex: 0,
    birthday: '2000-01-01',
    createTime: null,
  };

  it('深链同时要求会员查询和修改权限，且拒绝无效会员编号', () => {
    const path = '/member/user/edit?id=' + profile.id;
    const renderPage = (url = path) => render(<MemberUserEditPage />, undefined, url, profile);
    permissions.clear();
    expect(renderPage()).toContain('403');
    permissions.add('member:user:query');
    expect(renderPage()).toContain('403');
    permissions.clear();
    permissions.add('member:user:update');
    expect(renderPage()).toContain('403');
    permissions.add('member:user:query');
    expect(renderPage('/member/user/edit?id=bad')).toContain('会员编号不合法');
    expect(renderPage('/member/user/edit')).toContain('会员编号不合法');
  });

  it('独立页按长整型字符串编号读取会员资料，不混入积分、等级操作', () => {
    permissions.clear();
    permissions.add('member:user:query');
    permissions.add('member:user:update');
    const html = render(
      <MemberUserEditPage />,
      undefined,
      '/member/user/edit?id=' + profile.id,
      profile,
    );
    expect(html).toContain('编辑会员资料');
    expect(html).toContain('测试会员');
    expect(html).toContain('13912345678');
    expect(html).toContain('后台管理');
    expect(html).not.toContain('本次变更量（负数扣减）');
    expect(html).not.toContain('目标等级（清空重置经验为0）');
  });
});

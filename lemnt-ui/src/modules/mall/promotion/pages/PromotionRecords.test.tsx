import { App } from 'antd';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import type { MenuRoute } from '@/router/menu';
import { normalizeMenus } from '@/router/menu';
import { BargainRecordPage } from './BargainPage';
import { CombinationRecordPage } from './CombinationPage';
import { BargainHelpRecords } from '../components/BargainHelpRecords';
import type { BargainRecord, CombinationRecord, BargainHelp } from '../types';

const { permissions, session } = vi.hoisted(() => ({
  permissions: new Set<string>(),
  session: { menus: [] as MenuRoute[] },
}));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
vi.mock('@/stores/userStore', () => ({
  useSession: (select: (value: typeof session) => unknown) => select(session),
}));

const id = '9223372036854775807';
const page = { pageNum: 1, pageSize: 20 };
function render(node: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const combo: CombinationRecord = {
    id: '1',
    activityId: '2',
    combinationPrice: '12.99',
    spuId: '3',
    spuName: '拼团商品',
    picUrl: null,
    skuId: '4',
    count: 1,
    userId: '9007199254740993',
    nickname: '真实会员',
    avatar: null,
    headId: '0',
    status: 0,
    refundProgress: 'WAIT_APPROVAL',
    orderId: id,
    userSize: 4,
    userCount: 2,
    virtualGroup: false,
    expireTime: '2026-12-26 12:00:00',
    startTime: '2026-12-26 10:00:00',
    endTime: null,
  };
  const bargain: BargainRecord = {
    id,
    userId: '9007199254740993',
    activityId: '3',
    spuId: '4',
    spuName: '砍价商品',
    picUrl: null,
    skuId: '5',
    bargainFirstPrice: '6.99',
    bargainPrice: '2.99',
    status: 1,
    endTime: null,
    orderId: '9223372036854775806',
  };
  const help: BargainHelp = {
    id: '9007199254740994',
    activityId: '3',
    recordId: id,
    userId: '9007199254740995',
    reducePrice: '0.01',
  };
  queryClient.setQueryData(['combination', 'records', {}, page], { records: [combo], total: 1 });
  queryClient.setQueryData(['bargain', 'records', {}, page], { records: [bargain], total: 1 });
  queryClient.setQueryData(['bargain', 'helps', id, page], { records: [help], total: 61 });
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <App>{node}</App>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it('拼团记录展示真实会员筛选和成团进度；订单关联遵守权限及菜单', () => {
  permissions.clear();
  session.menus = normalizeMenus([{ path: '/my/orders', component: 'trade/order/index' }]);
  expect(render(<CombinationRecordPage />)).toContain('没有拼团记录列表权限');
  permissions.add('mall:promotion:list');
  let html = render(<CombinationRecordPage />);
  for (const text of ['会员编号', '2/4 人', '真实会员', id, '拼团商品', '待商家审核'])
    expect(html).toContain(text);
  expect(html).not.toContain('href="/trade/order/detail?');
  permissions.add('trade:fulfillment:list');
  permissions.add('trade:fulfillment:query');
  html = render(<CombinationRecordPage />);
  expect(html).toContain('href="/trade/order/detail?orderId=' + id + '"');
});

it('砍价记录以主编号查看助力，助力总数来自真实分页而非第一页长度', () => {
  permissions.clear();
  permissions.add('mall:promotion:list');
  expect(render(<BargainRecordPage />)).not.toContain('查看详情：' + id);
  expect(render(<BargainHelpRecords recordId={id} />)).toContain('没有助力记录查询权限');
  permissions.add('mall:promotion:query');
  expect(render(<BargainRecordPage />)).toContain('查看详情：' + id);
  const html = render(<BargainHelpRecords recordId={id} />);
  expect(html).toContain('共 61 条');
  expect(html).toContain('9007199254740994');
  expect(html).toContain('0.01');
});

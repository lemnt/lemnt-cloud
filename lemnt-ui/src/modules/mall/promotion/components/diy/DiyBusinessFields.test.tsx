import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { DiyBusinessFields, diyBusinessOptions, getBusinessPage } from './DiyBusinessFields';

import { getCouponTemplatePage } from '@/modules/mall/checkout/api/checkoutApi';
vi.mock('@/modules/mall/checkout/api/checkoutApi', () => ({ getCouponTemplatePage: vi.fn() }));

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

it('业务选择器保留真实大编号，搜索未命中的旧选中项不冒充名称', () => {
  expect(
    diyBusinessOptions(
      [{ id: '9007199254740993', name: '真实商品' }],
      ['9007199254740993', '9007199254740994'],
    ),
  ).toEqual([
    { value: '9007199254740993', label: '真实商品（9007199254740993）' },
    { value: '9007199254740994', label: '编号 9007199254740994' },
  ]);
});

it('无商品列表权限时原编号仍显示且不会读取缓存的商品名称', () => {
  permissions.clear();
  const cache = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  cache.setQueryData(['diy', 'business-options', 'ProductList', '', 1], {
    records: [{ id: '9007199254740993', name: '真实商品名称' }],
    total: 1,
  });
  const render = () =>
    renderToStaticMarkup(
      <QueryClientProvider client={cache}>
        <DiyBusinessFields type="ProductList" value={['9007199254740993']} onChange={() => {}} />
      </QueryClientProvider>,
    );
  const denied = render();
  expect(denied).toContain('没有商品列表权限');
  expect(denied).toContain('9007199254740993');
  expect(denied).not.toContain('真实商品名称');
  permissions.add('product:spu:list');
  expect(render()).toContain('真实商品名称');
});

it('装修选券按服务端页、关键词和领取方式查询，不因模板超过一千条而截断', async () => {
  vi.mocked(getCouponTemplatePage).mockResolvedValueOnce({ records: [], total: 1205 });
  expect(await getBusinessPage('CouponList', '年终', 51)).toEqual({ records: [], total: 1205 });
  expect(getCouponTemplatePage).toHaveBeenCalledWith({
    pageNum: 51,
    pageSize: 20,
    keyword: '年终',
    enabled: true,
    takeType: 'USER',
  });
});

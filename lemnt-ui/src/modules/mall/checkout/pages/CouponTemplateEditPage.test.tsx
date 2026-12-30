import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import CouponTemplateEditPage from './CouponTemplateEditPage';
import CouponTemplatePage from './CouponTemplatePage';
import { checkoutKeys } from '../hooks/checkoutKeys';
import { catalogKeys } from '../../catalog/hooks/catalogKeys';
import type { CouponTemplate } from '../types';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const template: CouponTemplate = {
  id: '9007199254740993',
  code: 'TEST',
  name: '测试优惠券',
  kind: 'FIXED',
  threshold: '100.00',
  fixedAmount: '10.00',
  discountPercent: null,
  discountLimit: null,
  totalCount: 100,
  issuedCount: 1,
  validFrom: null,
  validUntil: null,
  enabled: true,
  takeType: 'ADMIN',
  takeLimitCount: 1,
  productScope: 'ALL',
  productScopeValues: [],
  validityType: 'TERM',
  fixedStartTerm: 0,
  fixedEndTerm: 7,
};

function render(search = '', value: CouponTemplate = template, list = false) {
  const cache = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  const id = new URLSearchParams(search).get('id') ?? undefined;
  const params = list
    ? { pageNum: 1, pageSize: 20, keyword: undefined, kind: undefined, enabled: undefined }
    : { templateId: id, pageNum: 1, pageSize: 1 };
  cache.setQueryData(checkoutKeys.templatePage(params), { records: [value], total: 1 });
  cache.setQueryData(catalogKeys.categories(), [{ id: '9007199254740995', name: '已知分类' }]);
  const router = createMemoryRouter(
    [{ path: '/edit', element: list ? <CouponTemplatePage /> : <CouponTemplateEditPage /> }],
    {
      initialEntries: ['/edit' + search],
    },
  );
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

beforeEach(() => permissions.clear());

it('直接打开新建优惠券需要列表与新增权限，只读参数不能用于新建', () => {
  expect(render()).toContain('403');
  permissions.add('mall:coupon-template:list');
  expect(render()).toContain('403');
  permissions.add('mall:coupon-template:add');
  expect(render()).toContain('新建优惠券模板');
  expect(render('?view=1')).toContain('403');
  expect(render('?id=')).toContain('404');
});

it('只有列表权限时可以查看已有模板且保留返回入口，无修改提交操作', () => {
  permissions.add('mall:coupon-template:list');
  const detail = render('?id=' + template.id);
  expect(detail).toContain('查看优惠券模板');
  expect(detail).toContain('返回列表');
  expect(detail).not.toContain('重置');
  expect(detail).not.toContain('<input');
  expect(detail).not.toContain('<form');
  for (const text of [template.id, template.name, '100.00', '10.00', '领取后生效天数'])
    expect(detail).toContain(text);
  permissions.add('mall:coupon-template:edit');
  expect(render('?id=' + template.id)).toContain('修改优惠券模板');
  expect(render('?id=' + template.id + '&view=1')).toContain('查看优惠券模板');
});

it('只读折扣目标分类使用授权名称，无法名称解析时保留原编号', () => {
  permissions.add('mall:coupon-template:list');
  const scoped = {
    ...template,
    kind: 'PERCENT' as const,
    discountPercent: 80,
    discountLimit: '12.34',
    productScope: 'CATEGORY_IDS' as const,
    productScopeValues: ['9007199254740995', '9007199254740996'],
  };
  const detail = render('?id=' + template.id, scoped);
  expect(detail).toContain('9007199254740995');
  expect(detail).toContain('9007199254740996');
  expect(detail).toContain('12.34');
  expect(detail).not.toContain('已知分类');
  permissions.add('product:category:list');
  expect(render('?id=' + template.id, scoped)).toContain('已知分类（9007199254740995）');
});

it('只拥有列表权限可从优惠券模板名称进入已有只读详情，不出现编辑按钮', () => {
  permissions.add('mall:coupon-template:list');
  const html = render('', template, true);
  expect(html).toContain('aria-label="查看详情：测试优惠券"');
  expect(html).not.toContain('>详情<');
  expect(html).not.toContain('>编辑<');
});

it('三步沿用新版顺序；缺目录权限保留历史编号并不加载目录', () => {
  permissions.add('mall:coupon-template:list');
  permissions.add('mall:coupon-template:add');
  permissions.add('mall:coupon-template:edit');
  const create = render();
  expect(create).toContain('基本信息与优惠');
  expect(create).toContain('发放与适用范围');
  expect(create).toContain('有效期');
  expect(create).toContain('下一步');
  const scoped = {
    ...template,
    productScope: 'SPU_IDS' as const,
    productScopeValues: ['9007199254740995'],
  };
  const edit = render('?id=' + template.id, scoped);
  expect(edit).toContain('没有该范围的目录查询权限');
  expect(edit).toContain('9007199254740995');
  permissions.add('product:spu:list');
  expect(render('?id=' + template.id, scoped)).not.toContain('没有该范围的目录查询权限');
});

it('后台只展示实际发放方式，注册历史券不受自助领取快捷操作影响', () => {
  permissions.add('mall:coupon-template:list');
  permissions.add('mall:coupon-template:edit');
  permissions.add('mall:coupon:issue');
  const html = render('', { ...template, takeType: 'REGISTER' }, true);
  expect(html).toContain('注册赠送');
  expect(html).not.toContain('开放自助领取');
  expect(html).not.toContain('关闭自助领取');
});

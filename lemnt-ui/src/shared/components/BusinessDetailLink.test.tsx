import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeMenus } from '@/router/menu';
import type { MenuRoute } from '@/router/menu';
import {
  BusinessDetailLink,
  businessDetailPath,
  paymentAfterSaleTarget,
  paymentOrderTarget,
  validBusinessKey,
} from './BusinessDetailLink';

const session = vi.hoisted(() => ({ menus: [] as MenuRoute[], permissions: new Set<string>() }));
vi.mock('@/stores/userStore', () => ({
  useSession: (select: (value: { menus: MenuRoute[] }) => unknown) => select(session),
}));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (permission: string) => session.permissions.has(permission) }),
}));

const id = '9223372036854775807';
const menus = normalizeMenus([
  { path: '/custom/people', component: 'member/user/index' },
  { path: '/custom/orders', component: 'trade/order/index' },
  { path: '/custom/payments', component: 'trade/payment/index' },
  { path: '/custom/coupons', component: 'mall/coupon/index' },
]);

afterEach(() => {
  session.menus = [];
  session.permissions.clear();
});

describe('业务关联入口', () => {
  it('按实际授权菜单及查询权限生成精确独立页地址，不损失长 ID', () => {
    const perms = new Set([
      'member:user:query',
      'trade:fulfillment:list',
      'mall:coupon-template:list',
    ]);
    const can = (permission: string) => perms.has(permission);
    expect(businessDetailPath('member', id, menus, can)).toBe('/member/user/detail?id=' + id);
    expect(businessDetailPath('member', id, [], can)).toBeUndefined();
    expect(businessDetailPath('order', 'TR123', menus, can)).toBeUndefined();
    perms.add('trade:fulfillment:query');
    expect(businessDetailPath('order', 'TR123', menus, can)).toBe(
      '/trade/order/detail?orderNo=TR123',
    );
    expect(businessDetailPath('couponTemplate', id, menus, can)).toBe(
      '/mall/coupon/edit?id=' + id + '&view=1',
    );
    expect(
      businessDetailPath(
        'member',
        id,
        [
          {
            path: '/external',
            component: 'member/user/index',
            meta: { link: 'https://example.com' },
          },
        ],
        can,
      ),
    ).toBeUndefined();
  });
  it('订单主键关联只使用独立 orderId 深链并受真实菜单及双权限约束', () => {
    const perms = new Set(['trade:fulfillment:list', 'trade:fulfillment:query']);
    const can = (permission: string) => perms.has(permission);
    expect(businessDetailPath('orderId', id, menus, can)).toBe('/trade/order/detail?orderId=' + id);
    expect(businessDetailPath('orderId', 'TR123', menus, can)).toBeUndefined();
    expect(businessDetailPath('orderId', '0', menus, can)).toBeUndefined();
    expect(businessDetailPath('orderId', id, [], can)).toBeUndefined();
    perms.delete('trade:fulfillment:query');
    expect(businessDetailPath('orderId', id, menus, can)).toBeUndefined();
  });
  it('无查询权限、缺少授权菜单或非法编号时呈现原始文字', () => {
    const show = () => {
      const router = createMemoryRouter(
        [{ path: '*', element: <BusinessDetailLink target="member" value={id} /> }],
        { initialEntries: ['/custom/orders?pageNum=3'] },
      );
      return renderToStaticMarkup(<RouterProvider router={router} />);
    };
    session.menus = menus;
    session.permissions.add('member:user:query');
    expect(show()).toContain('href="/member/user/detail?id=' + id + '"');
    session.permissions.clear();
    expect(show()).not.toContain('href=');
    expect(show()).toContain(id);
    session.permissions.add('member:user:query');
    session.menus = [];
    expect(show()).not.toContain('href=');
    for (const value of [
      '0',
      '9223372036854775808',
      '01',
      '1e5',
      ' 1 ',
      Number.MAX_SAFE_INTEGER + 1,
    ])
      expect(validBusinessKey('member', value)).toBe(false);
  });
  it('拒绝会被 HTTP 路径标准化成上级目录的特殊编号', () => {
    for (const value of ['.', '..', 'a/b', 'a\\b', 'A?x']) {
      expect(validBusinessKey('payment', value)).toBe(false);
      expect(validBusinessKey('order', value)).toBe(false);
    }
    expect(validBusinessKey('payment', '外部交易-A.1')).toBe(true);
  });
  it('支付关联依据已知业务编号格式，不把充值或外部交易错连商城订单/售后', () => {
    expect(paymentOrderTarget('TR' + 'A'.repeat(24))).toBe('order');
    expect(paymentOrderTarget('RC' + 'B'.repeat(32))).toBe('recharge');
    expect(paymentAfterSaleTarget('RC' + 'B'.repeat(32))).toBe('recharge');
    expect(paymentAfterSaleTarget('RF' + 'a'.repeat(32))).toBe('afterSale');
    for (const reference of ['CUSTOM123', 'TRlegacy', 'RC123', '', 'RFxxx']) {
      expect(paymentOrderTarget(reference)).toBeUndefined();
      expect(paymentAfterSaleTarget(reference)).toBeUndefined();
    }
  });
});

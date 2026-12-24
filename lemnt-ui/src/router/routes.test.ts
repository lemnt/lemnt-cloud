import { describe, expect, it } from 'vitest';
import { pages, standalonePages } from './routes';

describe('复杂表单固定编辑路由', () => {
  it('注册全部 P0、P1 和 P2 独立编辑入口', () => {
    const expected = [
      '/mall/spu/edit',
      '/mall/promotion/diy/edit',
      '/mall/coupon/edit',
      '/trade/delivery-templates/edit',
      '/mall/promotion/reward-activity/edit',
      '/mall/promotion/discount-activity/edit',
      '/mall/promotion/seckill-activity/edit',
      '/mall/promotion/article/edit',
      '/trade/pick-up-store/edit',
      '/member/user/edit',
      '/system/role/edit',
      '/system/user/edit',
      '/mall/promotion/combination-activity/edit',
      '/mall/promotion/point-activity/edit',
      '/mall/promotion/bargain-activity/edit',
      '/trade/pay-channel/edit',
      '/system/menu/edit',
      '/mall/spu/detail',
      '/trade/order/detail',
    ];
    for (const path of expected) {
      expect(standalonePages[path], path).toBeDefined();
      expect(pages[standalonePages[path]], path).toBeDefined();
    }
  });
});

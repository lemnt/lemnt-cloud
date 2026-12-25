import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { checkoutKeys } from '@/modules/mall/checkout/hooks/checkoutKeys';
import {
  parseCouponGiftRows,
  RewardCouponFields,
  serializeCouponGiftRows,
} from './RewardCouponFields';
import { rewardPayload } from '../api/promotionApi';

const { allowed } = vi.hoisted(() => ({ allowed: { value: false } }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: () => allowed.value }),
}));
const id = '9007199254740993';
it('赠券选择保存精确模板 ID、不完整数量和唯一性', () => {
  const rows = parseCouponGiftRows(id + ':2,7:1');
  expect(rows).toEqual([
    { id, count: 2 },
    { id: '7', count: 1 },
  ]);
  expect(serializeCouponGiftRows(rows)).toBe(id + ':2,7:1');
  expect(parseCouponGiftRows('7:')).toEqual([{ id: '7', count: null }]);
  expect(() => parseCouponGiftRows('7:2,7:3')).toThrow('不可重复');
  expect(() => parseCouponGiftRows('7:01:2')).toThrow('格式');
  const activity = {
    name: '活动',
    startTime: '2026-12-01 00:00:00',
    endTime: '2026-12-31 00:00:00',
    conditionType: 'PRICE' as const,
    productScope: 'ALL' as const,
    rules: [{ limit: '100', discountPrice: '10', couponCounts: id + ':2' }],
  };
  expect(rewardPayload(activity).rules[0].giveCouponTemplateCounts).toEqual({ [id]: 2 });
  expect(() =>
    rewardPayload({ ...activity, rules: [{ ...activity.rules[0], couponCounts: '7:1,7:2' }] }),
  ).toThrow('不可重复');
  expect(() =>
    rewardPayload({ ...activity, rules: [{ ...activity.rules[0], couponCounts: '7:' }] }),
  ).toThrow('数量');
});
it('没有列表权限时只显示已授权活动的编号，不能泄露优惠券名称缓存', () => {
  allowed.value = false;
  const client = new QueryClient();
  client.setQueryData(checkoutKeys.templates(), [
    { id, name: '保密模板名', enabled: true, totalCount: -1 },
  ]);
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <RewardCouponFields value={id + ':2'} />
    </QueryClientProvider>,
  );
  expect(html).toContain('缺少优惠券模板列表权限');
  expect(html).toContain(id);
  expect(html).not.toContain('保密模板名');
});

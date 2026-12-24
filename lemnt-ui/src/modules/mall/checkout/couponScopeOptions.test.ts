import { beforeEach, expect, it, vi } from 'vitest';
import { loadCouponScopeOptions } from './couponScopeOptions';

const { categories, spus } = vi.hoisted(() => ({ categories: vi.fn(), spus: vi.fn() }));
vi.mock('../catalog/api/catalogApi', () => ({
  getCategoryList: categories,
  getSpuList: spus,
}));

beforeEach(() => {
  categories.mockReset().mockResolvedValue([{ id: '9007199254740993', name: '分类' }]);
  spus.mockReset().mockResolvedValue({ data: [{ id: '9007199254740994', name: '商品' }] });
});

it('相同搜索词及空选择切换范围，分别查询商品和分类目录，不复用对方选项', async () => {
  const access = { spu: true, category: true };
  const base = { selected: '', keyWords: '测试' };
  expect(await loadCouponScopeOptions({ ...base, scope: 'SPU_IDS' }, access)).toEqual([
    { label: '商品', value: '9007199254740994' },
  ]);
  expect(await loadCouponScopeOptions({ ...base, scope: 'CATEGORY_IDS' }, access)).toEqual([
    { label: '分类', value: '9007199254740993' },
  ]);
  expect(spus).toHaveBeenCalledExactlyOnceWith({ name: '测试', pageNum: 1, pageSize: 100 });
  expect(categories).toHaveBeenCalledTimes(1);
});

it('无对应目录权限时不发送请求，保留所选长整型编号；全部范围不加载目录', async () => {
  const access = { spu: false, category: false };
  const selected = '9007199254740994';
  expect(await loadCouponScopeOptions({ scope: 'SPU_IDS', selected }, access)).toEqual([
    { label: `已选编号 ${selected}`, value: selected },
  ]);
  expect(await loadCouponScopeOptions({ scope: 'CATEGORY_IDS', selected }, access)).toEqual([
    { label: `已选编号 ${selected}`, value: selected },
  ]);
  expect(await loadCouponScopeOptions({ scope: 'ALL', selected }, access)).toEqual([]);
  expect(spus).not.toHaveBeenCalled();
  expect(categories).not.toHaveBeenCalled();
});

it('授权目录首屏没有旧关联时仍保留原编号供编辑者确认', async () => {
  const selected = '9007199254740995';
  expect(
    await loadCouponScopeOptions({ scope: 'SPU_IDS', selected }, { spu: true, category: false }),
  ).toEqual([
    { label: '商品', value: '9007199254740994' },
    { label: `已选编号 ${selected}`, value: selected },
  ]);
});

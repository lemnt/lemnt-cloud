import { beforeEach, expect, it } from 'vitest';
import {
  clearListContexts,
  createListContextScope,
  lastValidPage,
  readListContext,
  rememberListLocation,
  rememberedListUrl,
  withListSearch,
  writeListContext,
} from './listContextMemory';

beforeEach(clearListContexts);

it('细分用户、页面及子列表作用域，保存真实长编号、页码与空值', () => {
  const first = createListContextScope(1, '/mall/spu');
  const filters = { keyword: '测试', memberId: '9007199254740993123' };
  writeListContext(first, 'filters', filters);
  writeListContext(first, 'page', { pageNum: 3, pageSize: 50 });
  writeListContext(first, 'selected-filter', undefined);
  expect(readListContext(first, 'filters')?.value).toEqual(filters);
  expect(readListContext(first, 'page')?.value).toEqual({ pageNum: 3, pageSize: 50 });
  expect(readListContext(first, 'selected-filter')).toEqual({ value: undefined });
  expect(readListContext(createListContextScope(2, '/mall/spu'), 'filters')).toBeUndefined();
  expect(readListContext(createListContextScope(1, '/trade/order'), 'filters')).toBeUndefined();
  expect(
    readListContext(createListContextScope(1, '/mall/spu', 'other'), 'filters'),
  ).toBeUndefined();
  expect(createListContextScope(undefined, '/mall/spu')).toBeUndefined();
  expect(createListContextScope(1, '//another.example')).toBeUndefined();
});

it('退出登录后即便同一账号登录，旧会话异步回调也不能污染新会话', () => {
  const old = createListContextScope(1, '/mall/spu');
  writeListContext(old, 'filters', { keyword: '敏感查询' });
  clearListContexts();
  const fresh = createListContextScope(1, '/mall/spu');
  writeListContext(old, 'filters', { keyword: '旧请求' });
  expect(readListContext(old, 'filters')).toBeUndefined();
  expect(readListContext(fresh, 'filters')).toBeUndefined();
  writeListContext(fresh, 'filters', {});
  expect(readListContext(fresh, 'filters')?.value).toEqual({});
});

it('列表返回只恢复实际访问过的站内路径及现有查询串', () => {
  rememberListLocation(1, '/custom/products', '?status=OFF_SHELF', '#data');
  expect(rememberedListUrl(1, '/custom/products')).toBe('/custom/products?status=OFF_SHELF#data');
  expect(rememberedListUrl(2, '/custom/products')).toBe('/custom/products');
  expect(rememberedListUrl(1, '/unknown')).toBe('/unknown');
  rememberListLocation(1, '/custom/products', 'https://other.example');
  expect(rememberedListUrl(1, '/custom/products')).toBe('/custom/products?status=OFF_SHELF#data');
  expect(withListSearch('/diy?templateId=2#x', { templateId: '3' })).toBe('/diy?templateId=3#x');
});

it('只有实际成功总数处理删除末页，未知和错误读数不跳页', () => {
  expect(lastValidPage(41, 20)).toBe(3);
  expect(lastValidPage(40, 20)).toBe(2);
  expect(lastValidPage(0, 20)).toBe(1);
  expect(lastValidPage(undefined, 20)).toBeUndefined();
  expect(lastValidPage(-1, 20)).toBeUndefined();
  expect(lastValidPage(10, 0)).toBeUndefined();
});

it('缓存上限为会话内有限路由和有限字段，最久不使用条目可淘汰', () => {
  const first = createListContextScope(1, '/list/0');
  writeListContext(first, 'page', 1);
  for (let index = 1; index <= 121; index++) {
    writeListContext(createListContextScope(1, '/list/' + index), 'page', index);
  }
  expect(readListContext(first, 'page')).toBeUndefined();
  expect(readListContext(createListContextScope(1, '/list/121'), 'page')?.value).toBe(121);
});

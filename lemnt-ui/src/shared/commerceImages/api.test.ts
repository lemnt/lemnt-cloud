import { beforeEach, expect, it, vi } from 'vitest';
const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/api/request', () => ({ request }));
import { listImages, selectImage, archiveImage, shareImage, canUseSharedImages } from './api';
const one = {
  id: '9223372036854775807',
  name: '图.png',
  url: 'https://cdn.example.invalid/fixture/commerce-images/3/f.png',
  size: 123,
  type: 'image/png',
  createdAt: '2026-12-31T07:00:00',
  mine: true,
};
beforeEach(() => request.mockReset());
it('只给商品或运营编辑权限提供图库入口，不取代原上传或读取旧图', () => {
  for (const p of [
    'mall:promotion:update',
    'mall:promotion:create',
    'product:spu:add',
    'product:spu:edit',
  ])
    expect(canUseSharedImages((k) => k === p)).toBe(true);
  expect(canUseSharedImages((k) => k === 'mall:promotion:list')).toBe(false);
});
it('分页、归档域和字面量检索交给服务端；没有本地截取', async () => {
  request.mockResolvedValue({ rows: [one], total: 45 });
  expect(await listImages(3, '图%_', true)).toEqual({ rows: [one], total: 45 });
  expect(request.mock.calls[0][0]).toMatchObject({
    method: 'GET',
    params: { pageNum: 3, pageSize: 12, archived: true, keyword: '图%_' },
  });
});
it('选择前用准确19位 ID 向服务重新确认，不使用列表缓存', async () => {
  request.mockResolvedValue({ data: one });
  expect(await selectImage(one.id)).toEqual(one);
  expect(request.mock.calls[0][0].url).toBe('/system/files/commerce-images/' + one.id);
  request.mockResolvedValue({ data: { ...one, id: '34' } });
  await expect(selectImage(one.id)).rejects.toThrow('不匹配');
});
it('拒绝非精确 ID、非 HTTPS/带凭据 URL、伪造类型和错误页合计', async () => {
  await expect(selectImage('9223372036854775808')).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  for (const url of [
    'javascript:alert(1)',
    'http://a/a',
    'https://user:x@a/a',
    'https://a/a?sig=1',
  ]) {
    request.mockResolvedValue({ data: { ...one, url } });
    await expect(selectImage(one.id)).rejects.toThrow();
  }
  request.mockResolvedValue({ rows: [{ ...one, type: 'text/html' }], total: 1 });
  await expect(listImages(1, '', false)).rejects.toThrow();
  request.mockResolvedValue({ rows: [one], total: -1 });
  await expect(listImages(1, '', false)).rejects.toThrow();
});
it('上传只发送二进制 file，无任意 owner、URL、桶、对象键或共享状态', async () => {
  request.mockResolvedValue({ data: one });
  const f = new File(['file'], '图.png', { type: 'image/png' });
  await shareImage(f);
  const cfg = request.mock.calls[0][0];
  expect(cfg.method).toBe('POST');
  expect(cfg.url).toBe('/system/files/commerce-images');
  expect(Array.from(cfg.data.keys())).toEqual(['file']);
});
it('不把归档或恢复当成物理删除；后端拒绝不显示成功', async () => {
  request.mockResolvedValue({ data: true });
  await archiveImage(one.id, false);
  await archiveImage(one.id, true);
  expect(request.mock.calls.map((c) => [c[0].method, c[0].url])).toEqual([
    ['PUT', '/system/files/commerce-images/' + one.id + '/archive'],
    ['PUT', '/system/files/commerce-images/' + one.id + '/restore'],
  ]);
  request.mockResolvedValue({ data: false });
  await expect(archiveImage(one.id, false)).rejects.toThrow();
});

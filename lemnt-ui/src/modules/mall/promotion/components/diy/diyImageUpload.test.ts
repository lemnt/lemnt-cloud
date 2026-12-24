import { beforeEach, expect, it, vi } from 'vitest';
import { uploadDiyImage } from './diyImageUpload';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/api/request', () => ({ request }));
beforeEach(() => request.mockReset());

it('发送现有文件上传 FormData 并接受真实 HTTPS URL', async () => {
  const file = new File(['a'], 'a.png', { type: 'image/png' });
  request.mockResolvedValue({ data: { url: 'https://example.test/a.png' } });
  expect(await uploadDiyImage(file)).toBe('https://example.test/a.png');
  const config = request.mock.calls[0][0];
  expect(config.url).toBe('/system/files/upload');
  expect(config.method).toBe('POST');
  expect(config.data.get('file')).toBe(file);
});

it('文件类型/大小错误不调用上传接口，非 HTTPS 结果不填入配置', async () => {
  await expect(uploadDiyImage(new File(['x'], 'x.svg', { type: 'image/svg+xml' }))).rejects.toThrow(
    'PNG',
  );
  await expect(uploadDiyImage(new File([], 'empty.png', { type: 'image/png' }))).rejects.toThrow(
    '5 MB',
  );
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValue({ data: { url: '/relative.png' } });
  await expect(uploadDiyImage(new File(['a'], 'a.jpg', { type: 'image/jpeg' }))).rejects.toThrow(
    'HTTPS',
  );
});

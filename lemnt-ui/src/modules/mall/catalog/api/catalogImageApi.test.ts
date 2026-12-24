import { beforeEach, expect, it, vi } from 'vitest';
import { request } from '@/api/request';
import { isCatalogImageUrl, uploadCatalogImage } from './catalogImageApi';

vi.mock('@/api/request', () => ({ request: vi.fn() }));
beforeEach(() => vi.clearAllMocks());
it('uploads real file in multipart and retains returned URL', async () => {
  vi.mocked(request).mockResolvedValue({
    code: 200,
    data: { url: 'https://cdn.example.com/p.png' },
  });
  const file = new File(['x'], 'p.png', { type: 'image/png' });
  expect(await uploadCatalogImage(file)).toBe('https://cdn.example.com/p.png');
  expect(request).toHaveBeenCalledWith({
    url: '/system/files/upload',
    method: 'POST',
    data: expect.any(FormData),
  });
  const body = vi.mocked(request).mock.calls[0][0].data as FormData;
  expect(body.get('file')).toBe(file);
});
it('rejects invalid media and unsafe returned URL', async () => {
  await expect(
    uploadCatalogImage(new File(['x'], 'p.svg', { type: 'image/svg+xml' })),
  ).rejects.toThrow('请选择');
  expect(request).not.toHaveBeenCalled();
  vi.mocked(request).mockResolvedValue({ code: 200, data: { url: 'javascript:alert(1)' } });
  await expect(uploadCatalogImage(new File(['x'], 'p.png', { type: 'image/png' }))).rejects.toThrow(
    '有效',
  );
  expect(isCatalogImageUrl('https://user:secret@cdn.example.com/a')).toBe(false);
});

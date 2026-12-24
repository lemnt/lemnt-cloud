import { request } from '@/api/request';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Existing system attachment endpoint; return only a usable HTTP(S) image URL. */
export async function uploadCatalogImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_FILE_BYTES)
    throw new Error('请选择不超过 5 MB 的 JPG、PNG 或 WebP 图片');
  const data = new FormData();
  data.append('file', file);
  const response = await request<unknown>({ url: '/system/files/upload', method: 'POST', data });
  if (!response.data || typeof response.data !== 'object' || !('url' in response.data))
    throw new Error('上传未返回图片地址');
  const url = response.data.url;
  if (typeof url !== 'string' || url.length > 500 || !isCatalogImageUrl(url))
    throw new Error('上传未返回有效的 HTTP(S) 图片地址');
  return url;
}

export function isCatalogImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password
    );
  } catch {
    return false;
  }
}

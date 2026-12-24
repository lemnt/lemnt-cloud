import { request } from '@/api/request';
import { safeDiyImageUrl } from './diyDocument';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

/** 沿用系统文件上传接口；装修发布只接受小程序可以使用的 HTTPS 图片地址。 */
export async function uploadDiyImage(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg'].includes(file.type)) throw new Error('仅支持 PNG 或 JPEG 图片');
  if (file.size <= 0 || file.size > MAX_IMAGE_SIZE) throw new Error('图片须大于0且不超过5 MB');
  const data = new FormData();
  data.append('file', file);
  const response = await request<{ url: string }>({
    url: '/system/files/upload',
    method: 'POST',
    data,
  });
  const url = response.data?.url;
  if (!safeDiyImageUrl(url))
    throw new Error(
      '上传接口未返回有效 HTTPS 地址，请检查文件服务配置或手动填写可访问的 HTTPS 图片地址',
    );
  return url;
}

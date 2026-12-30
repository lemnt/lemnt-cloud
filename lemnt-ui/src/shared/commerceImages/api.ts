import { request } from '@/api/request';

const BASE = '/system/files/commerce-images';
const perms = [
  'product:spu:add',
  'product:spu:edit',
  'mall:promotion:create',
  'mall:promotion:update',
];
export const canUseSharedImages = (can: (key: string) => boolean) => perms.some(can);
export interface SharedImage {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
  createdAt: string;
  mine: boolean;
}
const idOk = (id: string) => /^[1-9][0-9]{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
function decode(v: unknown): SharedImage {
  if (!v || typeof v !== 'object') throw Error('素材数据无效');
  const i = v as Partial<SharedImage>;
  if (
    typeof i.id !== 'string' ||
    !idOk(i.id) ||
    typeof i.name !== 'string' ||
    typeof i.url !== 'string' ||
    i.url.length > 500 ||
    typeof i.type !== 'string' ||
    !['image/jpeg', 'image/png'].includes(i.type) ||
    typeof i.size !== 'number' ||
    !Number.isInteger(i.size) ||
    i.size < 1 ||
    i.size > 5242880 ||
    typeof i.createdAt !== 'string' ||
    typeof i.mine !== 'boolean'
  )
    throw Error('素材数据无效');
  let u: URL;
  try {
    u = new URL(i.url);
  } catch {
    throw Error('素材图片地址无效');
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash)
    throw Error('素材图片地址无效');
  return i as SharedImage;
}
export async function listImages(
  pageNum: number,
  keyword: string,
  archived: boolean,
  signal?: AbortSignal,
) {
  const r = await request<unknown[]>({
    url: BASE,
    method: 'GET',
    params: { pageNum, pageSize: 12, keyword, archived },
    signal,
  });
  if (
    !Array.isArray(r.rows) ||
    typeof r.total !== 'number' ||
    !Number.isSafeInteger(r.total) ||
    r.total < 0
  )
    throw Error('素材分页数据无效');
  return { rows: r.rows.map(decode), total: r.total };
}
export async function selectImage(id: string) {
  if (!idOk(id)) throw Error('素材编号无效');
  const i = decode((await request<unknown>({ url: BASE + '/' + id, method: 'GET' })).data);
  if (i.id !== id) throw Error('素材编号不匹配');
  return i;
}
export async function shareImage(file: File) {
  if (!['image/jpeg', 'image/png'].includes(file.type) || file.size === 0 || file.size > 5242880)
    throw Error('请选择不超过 5 MiB 的 JPG 或 PNG');
  const data = new FormData();
  data.append('file', file);
  return decode((await request<unknown>({ url: BASE, method: 'POST', data })).data);
}
export async function archiveImage(id: string, restore: boolean) {
  if (!idOk(id)) throw Error('素材编号无效');
  if (
    (
      await request<boolean>({
        url: BASE + '/' + id + (restore ? '/restore' : '/archive'),
        method: 'PUT',
      })
    ).data !== true
  )
    throw Error('素材状态未确认');
}

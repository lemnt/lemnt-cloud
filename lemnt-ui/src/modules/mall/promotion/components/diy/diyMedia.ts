import { diyComponentLabel, isDiyRecord, safeDiyImageUrl, type DiyDocument } from './diyDocument';

export interface DraftImage {
  url: string;
  source: string;
}
/** 只读取当前授权草稿约定的图片字段；不遍历未知配置、凭据或任意链接。 */
export function draftImages(doc: DiyDocument): DraftImage[] {
  const seen = new Set<string>();
  const result: DraftImage[] = [];
  for (const [i, row] of doc.components.entries()) {
    if (!isDiyRecord(row.property)) continue;
    const data = row.property;
    const add = (url: unknown, suffix = '') => {
      if (safeDiyImageUrl(url) && !seen.has(url)) {
        seen.add(url);
        result.push({ url, source: `${i + 1}. ${diyComponentLabel(row.id)}${suffix}` });
      }
    };
    if (row.id === 'ImageBar') add(data.imgUrl);
    if (row.id === 'Carousel' && Array.isArray(data.items))
      data.items.forEach((item, j) => {
        if (isDiyRecord(item) && item.type !== 'video') add(item.imgUrl, ' / ' + (j + 1));
      });
    if (row.id === 'MenuGrid' && Array.isArray(data.list))
      data.list.forEach((item, j) => {
        if (isDiyRecord(item)) add(item.iconUrl, ' / ' + (j + 1));
      });
  }
  return result;
}

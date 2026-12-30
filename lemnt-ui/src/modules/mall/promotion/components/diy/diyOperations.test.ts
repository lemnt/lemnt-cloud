import appManifest from '../../../../../../../lemnt-miniapp/app.json?raw';
import { expect, it } from 'vitest';
import { catalogLink, LINK_CATALOG } from './diyLinkCatalog';
import { parseDiyProperty, safeDiyLink } from './diyDocument';
import { draftImages } from './diyMedia';

it('链接目录覆盖已登记且可发布的真实路径，详情保留长编号与活动类型', () => {
  const pages = JSON.parse(appManifest).pages as string[];
  for (const row of LINK_CATALOG) {
    const url = catalogLink(row, '9223372036854775807');
    expect(url).toBeTruthy();
    expect(safeDiyLink(url)).toBe(true);
    expect(pages).toContain(url!.slice(1).split('?')[0]);
    if (row.param) {
      expect(url).toContain(row.param + '=9223372036854775807');
      expect(catalogLink(row, '9223372036854775808')).toBeUndefined();
      expect(catalogLink(row, '')).toBeUndefined();
    }
  }
  const links = LINK_CATALOG.map((row) => catalogLink(row, '7'));
  expect(links).toContain('/pages/bargain-detail/index?activityId=7');
  expect(links).toContain('/pages/promotion-rule/index?type=REWARD&id=7');
  expect(links).toContain('/pages/promotion-rule/index?type=DISCOUNT&id=7');
  expect(links.join(' ')).not.toMatch(/cashier|wallet-transfer/);
});
it('草稿图片仅从已知组件图片字段收集、去重，不将地址或未知配置当素材', () => {
  const img = 'https://example.test/a.png';
  const doc = parseDiyProperty(
    JSON.stringify({
      components: [
        { id: 'ImageBar', property: { imgUrl: img, url: 'https://example.test/link' } },
        {
          id: 'Carousel',
          property: {
            items: [{ imgUrl: img }, { type: 'video', imgUrl: 'https://example.test/video' }],
          },
        },
        {
          id: 'MenuGrid',
          property: {
            list: [
              { iconUrl: 'https://example.test/icon.png' },
              { iconUrl: 'http://example.test/old.png' },
            ],
          },
        },
        { id: 'Legacy', property: { imgUrl: 'https://example.test/legacy.png' } },
      ],
    }),
  );
  expect(draftImages(doc).map((row) => row.url)).toEqual([img, 'https://example.test/icon.png']);
});

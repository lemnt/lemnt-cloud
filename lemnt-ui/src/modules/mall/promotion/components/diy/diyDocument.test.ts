import { expect, it } from 'vitest';
import {
  appendDiyComponent,
  commitDiyHistory,
  copyDiyComponent,
  moveDiyComponent,
  parseDiyProperty,
  redoDiyHistory,
  removeDiyComponent,
  safeDiyImageUrl,
  safeDiyLink,
  serializeDiyDocument,
  undoDiyHistory,
  updateDiyProperty,
  validateDiyDocument,
} from './diyDocument';
import type { DiyHistory } from './diyDocument';

const legacy = JSON.stringify({
  theme: { background: '#fff' },
  components: [
    {
      id: 'TitleBar',
      property: { title: '标题', description: '副标题', customStyle: { padding: 8 } },
      oldFlag: true,
    },
    { id: 'UnknownOld', property: { extension: [1, 2] } },
    { id: 'TitleBar', key: 'legacy-1', property: { title: '另一个标题' } },
  ],
});

it('旧组件补稳定唯一 key，保留全部未知属性及组件类型，未知类型阻断发布', () => {
  const doc = parseDiyProperty(legacy);
  expect(doc.theme).toEqual({ background: '#fff' });
  expect(doc.components[0]).toMatchObject({
    oldFlag: true,
    property: { customStyle: { padding: 8 } },
  });
  expect(doc.components[1]).toMatchObject({ id: 'UnknownOld', property: { extension: [1, 2] } });
  expect(new Set(doc.components.map((component) => component.key)).size).toBe(3);
  expect(parseDiyProperty(legacy)).toEqual(doc);
  expect(parseDiyProperty(serializeDiyDocument(doc))).toEqual(doc);
  expect(validateDiyDocument(doc).errors).toHaveLength(0);
  expect(validateDiyDocument(doc).warnings.join('')).toContain('UnknownOld');
  expect(validateDiyDocument(doc, 'publish').errors.join('')).toContain('UnknownOld');
});

it('旧空数组和旧组件数组可兼容，不能无损解释的结构拒绝转换', () => {
  expect(parseDiyProperty('[]')).toEqual({ components: [] });
  expect(parseDiyProperty('[{"id":"Divider","property":{}}]').components[0].id).toBe('Divider');
  expect(() => parseDiyProperty('{"components":[1]}')).toThrow('不能无损转换');
  expect(() => parseDiyProperty('{"components":5}')).toThrow('不能无损转换');
  expect(() => parseDiyProperty('not-json')).toThrow();
});

it('添加、属性编辑、复制、移动、删除与撤销重做均保留独立组件实例', () => {
  let history: DiyHistory = { past: [], present: parseDiyProperty('{}'), future: [] };
  history = commitDiyHistory(history, appendDiyComponent(history.present, 'TitleBar'));
  const title = history.present.components[0].key;
  history = commitDiyHistory(
    history,
    updateDiyProperty(history.present, title, { title: '测试', extension: { x: 1 } }),
  );
  history = commitDiyHistory(history, copyDiyComponent(history.present, title));
  const copy = history.present.components[1].key;
  expect(copy).not.toBe(title);
  history = commitDiyHistory(
    history,
    updateDiyProperty(history.present, copy, { title: '复制标题' }),
  );
  expect(history.present.components[0].property).toEqual({ title: '测试', extension: { x: 1 } });
  history = commitDiyHistory(history, moveDiyComponent(history.present, copy, title));
  expect(history.present.components.map((row) => row.key)).toEqual([copy, title]);
  history = commitDiyHistory(history, removeDiyComponent(history.present, title));
  expect(history.present.components.map((row) => row.key)).toEqual([copy]);
  history = undoDiyHistory(history);
  expect(history.present.components.map((row) => row.key)).toEqual([copy, title]);
  history = redoDiyHistory(history);
  expect(history.present.components.map((row) => row.key)).toEqual([copy]);
  history = undoDiyHistory(history);
  history = commitDiyHistory(history, appendDiyComponent(history.present, 'Divider'));
  expect(history.future).toEqual([]);
});

it('发布只允许安全 HTTPS 或白名单小程序站内链接，旧 HTTP 草稿留存警告', () => {
  expect(safeDiyImageUrl('https://example.test/image.png')).toBe(true);
  expect(safeDiyImageUrl('http://example.test/image.png')).toBe(false);
  expect(safeDiyImageUrl('https://user:pass@example.test/image.png')).toBe(false);
  expect(safeDiyImageUrl('javascript:alert(1)')).toBe(false);
  expect(safeDiyLink('/pages/store/index?category=9007199254740993')).toBe(true);
  expect(safeDiyLink('/pages/order-detail/index')).toBe(false);
  expect(safeDiyLink('/pages/store/index?data=%0a')).toBe(false);
  expect(safeDiyLink('//example.test')).toBe(false);
  const old = parseDiyProperty(
    '{"components":[{"id":"ImageBar","property":{"imgUrl":"http://example.test/a.png","url":"/pages/order-detail/index"}}]}',
  );
  expect(validateDiyDocument(old).errors).toHaveLength(0);
  expect(validateDiyDocument(old).warnings).toHaveLength(2);
  expect(validateDiyDocument(old, 'publish').errors).toHaveLength(2);
  const bad = updateDiyProperty(old, old.components[0].key, { imgUrl: 'javascript:alert(1)' });
  expect(validateDiyDocument(bad).errors).toHaveLength(1);
});

it('合法六组件和 P2 正长整型编号可发布；重复/超界/过大配置拒绝', () => {
  const doc = parseDiyProperty(
    JSON.stringify({
      components: [
        {
          id: 'Carousel',
          property: {
            items: [
              { type: 'img', imgUrl: 'https://example.test/a.png', url: '/pages/store/index' },
            ],
          },
        },
        { id: 'ImageBar', property: { imgUrl: 'https://example.test/b.png' } },
        { id: 'TitleBar', property: { title: '推荐', description: '副标题' } },
        { id: 'NoticeBar', property: { contents: [{ text: '公告一' }, { text: '公告二' }] } },
        { id: 'MenuGrid', property: { list: [{ title: '商城', url: '/pages/store/index' }] } },
        { id: 'Divider', property: {} },
        { id: 'ProductList', property: { ids: ['9007199254740993', '9223372036854775807'] } },
      ],
    }),
  );
  expect(validateDiyDocument(doc, 'publish')).toEqual({ errors: [], warnings: [] });
  const business = doc.components.at(-1)!.key;
  for (const ids of [
    ['9007199254740993', '9007199254740993'],
    ['9223372036854775808'],
    [Number.MAX_SAFE_INTEGER + 1],
    Array.from({ length: 21 }, (_, i) => String(i + 1)),
  ]) {
    expect(
      validateDiyDocument(updateDiyProperty(doc, business, { ids })).errors.join(''),
    ).toContain('编号');
  }
  const giant = { ...doc, padding: 'x'.repeat(60000) };
  expect(validateDiyDocument(giant).errors.join('')).toContain('60000');
  const over = parseDiyProperty(
    JSON.stringify({
      components: Array.from({ length: 101 }, () => ({ id: 'Divider', property: {} })),
    }),
  );
  expect(validateDiyDocument(over).errors.join('')).toContain('100');
  expect(appendDiyComponent(over, 'Divider')).toBe(over);
});

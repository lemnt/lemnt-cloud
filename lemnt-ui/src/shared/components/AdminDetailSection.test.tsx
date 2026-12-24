import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { AdminDetailSection } from './AdminDetailSection';

it('只读卡片使用描述列表保留零值并将缺失值展示为占位符', () => {
  const html = renderToStaticMarkup(
    <AdminDetailSection
      title="只读详情"
      items={[
        { key: 'zero', label: '数量', children: 0 },
        { key: 'null', label: '缺失', children: null },
        { key: 'empty', label: '空白', children: '' },
        { key: 'id', label: '编号', children: '9007199254740993' },
      ]}
    />,
  );
  expect(html).toContain('aria-label="只读详情"');
  expect(html).toContain('ant-descriptions');
  expect(html).toContain('>0<');
  expect(html).toContain('>—<');
  expect(html).toContain('9007199254740993');
  expect(html).not.toMatch(/<input\b|<textarea\b|<button\b/);
});

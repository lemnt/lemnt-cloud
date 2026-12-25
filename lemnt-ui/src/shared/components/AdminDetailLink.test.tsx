import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminDetailLink } from './AdminDetailLink';
import { AdminEntityCell } from './AdminEntityCell';

it('名称/超长业务编号使用可键盘访问的按钮，不做数字转换', () => {
  const detail = vi.fn();
  const html = renderToStaticMarkup(
    <AdminDetailLink value="9007199254740993123" onDetail={detail} />,
  );
  expect(html).toContain('type="button"');
  expect(html).toContain('aria-label="查看详情：9007199254740993123"');
  expect(html).toContain('>9007199254740993123<');
  expect(detail).not.toHaveBeenCalled();
});
it('无查询权限只显示原名称，有权限但忙碌时仍保留禁用状态', () => {
  expect(renderToStaticMarkup(<AdminDetailLink value="测试商品" />)).toBe('测试商品');
  expect(
    renderToStaticMarkup(<AdminDetailLink value="测试商品" onDetail={vi.fn()} disabled />),
  ).toContain('disabled=""');
});
it('主实体仅名称提供详情入口，副信息与图片保留', () => {
  const html = renderToStaticMarkup(
    <AdminEntityCell title="测试商品" description="编号：123" image={null} onDetail={vi.fn()} />,
  );
  expect(html).toContain('aria-label="查看详情：测试商品"');
  expect(html).toContain('编号：123');
  expect(html).not.toContain('>详情<');
});

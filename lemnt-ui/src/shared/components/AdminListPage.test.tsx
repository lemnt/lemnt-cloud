import { renderToStaticMarkup } from 'react-dom/server';
import { Button } from 'antd';
import { expect, it } from 'vitest';
import { AdminListPage } from './AdminListPage';

it('主菜单页不渲染重复的大标题栏，保留紧凑路径和业务动作', () => {
  const html = renderToStaticMarkup(
    <AdminListPage title="商品管理" extra={<Button>会员统计</Button>}>
      <div>查询表格</div>
    </AdminListPage>,
  );
  expect(html).not.toContain('ant-pro-page-container-warp-page-header');
  expect(html).toContain('admin-visually-hidden');
  expect(html).toContain('admin-page-context');
  expect(html).toContain('admin-page-tools-actions');
  expect(html).toContain('会员统计');
  expect(html).toContain('查询表格');
});
it('没有额外操作的页面不留空工具栏', () => {
  const html = renderToStaticMarkup(<AdminListPage title="商品管理">数据区</AdminListPage>);
  expect(html).not.toContain('admin-page-tools-actions');
  expect(html).not.toContain('admin-page-tools-content');
});

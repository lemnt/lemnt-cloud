import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import CatalogTaxonomyPage from './CatalogTaxonomyPage';
const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
function render(kind: 'category' | 'brand') {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <App>
        <MemoryRouter>
          <CatalogTaxonomyPage kind={kind} />
        </MemoryRouter>
      </App>
    </QueryClientProvider>,
  );
}
it('分类品牌由实际 product 权限控制，不再使用不存在的 mall 前缀', () => {
  permissions.clear();
  permissions.add('mall:category:list');
  expect(render('category')).toContain('没有分类查询权限');
  permissions.add('product:category:list');
  expect(render('category')).toContain('分类管理');
  expect(render('category')).not.toContain('新增分类');
  permissions.add('product:category:add');
  expect(render('category')).toContain('新增分类');
  permissions.add('product:brand:list');
  expect(render('brand')).toContain('品牌管理');
});

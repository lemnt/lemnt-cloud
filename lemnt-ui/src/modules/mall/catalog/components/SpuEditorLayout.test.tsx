import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it } from 'vitest';
import { initialSpuValues, SpuEditor } from './SpuEditor';

it('商品编辑移除概览，保留五个页签与 SKU 业务字段', () => {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <App>
          <SpuEditor initial={initialSpuValues()} onBack={() => undefined} />
        </App>
      ),
    },
  ]);
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  expect(html).not.toContain('编辑概览');
  expect(html).not.toContain('规格库存检查');
  for (const title of ['基础信息', '规格库存', '商品详情', '物流设置', '其他设置']) {
    expect(html).toContain(title);
  }
  expect(html).toContain('商品名称');
  expect(html).toContain('规格模式');
  expect(html).toContain('单独分佣');
  expect(html).toContain('下一步');
  expect(html).toContain('保存商品');
  expect(html).toContain('ant-pro-footer-bar');
});

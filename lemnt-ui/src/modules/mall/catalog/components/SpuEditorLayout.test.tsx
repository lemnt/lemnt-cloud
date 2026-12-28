import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it } from 'vitest';
import { initialSpuValues, SpuEditor } from './SpuEditor';

function renderEditor(initial = initialSpuValues()) {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <App>
          <SpuEditor initial={initial} onBack={() => undefined} />
        </App>
      ),
    },
  ]);
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

it('商品编辑移除概览，保留六个页签与 SKU 业务字段', () => {
  const html = renderEditor();
  expect(html).not.toContain('编辑概览');
  expect(html).not.toContain('规格库存检查');
  for (const title of ['基础信息', '规格库存', '商品详情', '物流设置', '营销设置', '其他设置']) {
    expect(html).toContain(title);
  }
  expect(html).toContain('图文详情');
  expect(html).toContain('插入图片');
  expect(html).toContain('商品主图上传');
  expect(html).toContain('规格组合</th>');
  expect(html).toContain('默认规格');
  expect(html).not.toContain('操作</th>');
  expect(html).not.toContain('一级佣金（元）');
  expect(html).toContain('商品名称');
  expect(html).toContain('规格模式');
  expect(html).toContain('单独分佣');
  expect(html).toContain('下一步');
  expect(html).toContain('保存商品');
  expect(html).toContain('ant-pro-footer-bar');
});

it('主图和轮播图可直接更换，轮播图满五张后隐藏上传入口', () => {
  const initial = initialSpuValues();
  const image = 'https://example.com/cover.jpg';
  const html = renderEditor({ ...initial, image, sliderPictures: [{ url: image }] });
  expect(html).toContain('商品主图更换');
  expect(html).toContain('轮播图 1更换');
  expect(html).toContain('移除轮播图 1');
  expect(html).toContain('添加轮播图上传');
  const basic = html.split('aria-label="基础信息"').at(-1)?.split('</section>')[0];
  expect(basic).toContain('商品主图更换');
  expect(basic).not.toMatch(/链接|清空/);
  expect(
    renderEditor({ ...initial, sliderPictures: Array.from({ length: 5 }, () => ({ url: image })) }),
  ).not.toContain('添加轮播图上传');
});

it('多规格超过六行仍在同一表格，所有编辑字段和佣金直接可见', () => {
  const html = renderEditor({
    ...initialSpuValues(),
    specType: 'multiple',
    subCommissionType: true,
    skus: Array.from({ length: 7 }, (_, index) => ({
      id: String(index + 1),
      image: index === 0 ? 'https://example.com/sku.jpg' : undefined,
      stock: index + 1,
      price: 39,
      specSelections: [
        { specId: '2', specName: '颜色', specValueId: '21', specValueName: '深蓝色' },
        {
          specId: '1',
          specName: '尺码',
          specValueId: String(index + 1),
          specValueName: String(index + 35),
        },
      ],
    })),
  });
  const table = html.split('aria-label="规格与库存"')[1].split('</table>')[0];
  expect(table.match(/<tbody/g)).toHaveLength(8);
  expect(table.match(/<tr>/g)).toHaveLength(9);
  expect(table).not.toMatch(/<(?:tr|td|th|tbody) [^>]*hidden/);
  for (const label of [
    '售价',
    '成本价',
    '划线价',
    '库存',
    '商品编码',
    '图片',
    '条形码',
    '重量',
    '体积',
    '默认选中规格',
    '显示规格',
    '一级佣金',
    '二级佣金',
  ]) {
    expect(table).toContain('SKU 7 ' + label);
  }
  const images =
    table.match(/<td\b[^>]*>.*?<\/td>/gs)?.filter((cell) => cell.includes('type="file"')) ?? [];
  expect(images).toHaveLength(8);
  for (const cell of images) {
    expect(cell.match(/<button\b/g)).toHaveLength(1);
    expect(cell).not.toMatch(/链接|清空/);
  }
  expect(table).toContain('SKU 1 图片更换');
  expect(table).not.toContain('编辑名称');
  expect(table).not.toContain('SKU 名称');
  expect(html).not.toContain('SKU 编辑字段');
  expect(html).not.toContain('ant-pagination');
  expect(
    [...table.matchAll(/<th [^>]*scope="col"[^>]*>([^<]*)<\/th>/g)].map((match) => match[1]),
  ).toEqual([
    '颜色',
    '尺码',
    '图片',
    '售价',
    '成本价',
    '划线价',
    '库存',
    '商品编码',
    '条形码',
    '重量（KG）',
    '体积(m³)',
    '一级佣金',
    '二级佣金',
    '默认选中规格',
    '操作',
  ]);
  expect(table).toContain('批量筛选尺码');
  expect(table).toContain('批量修改');
  expect(table).toContain('清空');
  expect(table.indexOf('批量售价')).toBeLessThan(table.indexOf('SKU 1 售价'));
});

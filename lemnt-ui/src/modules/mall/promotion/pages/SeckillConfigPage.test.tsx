import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { SeckillConfigPage } from './SeckillPage';
import { SeckillConfigForm } from '../components/SeckillConfigForm';
import type { SeckillConfig } from '../types';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const config: SeckillConfig = {
  id: '9223372036854775807',
  name: '早场',
  startTime: '09:00:00',
  endTime: '11:00:00',
  sliderPicUrls: ['https://example.test/banner.png', 'javascript:alert(1)'],
  status: 0,
  activityCount: 3,
};

function render(row = config) {
  const client = new QueryClient();
  client.setQueryData(['seckill', 'configs', {}, { pageNum: 1, pageSize: 20 }], {
    records: [row],
    total: 1,
  });
  const router = createMemoryRouter([{ path: '/', element: <SeckillConfigPage /> }]);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

it('秒杀时段列表复用工作区列宽并保留精准编号', () => {
  permissions.clear();
  expect(render()).toContain('没有秒杀时段列表权限');
  permissions.add('mall:promotion:list');
  const html = render();
  expect(html).toContain('admin-operations-table');
  expect(html).toContain(config.id);
  expect(html).not.toContain('aria-label="查看详情：早场"');
  expect(html).not.toContain('新增时段');
  permissions.add('mall:promotion:query');
  permissions.add('mall:promotion:create');
  const authorized = render();
  expect(authorized).toContain('aria-label="查看详情：早场"');
  expect(authorized).toContain('新增时段');
});

it('编辑入口必须同时拥有查询及更新权限，时段关闭后不可编辑', () => {
  permissions.clear();
  permissions.add('mall:promotion:list');
  permissions.add('mall:promotion:update');
  expect(render()).not.toContain('>编辑<');
  expect(render()).toContain('>关闭<');
  permissions.add('mall:promotion:query');
  expect(render()).toContain('>编辑<');
  expect(render({ ...config, status: 1 })).not.toContain('>编辑<');
  permissions.add('mall:promotion:delete');
  expect(render({ ...config, status: 1 })).toContain('>删除<');
});

it('只读时段展示所有实际资料，不将非法协议载入图片', () => {
  const html = renderToStaticMarkup(<SeckillConfigForm readOnly value={config} />);
  expect(html).toContain(config.id);
  expect(html).toContain(config.startTime);
  expect(html).toContain(config.endTime);
  expect(html).toContain('关联活动');
  expect(html).toContain('https://example.test/banner.png');
  expect(html).not.toContain('src="javascript:alert(1)"');
});

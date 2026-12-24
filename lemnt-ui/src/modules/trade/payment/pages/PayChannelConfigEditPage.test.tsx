import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import PayChannelConfigEditPage from './PayChannelConfigEditPage';
import { payChannelEditorValues } from '../components/PayChannelConfigForm';
import type { PayChannelConfig } from '../api/payConfigApi';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const channel: PayChannelConfig = {
  id: '9007199254740993',
  appId: '9007199254740995',
  code: 'WECHAT',
  status: 0,
  feeRate: '1.50',
  remark: '测试渠道',
  configConfigured: true,
  createTime: null,
};

function render(search = '') {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  cache.setQueryData(['trade:pay-channel', 'detail', channel.id], channel);
  cache.setQueryData(['trade-pay-app', 'options'], { records: [], total: 0 });
  const router = createMemoryRouter([{ path: '/edit', element: <PayChannelConfigEditPage /> }], {
    initialEntries: ['/edit' + search],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

beforeEach(() => permissions.clear());

it('直接打开支付渠道新增与编辑页仍要求列表与对应操作权限', () => {
  expect(render()).toContain('403');
  permissions.add('trade:pay-channel:list');
  expect(render()).toContain('403');
  expect(render('?id=' + channel.id)).toContain('403');
  permissions.add('trade:pay-channel:query');
  expect(render('?id=' + channel.id)).toContain('查看渠道配置');
});

it('只读详情不回显或编辑配置明文，明确 view=1 即使有修改权限也只读', () => {
  permissions.add('trade:pay-channel:list');
  permissions.add('trade:pay-channel:query');
  const query = '?id=' + channel.id;
  const html = render(query);
  expect(html).toContain('渠道配置已设置');
  expect(html).not.toContain('渠道配置（JSON）');
  permissions.add('trade:pay-channel:update');
  expect(render(query + '&view=1')).not.toContain('渠道配置（JSON）');
  expect(render(query)).toContain('留空表示保留原配置');
});

it('新增需所属应用读取权限，既有渠道仍可读取不可变应用编号', () => {
  permissions.add('trade:pay-channel:list');
  permissions.add('trade:pay-channel:create');
  expect(render()).toContain('读取所属应用需要支付应用列表权限');
  permissions.add('trade:pay-channel:query');
  permissions.add('trade:pay-channel:update');
  expect(render('?id=' + channel.id)).toContain('所属应用创建后不可修改');
});

it('回填只保留白名单字段，确保大编号和空白渠道配置语义不变', () => {
  const unexpected = { ...channel, config: 'SYNTHETIC_SECRET_DO_NOT_DISPLAY' };
  expect(payChannelEditorValues(unexpected)).toEqual({
    appId: channel.appId,
    code: 'WECHAT',
    status: 0,
    feeRate: 1.5,
    remark: '测试渠道',
    config: '',
  });
});

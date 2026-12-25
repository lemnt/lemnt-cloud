import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import CachePage from './CachePage';

const { permissions, mockedRequest } = vi.hoisted(() => ({
  permissions: new Set<string>(),
  mockedRequest: vi.fn(),
}));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
vi.mock('@/api/request', () => ({ request: mockedRequest }));

function render() {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <App>
        <CachePage />
      </App>
    </QueryClientProvider>,
  );
}

it('页面仅显示授权缓存操作，进入页面不会触发刷新', () => {
  permissions.clear();
  expect(render()).toContain('没有系统缓存刷新权限');
  permissions.add('system:config:remove');
  const configOnly = render();
  expect(configOnly).toContain('系统参数缓存');
  expect(configOnly).not.toContain('数据字典缓存');
  permissions.add('system:dict:remove');
  expect(render()).toContain('数据字典缓存');
  expect(mockedRequest).not.toHaveBeenCalled();
});

import { beforeEach, expect, it, vi } from 'vitest';
import { refreshSystemCache } from './cacheApi';

const { mockedRequest } = vi.hoisted(() => ({ mockedRequest: vi.fn() }));
vi.mock('@/api/request', () => ({ request: mockedRequest }));
beforeEach(() => mockedRequest.mockReset());

it('维护只调用真实的参数和字典 scoped 刷新端点', async () => {
  mockedRequest.mockResolvedValue({ code: 200, data: true });
  await refreshSystemCache('configuration');
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/system/configurations/refresh-cache',
    method: 'DELETE',
  });
  await refreshSystemCache('dictionary');
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/system/dictionary-types/refresh-cache',
    method: 'DELETE',
  });
});

it('后端返回 false 时不会报告成功', async () => {
  mockedRequest.mockResolvedValue({ code: 200, data: false });
  await expect(refreshSystemCache('configuration')).rejects.toThrow('未成功');
});

import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ProTableProps } from '@ant-design/pro-components';
import {
  clearListContexts,
  createListContextScope,
  readListContext,
} from '@/shared/listContext/listContextMemory';
import { useAdminTableContext } from './useAdminTableContext';

type Row = { id: string };
type Query = { keyword?: string; current?: number; pageSize?: number };
type Request = NonNullable<ProTableProps<Row, Query>['request']>;
const { fixture } = vi.hoisted(() => ({
  fixture: { scope: undefined as ReturnType<typeof createListContextScope> },
}));

vi.mock('@/shared/hooks/useAdminListState', () => ({
  useListContextScope: () => fixture.scope,
}));

beforeEach(() => {
  clearListContexts();
  fixture.scope = createListContextScope(2, '/mall/spu', 'table:main:');
});

function wrap(request: Request) {
  let result: ReturnType<typeof useAdminTableContext<Row, Query, 'text'>> | undefined;
  function Capture() {
    result = useAdminTableContext<Row, Query, 'text'>('main', undefined, { request });
    return null;
  }
  renderToStaticMarkup(<Capture />);
  return result!;
}

it('数据缩减时真实重查最后有效页并返回有效行，不只修正分页器', async () => {
  const request = vi.fn<Request>(async ({ current }) =>
    current === 3
      ? { success: true, total: 12, data: [] }
      : { success: true, total: 12, data: [{ id: '9007199254740993123' }] },
  );
  const { request: remembered } = wrap(request);
  const result = await remembered!({ current: 3, pageSize: 20, keyword: '袋包' }, {}, {});
  expect(request.mock.calls.map(([params]) => params)).toEqual([
    { current: 3, pageSize: 20, keyword: '袋包' },
    { current: 1, pageSize: 20, keyword: '袋包' },
  ]);
  expect(result.data).toEqual([{ id: '9007199254740993123' }]);
  expect(readListContext(fixture.scope, 'snapshot')?.value).toMatchObject({
    current: 1,
    criteria: { keyword: '袋包' },
  });
});

it('失败响应、较旧响应和退出后的旧响应不会触发回页补偿', async () => {
  let resolveOld!: (value: Awaited<ReturnType<Request>>) => void;
  const request = vi.fn<Request>(async ({ current }) => {
    if (current === 3) return new Promise((resolve) => (resolveOld = resolve));
    return { success: false, total: 0, data: [] };
  });
  const { request: remembered } = wrap(request);
  const old = remembered!({ current: 3, pageSize: 20 }, {}, {});
  await remembered!({ current: 2, pageSize: 20 }, {}, {});
  resolveOld({ success: true, total: 1, data: [] });
  await old;
  expect(request).toHaveBeenCalledTimes(2);

  const beforeLogout = remembered!({ current: 3, pageSize: 20 }, {}, {});
  clearListContexts();
  resolveOld({ success: true, total: 1, data: [] });
  await beforeLogout;
  expect(request).toHaveBeenCalledTimes(3);
  expect(readListContext(fixture.scope, 'snapshot')).toBeUndefined();
});

import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { ProTableProps } from '@ant-design/pro-components';
import type { BrokerageRecord, BrokerageUser, BrokerageWithdraw } from '../api/brokerageApi';
import { BrokeragePage } from './BrokeragePage';

type BrokerageRow = BrokerageRecord | BrokerageUser | BrokerageWithdraw;

const state = vi.hoisted(() => ({
  selectedTab: 'users',
  permissions: new Set<string>(),
  table: vi.fn(),
}));

vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => state.permissions.has(key) }),
}));

vi.mock('@/shared/hooks/useAdminListState', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/hooks/useAdminListState')>();
  return {
    ...actual,
    useAdminListState: <T,>(slot: string, initial: T | (() => T)) =>
      actual.useAdminListState(slot, slot === 'tab' ? (state.selectedTab as T) : initial),
  };
});

vi.mock('@ant-design/pro-components', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ant-design/pro-components')>();
  return {
    ...actual,
    ProTable: (props: ProTableProps<BrokerageRow, Record<string, unknown>>) => {
      state.table(props);
      return <div>业务表格</div>;
    },
  };
});

function getTable(tab: string, ...permissions: string[]) {
  state.selectedTab = tab;
  state.permissions.clear();
  state.permissions.add('trade:brokerage:list');
  permissions.forEach((permission) => state.permissions.add(permission));
  state.table.mockClear();
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <App>
        <BrokeragePage />
      </App>
    </QueryClientProvider>,
  );
  expect(state.table).toHaveBeenCalled();
  return state.table.mock.lastCall?.[0] as ProTableProps<BrokerageRow, Record<string, unknown>>;
}

it('三个分销列表按默认可见列计算宽度，低频列可恢复且筛选保留', () => {
  for (const tab of ['users', 'records', 'withdraws']) {
    const table = getTable(tab);
    expect(table.className).toContain('admin-operations-table');
    expect(typeof table.scroll?.x === 'number' && table.scroll.x <= 1074).toBe(true);
    expect(table.options).toMatchObject({ setting: true });
    expect(table.columnsState?.value).toMatchObject(
      tab === 'users'
        ? { id: { show: false }, bindUserTime: { show: false } }
        : tab === 'records'
          ? { description: { show: false }, bizId: { show: false } }
          : { userId: { show: false }, auditReason: { show: false } },
    );
    expect(
      table.columns?.some(
        (column) =>
          column.dataIndex === (tab === 'users' ? 'id' : 'userId') && column.search !== false,
      ),
    ).toBe(true);
    expect(
      table.columns?.some(
        (column) =>
          column.dataIndex === (tab === 'users' ? 'brokerageEnabled' : 'status') &&
          column.search !== false,
      ),
    ).toBe(true);
  }
});

it('提现保留准确的长编号和金额，只有审核权限才能显示原动作', () => {
  const row: BrokerageWithdraw = {
    id: '9223372036854775807',
    userId: '9223372036854775806',
    price: '12345678901234567.89',
    feePrice: '0.01',
    totalPrice: '12345678901234567.89',
    type: 2,
    userName: '测试',
    userAccount: '****',
    qrCodeUrl: null,
    bankName: null,
    bankAddress: null,
    status: 0,
    auditReason: null,
    auditTime: null,
    createTime: null,
  };
  const table = getTable('withdraws', 'trade:brokerage:audit');
  const id = table.columns?.find((column) => column.dataIndex === 'id');
  const amount = table.columns?.find((column) => column.key === 'netPrice');
  const action = table.columns?.find((column) => column.valueType === 'option');
  expect(action?.width).toBe(170);
  if (!id?.render || !amount?.render || !action?.render) throw Error('缺少业务列');
  const nameHtml = renderToStaticMarkup(
    <>{id.render(undefined, row, 0, undefined, { ...id, type: 'table' }) as ReactNode}</>,
  );
  expect(nameHtml).toContain(row.id);
  expect(nameHtml).toContain(row.userId);
  expect(amount.render(undefined, row, 0, undefined, { ...amount, type: 'table' })).toBe(
    '12,345,678,901,234,567.88',
  );
  const actionsHtml = renderToStaticMarkup(
    <App>
      {action.render(undefined, row, 0, undefined, { ...action, type: 'table' }) as ReactNode}
    </App>,
  );
  expect(actionsHtml).toContain('确认线下打款');
  expect(actionsHtml).toContain('驳回');
  const noPermission = getTable('withdraws').columns?.find(
    (column) => column.valueType === 'option',
  );
  if (!noPermission?.render) throw Error('缺少操作列');
  const unprivileged = renderToStaticMarkup(
    <App>
      {
        noPermission.render(undefined, row, 0, undefined, {
          ...noPermission,
          type: 'table',
        }) as ReactNode
      }
    </App>,
  );
  expect(unprivileged).not.toContain('确认线下打款');
  expect(unprivileged).not.toContain('驳回');
});

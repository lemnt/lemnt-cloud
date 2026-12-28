import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { BrokeragePage, eligibilityFilter, enumFilter, auditDraftError } from './BrokeragePage';
import type { BrokerageWithdraw } from '../api/brokerageApi';
import { pages } from '@/router/routes';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
it('没有列表权限时拒绝分销管理', () => {
  permissions.clear();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <App>
        <BrokeragePage />
      </App>
    </QueryClientProvider>,
  );
  expect(html).toContain('没有分销管理权限');
});
it('分销页面已注册菜单 component 键', () => {
  for (const path of ['index', 'records', 'withdraws', 'config'])
    expect(pages['trade/brokerage/' + path]).toBeDefined();
});

it('清空分销资格与佣金状态筛选不会误选停用或零状态', () => {
  expect(eligibilityFilter(undefined)).toBeUndefined();
  expect(eligibilityFilter('')).toBeUndefined();
  expect(eligibilityFilter(false)).toBe(false);
  expect(eligibilityFilter('false')).toBe(false);
  expect(eligibilityFilter('true')).toBe(true);
  expect(enumFilter('', { 0: '待结算' })).toBeUndefined();
  expect(enumFilter('0', { 0: '待结算' })).toBe(0);
  expect(enumFilter(0, { 0: '待结算' })).toBe(0);
});

it('非钱包提现必须核验线下打款和备注，驳回必须有原因', () => {
  const row: BrokerageWithdraw = {
    id: '1',
    userId: '2',
    price: '20.00',
    feePrice: '1.00',
    totalPrice: '20.00',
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
  expect(
    auditDraftError({ row, approved: true, reason: '线下流水号', offlineConfirmed: false }),
  ).toContain('核实');
  expect(auditDraftError({ row, approved: true, reason: '', offlineConfirmed: true })).toContain(
    '备注',
  );
  expect(
    auditDraftError({ row, approved: true, reason: '线下流水号', offlineConfirmed: true }),
  ).toBeUndefined();
  expect(auditDraftError({ row, approved: false, reason: '', offlineConfirmed: false })).toContain(
    '驳回',
  );
  expect(
    auditDraftError({
      row: { ...row, type: 1 },
      approved: true,
      reason: '',
      offlineConfirmed: false,
    }),
  ).toBeUndefined();
  expect(
    auditDraftError({
      row: { ...row, type: 6 },
      approved: true,
      reason: '线下流水号',
      offlineConfirmed: true,
    }),
  ).toContain('未接入');
});

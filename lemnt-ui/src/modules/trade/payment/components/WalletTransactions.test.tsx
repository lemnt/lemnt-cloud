import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { WalletTransactions, walletBizLabels } from './WalletTransactions';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

it('资金流水保持真实有符号金额，需钱包列表与详情权限', () => {
  permissions.clear();
  const id = '9007199254740993';
  const cache = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  cache.setQueryData(
    ['trade:wallet', 'transactions', id, undefined, { pageNum: 1, pageSize: 20 }],
    {
      records: [
        {
          transactionNo: 'T1',
          bizType: 'PAYMENT',
          bizNo: 'P1',
          title: '订单付款',
          amount: '-100.01',
          balanceAfter: '123.45',
          createTime: '2026-12-24',
        },
      ],
      total: 51,
    },
  );
  const render = () =>
    renderToStaticMarkup(
      <QueryClientProvider client={cache}>
        <WalletTransactions memberId={id} />
      </QueryClientProvider>,
    );
  expect(render()).not.toContain('订单付款');
  permissions.add('trade:wallet:list');
  expect(render()).not.toContain('订单付款');
  permissions.add('trade:wallet:query');
  const html = render();
  expect(html).toContain('订单付款');
  expect(html).toContain('-100.01');
  expect(html).toContain('123.45');
  expect(walletBizLabels.RECHARGE_REFUND).toBe('充值退款');
});

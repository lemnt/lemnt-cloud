import { expect, it } from 'vitest';
import { summarizeSpuDraft } from './SpuEditorOverview';
import type { SkuFormValues } from '../skuMatrix';

it('实时概览基于实际行、价格和库存，空字段不冒充零', () => {
  const rows: SkuFormValues[] = [
    { code: 'S1', name: '默认', stock: 10, price: 19.5, specSelections: [] },
  ];
  expect(summarizeSpuDraft('single', [], rows)).toMatchObject({
    stock: 10,
    priceRange: '¥ 19.50',
    hasPrices: true,
  });
  expect(summarizeSpuDraft('single', [], [{ stock: -1, specSelections: [] }])).toMatchObject({
    stock: undefined,
    priceRange: '—',
    hasPrices: false,
  });
});

import { request } from '@/api/request';

/** 统计区间，起止均包含当天，与后端 Request 约定一致。 */
export interface StatisticsRange {
  from: string;
  to: string;
}

/** 交易区间汇总。金额单位为元的字符串，避免前端数值精度丢失。 */
export interface TradeSummary {
  orderCount: number;
  paidOrderCount: number;
  buyerCount: number;
  orderPrice: string;
  paidPrice: string;
  discountPrice: string;
  deliveryPrice: string;
  adjustmentPrice: string;
  usePoint: number;
  givePoint: number;
  refundCount: number;
  refundPrice: string;
}

/** 交易按日行。 */
export interface TradeDay {
  day: string;
  orderCount: number;
  paidOrderCount: number;
  orderPrice: string;
  paidPrice: string;
  refundPrice: string;
}

/** 交易环比。增长率为空表示上期无数据，不显示为 0%。 */
export interface TradeComparison {
  current: TradeSummary;
  previous: TradeSummary;
  orderCountGrowth: number | null;
  paidPriceGrowth: number | null;
}

/** 商品销售概览。 */
export interface ProductSalesSummary {
  spuCount: number;
  skuCount: number;
  saleQuantity: number;
  saleAmount: string;
  refundQuantity: number;
  refundAmount: string;
  orderCount: number;
}

/** 商品销售按日行。 */
export interface ProductSalesDay {
  day: string;
  orderCount: number;
  saleQuantity: number;
  saleAmount: string;
  refundQuantity: number;
}

/** 商品销售排行行。 */
export interface ProductSalesRank {
  spuId: number;
  spuName: string;
  saleQuantity: number;
  saleAmount: string;
  orderCount: number;
}

/** 支付概览。钱包三项为全量快照，不随区间变化。 */
export interface PaySummary {
  payCount: number;
  payAmount: string;
  refundCount: number;
  refundAmount: string;
  walletBalance: string;
  walletRecharge: string;
  walletExpense: string;
}

/** 后端分页包装：records 与 total 由 R.page 返回。 */
interface PageData<T> {
  records: T[];
  total: number;
}

function num(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
    throw Error(`${label}不合法`);
  return value;
}

function money(value: unknown, label: string): string {
  if (typeof value !== 'string' || !/^\d+(\.\d{1,2})?$/.test(value))
    throw Error(`${label}格式不合法`);
  return value;
}

function day(value: unknown, label: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw Error(`${label}格式不合法`);
  return value;
}

function growth(value: unknown, label: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw Error(`${label}不合法`);
  return value;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(`${label}缺失`);
  return value as Record<string, unknown>;
}

function decodeTradeSummary(raw: unknown): TradeSummary {
  const v = asRecord(raw, '交易汇总');
  return {
    orderCount: num(v.orderCount, '订单数'),
    paidOrderCount: num(v.paidOrderCount, '已支付订单数'),
    buyerCount: num(v.buyerCount, '下单会员数'),
    orderPrice: money(v.orderPrice, '订单应付总额'),
    paidPrice: money(v.paidPrice, '已支付金额'),
    discountPrice: money(v.discountPrice, '优惠合计'),
    deliveryPrice: money(v.deliveryPrice, '运费合计'),
    adjustmentPrice: money(v.adjustmentPrice, '改价合计'),
    usePoint: num(v.usePoint, '使用积分'),
    givePoint: num(v.givePoint, '赠送积分'),
    refundCount: num(v.refundCount, '退款笔数'),
    refundPrice: money(v.refundPrice, '退款金额'),
  };
}

function decodeTradeDay(raw: unknown): TradeDay {
  const v = asRecord(raw, '交易按日行');
  return {
    day: day(v.day, '统计日期'),
    orderCount: num(v.orderCount, '订单数'),
    paidOrderCount: num(v.paidOrderCount, '已支付订单数'),
    orderPrice: money(v.orderPrice, '订单应付总额'),
    paidPrice: money(v.paidPrice, '已支付金额'),
    refundPrice: money(v.refundPrice, '退款金额'),
  };
}

function decodeComparison(raw: unknown): TradeComparison {
  const v = asRecord(raw, '交易环比');
  return {
    current: decodeTradeSummary(v.current),
    previous: decodeTradeSummary(v.previous),
    orderCountGrowth: growth(v.orderCountGrowth, '订单数增长率'),
    paidPriceGrowth: growth(v.paidPriceGrowth, '支付金额增长率'),
  };
}

function decodeProductSummary(raw: unknown): ProductSalesSummary {
  const v = asRecord(raw, '商品销售概览');
  return {
    spuCount: num(v.spuCount, 'SPU数'),
    skuCount: num(v.skuCount, 'SKU数'),
    saleQuantity: num(v.saleQuantity, '已售件数'),
    saleAmount: money(v.saleAmount, '已售金额'),
    refundQuantity: num(v.refundQuantity, '退货件数'),
    refundAmount: money(v.refundAmount, '退款金额'),
    orderCount: num(v.orderCount, '订单数'),
  };
}

function decodeProductDay(raw: unknown): ProductSalesDay {
  const v = asRecord(raw, '商品销售按日行');
  return {
    day: day(v.day, '统计日期'),
    orderCount: num(v.orderCount, '订单数'),
    saleQuantity: num(v.saleQuantity, '已售件数'),
    saleAmount: money(v.saleAmount, '已售金额'),
    refundQuantity: num(v.refundQuantity, '退货件数'),
  };
}

function decodeRank(raw: unknown): ProductSalesRank {
  const v = asRecord(raw, '商品销售排行行');
  return {
    spuId: num(v.spuId, 'SPU编号'),
    spuName: typeof v.spuName === 'string' ? v.spuName : '',
    saleQuantity: num(v.saleQuantity, '已售件数'),
    saleAmount: money(v.saleAmount, '已售金额'),
    orderCount: num(v.orderCount, '订单数'),
  };
}

function decodePaySummary(raw: unknown): PaySummary {
  const v = asRecord(raw, '支付概览');
  return {
    payCount: num(v.payCount, '支付笔数'),
    payAmount: money(v.payAmount, '支付金额'),
    refundCount: num(v.refundCount, '退款笔数'),
    refundAmount: money(v.refundAmount, '退款金额'),
    walletBalance: money(v.walletBalance, '钱包余额'),
    walletRecharge: money(v.walletRecharge, '累计充值'),
    walletExpense: money(v.walletExpense, '累计支出'),
  };
}

function list(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw Error(`${label}格式不合法`);
  return value;
}

/** 交易区间汇总。 */
export async function getTradeSummary(range: StatisticsRange): Promise<TradeSummary> {
  return decodeTradeSummary(
    (await request<unknown>({ url: '/trade/admin/statistics/summary', params: range })).data,
  );
}

/** 交易按日统计，按日期升序。 */
export async function getTradeDays(range: StatisticsRange): Promise<TradeDay[]> {
  const data = (await request<unknown>({ url: '/trade/admin/statistics/list', params: range }))
    .data;
  return list(data, '交易按日统计').map(decodeTradeDay);
}

/** 交易环比，上一等长区间对比。 */
export async function getTradeComparison(range: StatisticsRange): Promise<TradeComparison> {
  return decodeComparison(
    (await request<unknown>({ url: '/trade/admin/statistics/order-comparison', params: range }))
      .data,
  );
}

/** 商品销售概览。销售事实归属交易上下文，故路径在 trade 下。 */
export async function getProductSalesSummary(range: StatisticsRange): Promise<ProductSalesSummary> {
  return decodeProductSummary(
    (await request<unknown>({ url: '/trade/admin/statistics/products/analyse', params: range }))
      .data,
  );
}

/** 商品销售按日统计。 */
export async function getProductSalesDays(range: StatisticsRange): Promise<ProductSalesDay[]> {
  const data = (
    await request<unknown>({ url: '/trade/admin/statistics/products/list', params: range })
  ).data;
  return list(data, '商品销售按日统计').map(decodeProductDay);
}

/** 商品销售排行分页，sort 仅接受 QUANTITY 与 AMOUNT。 */
export async function getProductSalesRank(
  range: StatisticsRange,
  sort: 'QUANTITY' | 'AMOUNT',
  pageNum: number,
  pageSize: number,
): Promise<{ rows: ProductSalesRank[]; total: number }> {
  const res = await request<PageData<unknown>>({
    url: '/trade/admin/statistics/products/rank-page',
    params: { ...range, sort, pageNum, pageSize },
  });
  const data = asRecord(res.data, '商品销售排行');
  return {
    rows: list(data.records, '排行列表').map(decodeRank),
    total: num(data.total, '排行总数'),
  };
}

/** 支付概览。 */
export async function getPaySummary(range: StatisticsRange): Promise<PaySummary> {
  return decodePaySummary(
    (await request<unknown>({ url: '/trade/admin/payments/summary', params: range })).data,
  );
}


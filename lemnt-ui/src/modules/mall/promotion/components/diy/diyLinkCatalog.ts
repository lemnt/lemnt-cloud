/** 内置页面目录只描述已注册、可从装修抵达的微信页面；不会生成 H5 或支付/写操作链接。 */
export interface LinkDestination {
  group: string;
  label: string;
  page: string;
  param?: 'id' | 'activityId';
  rule?: 'DISCOUNT' | 'REWARD';
}
function catalog(
  group: string,
  rows: [string, string, LinkDestination['param']?][],
): LinkDestination[] {
  return rows.map(([page, label, param]) => ({ group, page, label, param }));
}
export const LINK_CATALOG: LinkDestination[] = [
  ...catalog('商城与内容', [
    ['store', '商城首页'],
    ['search', '搜索商品'],
    ['category', '商品分类'],
    ['product', '商品详情', 'id'],
    ['index', '购物车'],
    ['pickup-stores', '自提门店'],
    ['articles', '商城文章'],
    ['article-detail', '文章详情', 'id'],
    ['diy', '装修专题', 'id'],
  ]),
  ...catalog('我的与服务', [
    ['member', '个人中心'],
    ['member-login', '会员登录'],
    ['member-addresses', '收货地址'],
    ['member-benefits', '会员权益'],
    ['favorites', '我的收藏'],
    ['browse-history', '浏览足迹'],
    ['order-list', '我的订单'],
    ['after-sale-list', '我的售后'],
    ['member-wallet', '我的钱包'],
    ['kefu', '客服'],
    ['brokerage', '分销中心'],
  ]),
  ...catalog('营销活动', [
    ['promotion-hub', '活动中心'],
    ['coupons', '领券中心'],
    ['seckill', '限时秒杀'],
    ['seckill-detail', '秒杀详情', 'id'],
    ['combination', '拼团活动'],
    ['combination-detail', '拼团详情', 'id'],
    ['combination-records', '我的拼团'],
    ['bargain', '砍价活动'],
    ['bargain-detail', '砍价详情', 'activityId'],
    ['bargain-records', '我的砍价'],
    ['point-mall', '积分商城'],
    ['point-mall-detail', '积分商品详情', 'id'],
  ]),
  {
    group: '营销活动',
    page: 'promotion-rule',
    label: '限时折扣规则',
    param: 'id',
    rule: 'DISCOUNT',
  },
  { group: '营销活动', page: 'promotion-rule', label: '满减送规则', param: 'id', rule: 'REWARD' },
];
export const diyAllowedPages = new Set(LINK_CATALOG.map((entry) => entry.page));

export function catalogLink(destination: LinkDestination, id: string): string | undefined {
  if (!LINK_CATALOG.includes(destination)) return;
  const base = '/pages/' + destination.page + '/index';
  if (!destination.param) return base;
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) return;
  return (
    base +
    '?' +
    (destination.rule ? 'type=' + destination.rule + '&' : '') +
    destination.param +
    '=' +
    id
  );
}

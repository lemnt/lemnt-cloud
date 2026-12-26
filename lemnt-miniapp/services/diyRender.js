const { acceptPublishedTemplate, themeData } = require('./theme');
const { createDiyClient } = require('./diy');
const { createStoreClient, decodeOffers } = require('./storefront');
const { createTradeClient } = require('./trade');
const { createSeckillClient } = require('./seckill');
const { createCombinationClient } = require('./combination');
const config = require('../config');

const MAX_COMPONENTS = 100;
const MAX_ITEMS = 100;
const MAX_IDS = 20;
const MAX_COUPON_PAGES = 5;
const MAX_REQUESTS = 100;
const ALLOWED_PAGES = new Set([
  'store',
  'search',
  'category',
  'index',
  'member',
  'member-login',
  'product',
  'diy',
  'coupons',
  'articles',
  'article-detail',
  'pickup-stores',
  'promotion-hub',
  'promotion-rule',
  'seckill',
  'seckill-detail',
  'combination',
  'combination-detail',
  'combination-records',
  'bargain',
  'bargain-detail',
  'bargain-records',
  'point-mall',
  'point-mall-detail',
  'member-addresses',
  'member-benefits',
  'favorites',
  'browse-history',
  'order-list',
  'after-sale-list',
  'member-wallet',
  'kefu',
  'brokerage',
]);
function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}
function text(value) {
  return typeof value === 'string' ? value.slice(0, 500) : '';
}
function id(value) {
  const key = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  return typeof key === 'string' &&
    /^[1-9]\d{0,18}$/.test(key) &&
    BigInt(key) <= 9223372036854775807n
    ? key
    : '';
}
function https(value) {
  if (
    typeof value !== 'string' ||
    value.length > 2048 ||
    !/^https:\/\/[a-zA-Z0-9.-]+(?::\d{1,5})?(?:[/?#][^\s\\]*)?$/.test(value)
  )
    return '';
  return value;
}
function safeLink(value) {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\\\x00-\x1f\x7f]/.test(value))
    return '';
  const match = /^\/pages\/([a-z-]+)\/index(\?[^#]*)?$/.exec(value);
  if (match && ALLOWED_PAGES.has(match[1])) {
    try {
      const query = decodeURIComponent(match[2] || '');
      if (/[\x00-\x1f\x7f\\]/.test(query)) return '';
      return value;
    } catch (_) {
      return '';
    }
  }
  return https(value);
}
function goTo(value, wxApi = wx) {
  const url = safeLink(value);
  if (!url) return;
  if (url.startsWith('/pages/')) {
    wxApi.navigateTo({
      url,
      fail: () => wxApi.showToast({ title: '页面暂无法打开', icon: 'none' }),
    });
  } else {
    wxApi.setClipboardData({ data: url, success: () => wxApi.showToast({ title: '链接已复制' }) });
  }
}
function items(value) {
  return Array.isArray(value) ? value.slice(0, MAX_ITEMS).filter(object) : [];
}
function keys(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.slice(0, MAX_IDS).map(id).filter(Boolean))];
}
function target(path, key) {
  return '/pages/' + path + '/index' + (key ? '?id=' + key : '');
}
function staticComponent(row, key) {
  const p = row.property;
  if (!object(p))
    return { key, type: 'unsupported', name: text(row.id), message: '组件属性格式不合法' };
  if (row.id === 'Carousel') {
    const slides = items(p.items)
      .map((r, i) => ({
        key: String(i),
        imgUrl: r.type === 'video' ? '' : https(r.imgUrl),
        url: safeLink(r.url),
      }))
      .filter((r) => r.imgUrl);
    return {
      key,
      type: 'carousel',
      items: slides,
      message:
        slides.length === items(p.items).length && slides.length
          ? ''
          : '部分图片无效或视频暂不支持',
    };
  }
  if (row.id === 'ImageBar')
    return { key, type: 'image', imgUrl: https(p.imgUrl), url: safeLink(p.url) };
  if (row.id === 'TitleBar')
    return { key, type: 'title', title: text(p.title), description: text(p.description) };
  if (row.id === 'NoticeBar') {
    const notices = items(p.contents)
      .map((r, i) => ({ key: String(i), text: text(r.text), url: safeLink(r.url) }))
      .filter((r) => r.text);
    return { key, type: 'notice', items: notices, text: notices[0]?.text || '' };
  }
  if (row.id === 'MenuGrid')
    return {
      key,
      type: 'grid',
      items: items(p.list)
        .map((r, i) => ({
          key: String(i),
          iconUrl: https(r.iconUrl),
          title: text(r.title),
          url: safeLink(r.url),
        }))
        .filter((r) => r.title),
    };
  if (row.id === 'Divider') return { key, type: 'divider' };
  return null;
}
const RESOURCE_TYPES = {
  ProductList: { title: '推荐商品', path: 'store' },
  CategoryGrid: { title: '商品分类', path: 'store' },
  CouponList: { title: '优惠券', path: 'coupons' },
  SeckillList: { title: '秒杀活动', path: 'seckill' },
  CombinationList: { title: '拼团活动', path: 'combination' },
};
function minimumPrice(values) {
  return values.reduce(
    (a, b) => (a == null || BigInt(b.replace('.', '')) < BigInt(a.replace('.', '')) ? b : a),
    null,
  );
}
async function resourceComponent(row, key, clients, token, read) {
  const value = RESOURCE_TYPES[row.id];
  const selected = keys(row.property.ids);
  const base = {
    key,
    type: 'resource',
    resourceType: row.id,
    title: value.title,
    rows: [],
    url: target(value.path),
    message: '',
  };
  if (!selected.length) return { ...base, message: '尚未选择有效资源' };
  if (!clients) return { ...base, message: '资源暂无法读取，可前往原生页面查看' };
  try {
    let resources;
    if (row.id === 'CategoryGrid') {
      resources = (
        await read('categories:' + selected.join(','), () => clients.store.categories(selected))
      ).map((r) => ({
        id: r.id,
        title: r.name,
        url: target('store') + '?categoryId=' + r.id,
      }));
    } else if (row.id === 'CouponList') {
      if (!token) return { ...base, message: '登录后可在领券中心查看可领取优惠券' };
      resources = [];
      for (let n = 1; n <= MAX_COUPON_PAGES; n++) {
        if (currentToken() !== token) throw Error('会员已切换');
        const page = decodeOffers(await read('coupon:' + n, () => clients.trade.couponCenter(n)));
        resources.push(
          ...page.records.map((r) => ({
            id: r.id,
            title: r.name,
            detail: r.rule + ' · 满' + r.threshold + '元',
            url: target('coupons'),
          })),
        );
        if (selected.every((id) => resources.some((r) => r.id === id)) || n * 20 >= page.total)
          break;
      }
    } else {
      const result = [];
      for (let offset = 0; offset < selected.length; offset += 4) {
        const batch = await Promise.all(
          selected.slice(offset, offset + 4).map(async (id) => {
            try {
              if (row.id === 'ProductList') {
                const r = await read('product:' + id, () => clients.store.product(id));
                const price = minimumPrice(r.skus.map((s) => s.price));
                return {
                  id,
                  title: r.name,
                  image: https(r.image),
                  detail: price == null ? '' : '¥' + price + ' 起',
                  url: target('product', id),
                };
              }
              const seckill = row.id === 'SeckillList';
              const r = await read(row.id + ':' + id, () =>
                (seckill ? clients.seckill : clients.combination).activity(id),
              );
              if (r.status !== 0) throw Error('活动未开启');
              const price = minimumPrice(
                r.products.map((p) => (seckill ? p.seckillPrice : p.combinationPrice)),
              );
              return {
                id,
                title: r.name,
                detail: price == null ? '' : '¥' + price + ' 起',
                url: target(seckill ? 'seckill-detail' : 'combination-detail', id),
              };
            } catch (_) {
              return null;
            }
          }),
        );
        result.push(...batch);
      }
      resources = result.filter(Boolean);
    }
    base.rows = selected.map((id) => resources.find((r) => r.id === id)).filter(Boolean);
    if (base.rows.length !== selected.length) {
      base.message =
        row.id === 'CouponList'
          ? '部分优惠券未在前5页当前领券中心找到，请前往领券中心确认'
          : '部分所选资源不可用或读取失败，请前往原生页面确认';
    }
    if (row.property.ids.length > MAX_IDS) base.message += '（最多展示前20项）';
    return base;
  } catch (_) {
    return { ...base, message: '所选资源读取失败，请前往原生页面确认' };
  }
}
async function renderComponents(property, clients, token) {
  if (
    !object(property) ||
    property.__diyError ||
    (property.components != null && !Array.isArray(property.components))
  ) {
    return [
      {
        key: 'invalid-schema',
        type: 'unsupported',
        name: '装修页面',
        message: '装修配置格式不合法',
      },
    ];
  }
  const all = property.components || [];
  const seen = new Set();
  const cache = new Map();
  function read(key, work) {
    if (!cache.has(key)) {
      if (cache.size >= MAX_REQUESTS) throw Error('装修资源读取数量已达上限');
      cache.set(key, Promise.resolve().then(work));
    }
    return cache.get(key);
  }
  const output = [];
  for (const [i, row] of all.slice(0, MAX_COMPONENTS).entries()) {
    const type = object(row) && typeof row.id === 'string' ? row.id : '';
    let key =
      object(row) && typeof row.key === 'string' && /^[\w-]{1,100}$/.test(row.key)
        ? row.key
        : (/^[a-zA-Z][a-zA-Z0-9]{0,50}$/.test(type) ? type : 'unsupported') + '-' + i;
    while (seen.has(key)) key += '-' + i;
    seen.add(key);
    if (!type || !object(row.property)) {
      output.push({ key, type: 'unsupported', name: text(type), message: '组件配置格式不合法' });
      continue;
    }
    const rendered =
      staticComponent(row, key) ||
      (Object.prototype.hasOwnProperty.call(RESOURCE_TYPES, type)
        ? await resourceComponent(row, key, clients, token, read)
        : null);
    output.push(
      rendered || { key, type: 'unsupported', name: text(type), message: '暂不支持组件' },
    );
  }
  if (all.length > MAX_COMPONENTS)
    output.push({
      key: 'limit-warning-' + all.length,
      type: 'unsupported',
      name: '装修页面',
      message: '仅展示前100个组件',
    });
  if (cache.size >= MAX_REQUESTS)
    output.push({
      key: 'request-limit-warning',
      type: 'unsupported',
      name: '装修页面',
      message: '装修资源读取最多100次，未显示资源请前往原生页面',
    });
  return output;
}
function currentToken() {
  return typeof getApp === 'function' ? getApp().globalData?.memberSession?.accessToken : undefined;
}
function createDiyRuntime() {
  const options = {
    baseUrl: config.apiBaseUrl,
    ready: config.memberApiReady,
    getMemberToken: currentToken,
    request: (o) =>
      new Promise((resolve, reject) =>
        wx.request({ ...o, success: resolve, fail: () => reject(Error('装修资源读取失败')) }),
      ),
  };
  return {
    diy: createDiyClient(options),
    store: createStoreClient({ ...options, getMemberToken: () => null }),
    trade: createTradeClient(options),
    seckill: createSeckillClient(options),
    combination: createCombinationClient(options),
  };
}
async function loadDiy(page, surface) {
  if (!page.diyRuntime) page.diyRuntime = createDiyRuntime();
  const generation = (page.diyGeneration || 0) + 1;
  page.diyGeneration = generation;
  const token = currentToken();
  page.setData({
    diyItems: [],
    diyHasHero: false,
    diyHasGrid: false,
    diyLoading: true,
    diyError: '',
  });
  try {
    const value = await page.diyRuntime.diy.used();
    const rendered = value ? await renderComponents(value[surface], page.diyRuntime, token) : [];
    if (generation === page.diyGeneration && token === currentToken())
      page.setData({
        diyItems: rendered,
        ...themeData(acceptPublishedTemplate(value)),
        diyHasGrid: rendered.some(
          (item) => item.type === 'grid' && item.items?.some((row) => row.url),
        ),
        diyHasHero: rendered.some(
          (item) =>
            (item.type === 'carousel' && item.items?.length) ||
            (item.type === 'image' && item.imgUrl),
        ),
      });
  } catch (e) {
    if (generation === page.diyGeneration) page.setData({ diyError: e.message || '装修读取失败' });
  } finally {
    if (generation === page.diyGeneration) page.setData({ diyLoading: false });
  }
}
module.exports = { safeLink, goTo, renderComponents, createDiyRuntime, currentToken, loadDiy, id };

const { safeLink, goTo } = require('./diyRender');
const { createStoreClient } = require('./storefront');
const config = require('../config');

// 只响应当前视图已展示的轮播，1 秒内连点不重复跳转/上报；失败不重试、不阻塞浏览。
// 这是点击次数而非 UV/结算依据；不上传会员身份或设备标识。
function tapBanner(host, rows, id, wxApi = wx, now = Date.now()) {
  const row = rows.find((r) => r.id === id);
  if (!row || !safeLink(row.url)) return;
  const last = host.lastBannerTap;
  if (last && last.id === row.id && now >= last.time && now - last.time < 1000) return;
  host.lastBannerTap = { id: row.id, time: now };
  goTo(row.url, wxApi);
  if (host.client) void host.client.browseBanner(row.id).catch(() => {});
}
function createBannerClient() {
  return createStoreClient({
    baseUrl: config.apiBaseUrl,
    ready: config.memberApiReady,
    request: (o) =>
      new Promise((resolve, reject) => wx.request({ ...o, success: resolve, fail: reject })),
  });
}
module.exports = { tapBanner, createBannerClient };

const config = require('../config');
const { createStoreClient } = require('./storefront');

// 活动商品仅展示实际服务端返回的 SKU；SPU 详情可选补充名称/图，不影响活动价格与库存。
async function activityPresentation(activity) {
  const products = activity.products || [];
  let detail = null;
  if (config.memberApiReady && activity.spuId && typeof wx !== 'undefined' && wx.request) {
    try {
      const client = createStoreClient({
        baseUrl: config.apiBaseUrl,
        ready: true,
        request: (options) =>
          new Promise((resolve, reject) =>
            wx.request({ ...options, success: resolve, fail: reject }),
          ),
      });
      detail = await client.product(activity.spuId);
    } catch {
      // 活动接口本身仍可用。没有图片或规格名称时只显示真实 SKU 编号。
    }
  }
  return {
    ...activity,
    picUrl: activity.picUrl || detail?.image || '',
    spuName: activity.spuName || detail?.name || '',
    products: products.map((row) => ({
      ...row,
      label: detail?.skus.find((sku) => sku.id === row.skuId)?.label || 'SKU ' + row.skuId,
    })),
  };
}
function selectActivitySku(page, event) {
  if (page.data.loading || page.data.pendingOrder || page.data.order) return;
  const key = event.currentTarget.dataset.id;
  const sku = page.data.activity?.products.find((row) => row.skuId === key);
  if (sku && sku.stock !== 0) page.setData({ selectedSkuId: sku.skuId, selectedSku: sku });
}
function activitySelection(activity, previousId) {
  const product =
    activity.products?.find((row) => row.skuId === previousId && row.stock !== 0) ||
    activity.products?.find((row) => row.stock !== 0) ||
    null;
  return { activity, selectedSkuId: product?.skuId || '', selectedSku: product };
}
module.exports = { activityPresentation, selectActivitySku, activitySelection };

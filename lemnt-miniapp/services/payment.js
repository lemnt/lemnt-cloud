const CHANNELS = Object.freeze({
  ALIPAY: '支付宝',
  WECHAT: '微信支付',
  WALLET: '钱包余额',
  SANDBOX: '沙箱',
});
const MONEY = /^\d+\.\d{2}$/;

function decodeChannels(value) {
  if (!Array.isArray(value)) throw new Error('支付渠道响应不合法');
  const seen = new Set();
  return value.map((item) => {
    if (!item || !Object.prototype.hasOwnProperty.call(CHANNELS, item.code))
      throw new Error('支付渠道响应不合法');
    if (seen.has(item.code)) throw new Error('支付渠道重复');
    seen.add(item.code);
    return {
      code: item.code,
      ...(typeof item.iconUrl === 'string' &&
      /^(https?:[/][/]|data:image[/]png;base64,)/i.test(item.iconUrl)
        ? { iconUrl: item.iconUrl }
        : {}),
      name: typeof item.name === 'string' && item.name.trim() ? item.name : CHANNELS[item.code],
    };
  });
}

function decodePrepay(value, orderNo) {
  if (
    !value ||
    typeof value.paymentNo !== 'string' ||
    !/^PAY[A-Z0-9]{4,37}$/.test(value.paymentNo) ||
    value.orderNo !== orderNo ||
    !Object.prototype.hasOwnProperty.call(CHANNELS, value.channel) ||
    typeof value.amount !== 'string' ||
    !MONEY.test(value.amount) ||
    !(
      value.payUrl === null ||
      value.payUrl === undefined ||
      (typeof value.payUrl === 'string' && /^https?:\/\//.test(value.payUrl))
    ) ||
    !value.params ||
    typeof value.params !== 'object' ||
    Array.isArray(value.params) ||
    Object.values(value.params).some((item) => typeof item !== 'string')
  ) {
    throw new Error('支付单响应不合法');
  }
  return {
    paymentNo: value.paymentNo,
    orderNo: value.orderNo,
    channel: value.channel,
    channelLabel: CHANNELS[value.channel],
    amount: value.amount,
    payUrl: value.payUrl || '',
    params: { ...value.params },
  };
}

/** 微信登录凭证，一次性用于服务端换取 openid，客户端不保存。 */
function loginCode() {
  return new Promise((resolve, reject) => {
    wx.login({
      success: (result) => {
        if (result && typeof result.code === 'string' && result.code) resolve(result.code);
        else reject(new Error('微信登录失败'));
      },
      fail: () => reject(new Error('微信登录失败')),
    });
  });
}

/** 调起微信收银台；用户取消或失败都不当作已支付。 */
function requestPayment(params) {
  return new Promise((resolve, reject) => {
    wx.requestPayment({
      ...params,
      success: () => resolve(),
      fail: () => reject(new Error('支付未完成')),
    });
  });
}

module.exports = { CHANNELS, decodeChannels, decodePrepay, loginCode, requestPayment };

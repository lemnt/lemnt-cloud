// 仅从已发布模板选择受控主题；不接受装修 JSON 中的任意 CSS、颜色或字号。
const config = require('../config');
const { createDiyClient } = require('./diy');

const THEMES = Object.freeze({
  blue: Object.freeze({
    primary: '#245de7',
    soft: '#edf3ff',
    accent: '#1e4ec6',
    surface: '#f5f7fa',
  }),
  teal: Object.freeze({
    primary: '#087e70',
    soft: '#e6f5f0',
    accent: '#06695e',
    surface: '#f3f7f6',
  }),
  slate: Object.freeze({
    primary: '#465e91',
    soft: '#eef1f8',
    accent: '#354b78',
    surface: '#f4f6fa',
  }),
});
const DEFAULT_THEME = 'blue';
function themeName(property) {
  const name = property && typeof property.theme === 'object' && property.theme?.preset;
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(THEMES, name)
    ? name
    : DEFAULT_THEME;
}
function themeData(name) {
  const theme = THEMES[Object.prototype.hasOwnProperty.call(THEMES, name) ? name : DEFAULT_THEME];
  return {
    themeName: theme === THEMES.teal ? 'teal' : theme === THEMES.slate ? 'slate' : 'blue',
    // 仅拼接上面内置受控常量，不将后台自由文本拼入样式。
    themeStyle:
      '--mall-primary:' +
      theme.primary +
      ';--mall-primary-soft:' +
      theme.soft +
      ';--mall-primary-dark:' +
      theme.accent +
      ';--mall-bg:' +
      theme.surface +
      ';',
    themePrimary: theme.primary,
  };
}
let cached = DEFAULT_THEME;
let validUntil = 0;
let pending;
function acceptPublishedTemplate(value) {
  cached = themeName(value?.property);
  validUntil = Date.now() + 30000;
  return cached;
}
function refreshTheme() {
  if (!config.memberApiReady || typeof wx === 'undefined' || typeof wx.request !== 'function')
    return Promise.resolve(DEFAULT_THEME);
  if (Date.now() < validUntil) return Promise.resolve(cached);
  if (pending) return pending;
  const client = createDiyClient({
    baseUrl: config.apiBaseUrl,
    ready: config.memberApiReady,
    request: (options) =>
      new Promise((resolve, reject) => wx.request({ ...options, success: resolve, fail: reject })),
  });
  pending = client
    .used()
    .then(acceptPublishedTemplate)
    .catch(() => cached)
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
function registerPage(definition) {
  const originalShow = definition.onShow;
  const originalHide = definition.onHide;
  const originalUnload = definition.onUnload;
  Page({
    ...definition,
    data: { ...definition.data, ...themeData(DEFAULT_THEME) },
    onShow(...args) {
      const epoch = (this.themeEpoch || 0) + 1;
      this.themeEpoch = epoch;
      // 首屏不依赖装修服务；失败保留默认或上一份已确认主题。
      this.setData(themeData(cached));
      void refreshTheme().then((name) => {
        if (this.themeEpoch === epoch) this.setData(themeData(name));
      });
      return originalShow?.apply(this, args);
    },
    onHide(...args) {
      this.themeEpoch = (this.themeEpoch || 0) + 1;
      return originalHide?.apply(this, args);
    },
    onUnload(...args) {
      this.themeEpoch = (this.themeEpoch || 0) + 1;
      return originalUnload?.apply(this, args);
    },
  });
}
module.exports = { themeName, themeData, acceptPublishedTemplate, refreshTheme, registerPage };

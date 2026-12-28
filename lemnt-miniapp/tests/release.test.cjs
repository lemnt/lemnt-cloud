const test = require('node:test');
const assert = require('node:assert/strict');
const { releaseConfig } = require('../scripts/build-release.cjs');
test('发布必须注入三个配置且只接受 HTTPS 公网域名', () => {
  const env = {
    MINIAPP_API_BASE_URL: 'https://gateway.shop.cn/api/',
    MINIAPP_PAYMENT_APP_KEY: 'lemnt-mall',
    MINIAPP_APP_ID: 'wxabcdef1234567890',
  };
  for (const key of Object.keys(env))
    assert.throws(() => releaseConfig({ ...env, [key]: '' }), new RegExp(key));
  for (const url of [
    'http://gateway.shop.cn',
    'https://127.0.0.1',
    'https://localhost',
    'https://api.example.com',
    'https://name:password@gateway.shop.cn',
  ])
    assert.throws(() => releaseConfig({ ...env, MINIAPP_API_BASE_URL: url }), /HTTPS/);
  assert.deepEqual(releaseConfig(env).config, {
    apiBaseUrl: 'https://gateway.shop.cn/api',
    paymentAppKey: 'lemnt-mall',
    memberApiReady: true,
  });
  assert.equal(require('../config').memberApiReady, false);
});

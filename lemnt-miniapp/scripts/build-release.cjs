const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

/** 仅注入公开标识。拒绝本地地址、占位配置和包含凭据的 URL。 */
function releaseConfig(env) {
  const raw = env.MINIAPP_API_BASE_URL;
  if (!URL.canParse(raw)) throw Error('请配置 MINIAPP_API_BASE_URL');
  const url = new URL(raw);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(url.hostname) ||
    /(^|\.)(localhost|local|test|invalid|example|example\.(org|net|com))$/.test(url.hostname)
  )
    throw Error('MINIAPP_API_BASE_URL 必须为正式 HTTPS 网关域名');
  const paymentAppKey = env.MINIAPP_PAYMENT_APP_KEY;
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(paymentAppKey || ''))
    throw Error('请配置 MINIAPP_PAYMENT_APP_KEY');
  const appid = env.MINIAPP_APP_ID;
  if (!/^wx[0-9a-f]{16}$/.test(appid || '') || appid === 'wx0000000000000000')
    throw Error('请配置 MINIAPP_APP_ID');
  return {
    appid,
    config: { apiBaseUrl: url.href.replace(/\/$/, ''), paymentAppKey, memberApiReady: true },
  };
}

if (require.main === module) {
  const { appid, config } = releaseConfig(process.env);
  const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'lemnt-miniapp-'));
  for (const item of [
    'app.js',
    'app.json',
    'app.wxss',
    'assets',
    'components',
    'pages',
    'services',
    'templates',
  ])
    fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });
  const project = require('../project.config.json');
  project.appid = appid;
  project.setting.urlCheck = true;
  fs.writeFileSync(path.join(out, 'project.config.json'), JSON.stringify(project, null, 2));
  fs.writeFileSync(
    path.join(out, 'config.js'),
    'module.exports = ' + JSON.stringify(config) + ';\n',
  );
  console.log(out);
}
module.exports = { releaseConfig };

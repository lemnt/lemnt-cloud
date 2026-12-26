export const MAX_DIY_COMPONENTS = 100;
export const MAX_DIY_PROPERTY_LENGTH = 60000;

export const DIY_BASIC_COMPONENT_TYPES = [
  'Carousel',
  'ImageBar',
  'TitleBar',
  'NoticeBar',
  'MenuGrid',
  'Divider',
] as const;
export const DIY_BUSINESS_COMPONENT_TYPES = [
  'ProductList',
  'CategoryGrid',
  'CouponList',
  'SeckillList',
  'CombinationList',
] as const;

export type DiyBasicComponentType = (typeof DIY_BASIC_COMPONENT_TYPES)[number];
export type DiyBusinessComponentType = (typeof DIY_BUSINESS_COMPONENT_TYPES)[number];
export type DiyKnownComponentType = DiyBasicComponentType | DiyBusinessComponentType;
export type DiyRecord = Record<string, unknown>;
export interface DiyComponent extends DiyRecord {
  id: string;
  key: string;
  property: unknown;
}
export interface DiyDocument extends DiyRecord {
  components: DiyComponent[];
}

export const DIY_COMPONENT_LABELS: Record<DiyKnownComponentType, string> = {
  Carousel: '轮播图',
  ImageBar: '图片导航',
  TitleBar: '标题栏',
  NoticeBar: '公告栏',
  MenuGrid: '宫格导航',
  Divider: '分割线',
  ProductList: '商品列表',
  CategoryGrid: '商品分类',
  CouponList: '优惠券列表',
  SeckillList: '秒杀活动',
  CombinationList: '拼团活动',
};

export function isDiyRecord(value: unknown): value is DiyRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isDiyBusinessType(id: string): id is DiyBusinessComponentType {
  return (DIY_BUSINESS_COMPONENT_TYPES as readonly string[]).includes(id);
}
export function isKnownDiyType(id: string): id is DiyKnownComponentType {
  return (DIY_BASIC_COMPONENT_TYPES as readonly string[]).includes(id) || isDiyBusinessType(id);
}
export function diyComponentLabel(id: string) {
  return isKnownDiyType(id) ? DIY_COMPONENT_LABELS[id] : `未知组件：${id}`;
}
export function diyString(value: unknown) {
  return typeof value === 'string' ? value : '';
}
export function isDiyId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[1-9]\d{0,18}$/.test(value) &&
    BigInt(value) <= 9223372036854775807n
  );
}

/** 旧 property 可能无组件数组或无实例 key；补 key 不改写业务字段，异常结构不静默覆盖。 */
export function parseDiyProperty(raw: string): DiyDocument {
  const parsed: unknown = JSON.parse(raw);
  const root = Array.isArray(parsed) ? { components: parsed } : parsed;
  if (!isDiyRecord(root)) throw new Error('页面属性应为 JSON 对象');
  const source = root.components === undefined ? [] : root.components;
  if (!Array.isArray(source)) throw new Error('旧页面的 components 不是数组，不能无损转换');
  const reserved = new Set(
    source.flatMap((row) =>
      isDiyRecord(row) && typeof row.key === 'string' && row.key.trim() ? [row.key] : [],
    ),
  );
  const used = new Set<string>();
  const components = source.map((row: unknown, index): DiyComponent => {
    if (!isDiyRecord(row) || typeof row.id !== 'string' || !row.id.trim())
      throw new Error(`第 ${index + 1} 个旧组件结构无法识别，不能无损转换`);
    let key = typeof row.key === 'string' && row.key.trim() && !used.has(row.key) ? row.key : '';
    if (!key) {
      const prefix = `legacy-${index + 1}`;
      key = prefix;
      let suffix = 0;
      while (reserved.has(key) || used.has(key)) key = `${prefix}-${++suffix}`;
    }
    used.add(key);
    return { ...row, id: row.id, key, property: row.property === undefined ? {} : row.property };
  });
  return { ...root, components };
}

export function serializeDiyDocument(document: DiyDocument): string {
  return JSON.stringify(document);
}

function newKey(document: DiyDocument) {
  const keys = new Set(document.components.map((component) => component.key));
  const prefix = `component-${Date.now().toString(36)}`;
  let suffix = 0;
  let key = prefix;
  while (keys.has(key)) key = `${prefix}-${++suffix}`;
  return key;
}

export function appendDiyComponent(
  document: DiyDocument,
  type: DiyKnownComponentType,
): DiyDocument {
  if (document.components.length >= MAX_DIY_COMPONENTS) return document;
  const propertyByType: Record<DiyKnownComponentType, DiyRecord> = {
    Carousel: { items: [{ type: 'img', imgUrl: '', url: '' }] },
    ImageBar: { imgUrl: '', url: '' },
    TitleBar: { title: '', description: '' },
    NoticeBar: { contents: [{ text: '', url: '' }] },
    MenuGrid: { list: [{ iconUrl: '', title: '', url: '' }] },
    Divider: {},
    ProductList: { ids: [] },
    CategoryGrid: { ids: [] },
    CouponList: { ids: [] },
    SeckillList: { ids: [] },
    CombinationList: { ids: [] },
  };
  return {
    ...document,
    components: [
      ...document.components,
      { id: type, key: newKey(document), property: propertyByType[type] },
    ],
  };
}

export function copyDiyComponent(document: DiyDocument, key: string): DiyDocument {
  const index = document.components.findIndex((component) => component.key === key);
  if (index < 0 || document.components.length >= MAX_DIY_COMPONENTS) return document;
  const copy = structuredClone(document.components[index]);
  copy.key = newKey(document);
  const components = [...document.components];
  components.splice(index + 1, 0, copy);
  return { ...document, components };
}

export function moveDiyComponent(
  document: DiyDocument,
  key: string,
  targetKey: string,
): DiyDocument {
  const from = document.components.findIndex((component) => component.key === key);
  const to = document.components.findIndex((component) => component.key === targetKey);
  if (from < 0 || to < 0 || from === to) return document;
  const components = [...document.components];
  const [component] = components.splice(from, 1);
  components.splice(to, 0, component);
  return { ...document, components };
}

export function removeDiyComponent(document: DiyDocument, key: string): DiyDocument {
  if (!document.components.some((component) => component.key === key)) return document;
  return {
    ...document,
    components: document.components.filter((component) => component.key !== key),
  };
}

export function updateDiyProperty(
  document: DiyDocument,
  key: string,
  property: DiyRecord,
): DiyDocument {
  return {
    ...document,
    components: document.components.map((component) =>
      component.key === key ? { ...component, property } : component,
    ),
  };
}

export interface DiyHistory {
  past: DiyDocument[];
  present: DiyDocument;
  future: DiyDocument[];
}

export function commitDiyHistory(history: DiyHistory, next: DiyDocument): DiyHistory {
  if (serializeDiyDocument(history.present) === serializeDiyDocument(next)) return history;
  return { past: [...history.past, history.present].slice(-50), present: next, future: [] };
}
export function undoDiyHistory(history: DiyHistory): DiyHistory {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}
export function redoDiyHistory(history: DiyHistory): DiyHistory {
  if (!history.future.length) return history;
  const [next, ...future] = history.future;
  return { past: [...history.past, history.present], present: next, future };
}

// 与小程序 services/diyRender.js 的可导航页面白名单保持一致。
const DIY_ALLOWED_PAGES = new Set([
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

function containsControl(value: string) {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127;
  });
}

function safeHttpUrl(value: unknown, secure: boolean): value is string {
  if (
    typeof value !== 'string' ||
    value.length > 2048 ||
    !(secure ? /^https:\/\// : /^https?:\/\//).test(value) ||
    !/^https?:\/\/[a-zA-Z0-9.-]+(?::\d{1,5})?(?:[/?#][^\s\\]*)?$/.test(value) ||
    /[\s\\]/.test(value) ||
    containsControl(value)
  )
    return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function safeDiyImageUrl(value: unknown): value is string {
  return safeHttpUrl(value, true);
}

function internalPage(value: unknown) {
  if (
    typeof value !== 'string' ||
    value.length > 2048 ||
    /[\s\\]/.test(value) ||
    containsControl(value)
  )
    return undefined;
  const match = /^\/pages\/([a-z-]+)\/index(\?[^#]*)?$/.exec(value);
  if (!match) return undefined;
  try {
    const query = decodeURIComponent(match[2] || '');
    if (query.includes(String.fromCharCode(92)) || containsControl(query)) return undefined;
    return match[1];
  } catch {
    return undefined;
  }
}

export function safeDiyLink(value: unknown): value is string {
  if (safeDiyImageUrl(value)) return true;
  const page = internalPage(value);
  return page !== undefined && DIY_ALLOWED_PAGES.has(page);
}

export interface DiyValidation {
  errors: string[];
  warnings: string[];
}

/** 草稿可保留未填写内容/未知历史组件；发布前必须完成配置且所有组件确实受支持。 */
export function validateDiyDocument(
  document: DiyDocument,
  mode: 'draft' | 'publish' = 'draft',
): DiyValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const pending = mode === 'publish' ? errors : warnings;
  if (document.components.length > MAX_DIY_COMPONENTS) errors.push('组件数量不能超过100个');
  if (serializeDiyDocument(document).length > MAX_DIY_PROPERTY_LENGTH)
    errors.push('页面属性不能超过60000字');
  const keys = new Set<string>();
  for (const [index, component] of document.components.entries()) {
    const prefix = `第${index + 1}个${diyComponentLabel(component.id)}`;
    const error = (message: string) => errors.push(`${prefix}：${message}`);
    const incomplete = (message: string) => pending.push(`${prefix}：${message}`);
    if (!component.key.trim() || keys.has(component.key)) error('实例编号必须唯一且非空');
    keys.add(component.key);
    if (!isKnownDiyType(component.id)) {
      incomplete('暂不支持此组件，原属性已保留');
      continue;
    }
    const data = component.property;
    if (!isDiyRecord(data)) {
      error('旧属性不是对象，原始数据已保留，请删除或修复本组件');
      continue;
    }
    const textField = (value: unknown, label: string, required = false) => {
      if (value == null || value === '') {
        if (required) incomplete(`请填写${label}`);
      } else if (typeof value !== 'string') error(`${label}必须为文本`);
      else if (value.length > 500) error(`${label}不能超过500字`);
      else if (required && !value.trim()) incomplete(`请填写${label}`);
    };
    const urlField = (value: unknown, label: string, image = false, required = false) => {
      if (value == null || value === '') {
        if (required) incomplete(`请填写${label}`);
      } else if (!(image ? safeDiyImageUrl(value) : safeDiyLink(value))) {
        if (safeHttpUrl(value, false) || (!image && internalPage(value) !== undefined))
          incomplete(`${label}是旧版非HTTPS或不支持的站内地址，发布前需替换`);
        else
          error(
            `${label}必须为合法安全${image ? 'HTTPS图片地址' : '链接（白名单内小程序页面或 HTTPS）'}`,
          );
      }
    };
    const items = (
      value: unknown,
      label: string,
      each: (item: DiyRecord, position: number) => void,
    ) => {
      if (value == null || (Array.isArray(value) && value.length === 0)) {
        incomplete(`请添加${label}`);
      } else if (!Array.isArray(value)) error(`${label}必须为数组`);
      else {
        if (value.length > 100) error(`${label}不能超过100项`);
        value.forEach((item, index) => {
          if (!isDiyRecord(item)) error(`${label}第${index + 1}项必须为对象`);
          else each(item, index + 1);
        });
      }
    };
    if (component.id === 'Carousel') {
      items(data.items, '轮播项', (item, i) => {
        if (item.type === 'video') {
          incomplete(`轮播项${i}是旧视频配置，暂不支持播放，已保留原数据`);
          return;
        }
        urlField(item.imgUrl, `轮播项${i}图片`, true, true);
        urlField(item.url, `轮播项${i}跳转链接`);
      });
    } else if (component.id === 'ImageBar') {
      urlField(data.imgUrl, '图片地址', true, true);
      urlField(data.url, '跳转链接');
    } else if (component.id === 'TitleBar') {
      textField(data.title, '标题', true);
      textField(data.description, '副标题');
    } else if (component.id === 'NoticeBar') {
      items(data.contents, '公告', (item, i) => {
        textField(item.text, `公告${i}文字`, true);
        urlField(item.url, `公告${i}跳转链接`);
      });
    } else if (component.id === 'MenuGrid') {
      items(data.list, '导航项', (item, i) => {
        textField(item.title, `导航项${i}标题`, true);
        urlField(item.iconUrl, `导航项${i}图标`, true);
        urlField(item.url, `导航项${i}跳转链接`, false, true);
      });
    } else if (isDiyBusinessType(component.id)) {
      if (data.ids == null || (Array.isArray(data.ids) && data.ids.length === 0))
        incomplete('请选择数据');
      else if (
        !Array.isArray(data.ids) ||
        !data.ids.every(isDiyId) ||
        new Set(data.ids).size !== data.ids.length ||
        data.ids.length > 20
      )
        error('数据编号须为不重复的正Long字符串，最多20个');
    }
  }
  return { errors, warnings };
}

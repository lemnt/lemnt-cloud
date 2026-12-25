/** 仅当前登录会话的内存：不写 localStorage、sessionStorage 或敏感筛选到 URL。 */
const MAX_SCOPES = 120;
const MAX_SLOTS = 32;
const scopes = new Map<string, Map<string, unknown>>();
let epoch = 0;

export interface ListContextScope {
  readonly id: string;
  readonly epoch: number;
}

export function listContextEpoch() {
  return epoch;
}

/** 登录/退出、更换用户或授权变化时清空；旧页面的异步回调不得写回新会话。 */
export function clearListContexts() {
  scopes.clear();
  epoch += 1;
}

export function createListContextScope(
  userId: number | string | undefined,
  pathname: string,
  namespace = '',
  generation = epoch,
): ListContextScope | undefined {
  if (userId == null || !pathname.startsWith('/') || pathname.startsWith('//')) return undefined;
  return { id: JSON.stringify([userId, pathname, namespace]), epoch: generation };
}

export function readListContext<T>(
  scope: ListContextScope | undefined,
  slot: string,
): { value: T } | undefined {
  if (!scope || scope.epoch !== epoch) return undefined;
  const values = scopes.get(scope.id);
  if (!values?.has(slot)) return undefined;
  return { value: values.get(slot) as T };
}

export function writeListContext<T>(scope: ListContextScope | undefined, slot: string, value: T) {
  if (!scope || scope.epoch !== epoch) return;
  const values = scopes.get(scope.id) ?? new Map<string, unknown>();
  values.delete(slot);
  values.set(slot, value);
  if (values.size > MAX_SLOTS) values.delete(values.keys().next().value!);
  scopes.delete(scope.id);
  scopes.set(scope.id, values);
  if (scopes.size > MAX_SCOPES) scopes.delete(scopes.keys().next().value!);
}

/** 只恢复已有授权菜单的内部查询串；未知菜单由调用者沿用自己的返回 URL。 */
export function rememberListLocation(
  userId: number | string | undefined,
  pathname: string,
  search: string,
  hash = '',
) {
  if ((search && !search.startsWith('?')) || (hash && !hash.startsWith('#'))) return;
  writeListContext(createListContextScope(userId, pathname), 'location', { search, hash });
}

export function rememberedListUrl(userId: number | string | undefined, pathname: string) {
  const location = readListContext<{ search: string; hash: string }>(
    createListContextScope(userId, pathname),
    'location',
  )?.value;
  return pathname + (location?.search ?? '') + (location?.hash ?? '');
}

export function withListSearch(path: string, updates: Record<string, string>) {
  const hashIndex = path.indexOf('#');
  const hash = hashIndex < 0 ? '' : path.slice(hashIndex);
  const withoutHash = hashIndex < 0 ? path : path.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf('?');
  const pathname = queryIndex < 0 ? withoutHash : withoutHash.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex < 0 ? '' : withoutHash.slice(queryIndex));
  Object.entries(updates).forEach(([key, value]) => params.set(key, value));
  return pathname + (params.size ? '?' + params.toString() : '') + hash;
}

/** 只有真实的成功查询总量才能用于纠正失效分页。 */
export function lastValidPage(total: unknown, pageSize: unknown): number | undefined {
  return typeof total === 'number' &&
    Number.isSafeInteger(total) &&
    total >= 0 &&
    typeof pageSize === 'number' &&
    Number.isSafeInteger(pageSize) &&
    pageSize > 0
    ? Math.max(1, Math.ceil(total / pageSize))
    : undefined;
}

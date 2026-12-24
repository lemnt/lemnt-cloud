import { getCategoryList, getSpuList } from '../catalog/api/catalogApi';
import { canEditCouponScope, type CouponScopeAccess } from './couponTemplateForm';

interface CouponScopeOptionRequest {
  scope?: string;
  selected?: string;
  keyWords?: string;
}

export function selectedCouponScopeOptions(ids: readonly string[]) {
  return ids.map((id) => ({ label: `已选编号 ${id}`, value: id }));
}

/** 搜索参数包含当前范围，避免 ProForm 复用另一个范围的请求结果。 */
export async function loadCouponScopeOptions(
  params: CouponScopeOptionRequest,
  access: CouponScopeAccess,
) {
  const { scope, keyWords } = params;
  const selected = selectedCouponScopeOptions(params.selected?.split(',').filter(Boolean) ?? []);
  if (scope !== 'SPU_IDS' && scope !== 'CATEGORY_IDS') return [];
  if (!canEditCouponScope(scope, access)) return selected;
  const rows =
    scope === 'CATEGORY_IDS'
      ? await getCategoryList()
      : (await getSpuList({ name: keyWords, pageNum: 1, pageSize: 100 })).data;
  const options = rows.map((row) => ({ label: row.name, value: row.id }));
  // 分页搜索未返回的已选编号仍应保留，不能因首屏数据缺失而丢关联。
  return [
    ...options,
    ...selected.filter((option) => !options.some((item) => item.value === option.value)),
  ];
}

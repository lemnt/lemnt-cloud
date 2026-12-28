/** 运费模板统一决定所有区域的计费方式和单位。 */
export const MODES: Record<number, { label: string; unit: string }> = {
  1: { label: '按件', unit: '件' },
  2: { label: '按重量（kg）', unit: 'kg' },
  3: { label: '按体积（m³）', unit: 'm³' },
};

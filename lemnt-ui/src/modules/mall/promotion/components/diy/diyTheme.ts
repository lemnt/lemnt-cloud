/** 模板级主题只允许预设；发布沿用已有模板快照，不覆盖页面组件。 */
export const DIY_THEME_PRESETS = [
  { value: 'blue', label: 'LEMNT 品牌蓝', color: '#245de7' },
  { value: 'teal', label: '清新青绿', color: '#087e70' },
  { value: 'slate', label: '静谧蓝灰', color: '#465e91' },
] as const;
export type DiyThemePreset = (typeof DIY_THEME_PRESETS)[number]['value'];
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function root(raw: string) {
  const value: unknown = JSON.parse(raw);
  if (!record(value)) throw Error('全局属性必须是 JSON 对象');
  return value;
}
export function readDiyTheme(raw: string): DiyThemePreset | undefined {
  try {
    const value = root(raw);
    const preset = record(value.theme) ? value.theme.preset : undefined;
    return DIY_THEME_PRESETS.find((entry) => entry.value === preset)?.value ?? 'blue';
  } catch {
    return undefined;
  }
}
export function setDiyTheme(raw: string, preset: DiyThemePreset): string {
  if (!DIY_THEME_PRESETS.some((entry) => entry.value === preset)) throw Error('主题预设不合法');
  const value = root(raw);
  return JSON.stringify(
    { ...value, theme: { ...(record(value.theme) ? value.theme : {}), preset } },
    null,
    2,
  );
}

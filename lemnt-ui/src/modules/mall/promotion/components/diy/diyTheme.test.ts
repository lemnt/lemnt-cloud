import { describe, expect, it } from 'vitest';
import { readDiyTheme, setDiyTheme } from './diyTheme';

describe('装修全局主题', () => {
  it('没有主题的老模板采用默认蓝色，非法原始 JSON 不允许覆盖', () => {
    expect(readDiyTheme('{}')).toBe('blue');
    expect(readDiyTheme('{"theme":{"preset":"unknown"}}')).toBe('blue');
    expect(readDiyTheme('{')).toBeUndefined();
    expect(() => setDiyTheme('[]', 'blue')).toThrow();
  });
  it('仅覆盖预设，保留原模板属性和其他主题字段', () => {
    const value = JSON.parse(setDiyTheme('{"legacy":1,"theme":{"name":"旧主题"}}', 'teal'));
    expect(value).toEqual({ legacy: 1, theme: { name: '旧主题', preset: 'teal' } });
    expect(readDiyTheme(JSON.stringify(value))).toBe('teal');
  });
});

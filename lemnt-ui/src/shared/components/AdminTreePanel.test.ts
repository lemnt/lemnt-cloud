import { describe, expect, it } from 'vitest';
import { filterAdminTree, mapAdminTree, adminTreeLevels } from './AdminTreePanel';

describe('真实树导航', () => {
  interface Row {
    id: string;
    name: string;
    children?: Row[];
  }
  const rows: Row[] = [
    { id: '9007199254740993', name: '父', children: [{ id: '9007199254740994', name: '子' }] },
  ];
  it('选中父节点保留完整后代；选中子节点只显示该子树', () => {
    expect(filterAdminTree(rows, rows[0].id, (row) => row.id)).toEqual(rows);
    expect(filterAdminTree(rows, rows[0].children![0].id, (row) => row.id)).toEqual(
      rows[0].children,
    );
    expect(filterAdminTree(rows, 'missing', (row) => row.id)).toEqual([]);
    expect(rows[0].children).toHaveLength(1);
  });
  it('原始分类层级不会因选中子树而变成根层级', () => {
    const levels = adminTreeLevels(rows, (row) => row.id);
    expect(levels.get(rows[0].id)).toBe(1);
    expect(levels.get(rows[0].children![0].id)).toBe(2);
    expect(levels.get('missing')).toBeUndefined();
  });
  it('不丢失长整型编号或提供不在数据内的节点', () => {
    expect(
      mapAdminTree(
        rows,
        (row) => row.id,
        (row) => row.name,
      )[0].children?.[0].key,
    ).toBe('9007199254740994');
  });
});

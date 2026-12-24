import { useMemo, useState } from 'react';
import { Card, Input, Tree, Typography } from 'antd';
import type { ReactNode } from 'react';
import styles from './adminTreePanel.module.css';

export interface AdminTreeNode {
  key: string;
  title: string;
  children?: AdminTreeNode[];
}

export function filterAdminTree<T extends { children?: T[] }>(
  rows: T[],
  selected: string | undefined,
  key: (row: T) => string,
): T[] {
  if (!selected) return rows;
  for (const row of rows) {
    if (key(row) === selected) return [row];
    const nested = filterAdminTree(row.children ?? [], selected, key);
    if (nested.length) return nested;
  }
  return [];
}

/** 层级以完整树为准，筛选子树后仍保留原始层级。 */
export function adminTreeLevels<T extends { children?: T[] }>(
  rows: T[],
  key: (row: T) => string,
): Map<string, number> {
  const levels = new Map<string, number>();
  function visit(nodes: T[], depth: number) {
    for (const node of nodes) {
      levels.set(key(node), depth);
      visit(node.children ?? [], depth + 1);
    }
  }
  visit(rows, 1);
  return levels;
}

export function mapAdminTree<T extends { children?: T[] }>(
  rows: T[],
  key: (row: T) => string,
  title: (row: T) => string,
): AdminTreeNode[] {
  return rows.map((row) => ({
    key: key(row),
    title: title(row),
    children: mapAdminTree(row.children ?? [], key, title),
  }));
}

function searchTree(nodes: AdminTreeNode[], term: string): AdminTreeNode[] {
  if (!term) return nodes;
  return nodes.flatMap((node) => {
    if (node.title.toLocaleLowerCase().includes(term) || node.key.includes(term)) return [node];
    const children = searchTree(node.children ?? [], term);
    return children.length ? [{ ...node, children }] : [];
  });
}

/** 树只使用当前权限范围内真实数据；筛选结果不引入新实体或写操作。 */
export function AdminTreePanel({
  title,
  nodes,
  selected,
  onSelect,
  children,
  loading,
}: {
  title: string;
  nodes: AdminTreeNode[];
  selected?: string;
  onSelect: (key?: string) => void;
  children: ReactNode;
  loading?: boolean;
}) {
  const [keyword, setKeyword] = useState('');
  const filtered = useMemo(
    () => searchTree(nodes, keyword.trim().toLocaleLowerCase()),
    [nodes, keyword],
  );
  const keys = useMemo(() => {
    const collect = (items: AdminTreeNode[]): string[] =>
      items.flatMap((x) => [x.key, ...collect(x.children ?? [])]);
    return collect(filtered);
  }, [filtered]);
  return (
    <div className={styles.layout}>
      <Card size="small" title={title} loading={loading} className={styles.tree}>
        <Input.Search
          placeholder="搜索节点名称或编号"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          allowClear
        />
        <button
          className={`${styles.all} ${!selected ? styles.active : ''}`}
          type="button"
          onClick={() => onSelect(undefined)}
        >
          全部
        </button>
        {filtered.length ? (
          <Tree
            blockNode
            showLine
            treeData={filtered}
            selectedKeys={selected ? [selected] : []}
            onSelect={(selectedKeys) =>
              onSelect(selectedKeys.length ? String(selectedKeys[0]) : undefined)
            }
            {...(keyword.trim() ? { expandedKeys: keys } : { defaultExpandAll: true })}
            key={keyword.trim() ? 'search' : 'tree'}
          />
        ) : (
          <Typography.Text type="secondary">暂无匹配节点</Typography.Text>
        )}
      </Card>
      <div className={styles.content}>{children}</div>
    </div>
  );
}

import { Tabs } from 'antd';
import type { TabsProps } from 'antd';
import type { ReactNode } from 'react';
import styles from './adminDetailTabs.module.css';

/** 详情分组首次进入才挂载，已访问组保留分页/输入状态；业务可控 activeKey 控制查询。 */
export function AdminDetailTabs({ items, ...props }: TabsProps) {
  return (
    <Tabs
      {...props}
      items={items}
      className={[styles.tabs, props.className].filter(Boolean).join(' ')}
    />
  );
}

/** 多个详情区域共用 16px 间距，不依赖 DOM 兄弟选择器或 Space 的包装结构。 */
export function AdminDetailStack({
  children,
  columns = 1,
}: {
  children: ReactNode;
  columns?: 1 | 2;
}) {
  return (
    <div className={[styles.stack, columns === 2 && styles.grid].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}

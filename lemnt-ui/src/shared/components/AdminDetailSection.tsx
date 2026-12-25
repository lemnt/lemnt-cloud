import { ProCard } from '@ant-design/pro-components';
import { Descriptions, type DescriptionsProps } from 'antd';
import type { ReactNode } from 'react';
import styles from './adminDetailSection.module.css';

const PAGE_COLUMNS: DescriptionsProps['column'] = {
  xs: 1,
  sm: 1,
  md: 2,
  lg: 2,
  xl: 3,
  xxl: 3,
};

const DRAWER_COLUMNS: DescriptionsProps['column'] = {
  xs: 1,
  sm: 1,
  md: 2,
  lg: 2,
  xl: 2,
  xxl: 2,
};

interface AdminDetailSectionProps {
  title: ReactNode;
  items?: DescriptionsProps['items'];
  children?: ReactNode;
  extra?: ReactNode;
  /** Narrower drawer surfaces need at most two fields per row. */
  compact?: boolean;
}

/** Read-only data uses semantic descriptions rather than disabled input controls. */
export function AdminDetailSection({
  title,
  items,
  children,
  extra,
  compact = false,
}: AdminDetailSectionProps) {
  return (
    <section className={styles.section} aria-label={typeof title === 'string' ? title : undefined}>
      <ProCard title={title} extra={extra} size="small" variant="outlined" headerBordered>
        {items && (
          <Descriptions
            size="small"
            layout="vertical"
            colon={false}
            column={compact ? DRAWER_COLUMNS : PAGE_COLUMNS}
            items={items.map((item) => ({
              ...item,
              children: item.children == null || item.children === '' ? '—' : item.children,
            }))}
          />
        )}
        {children && <div className={items?.length ? styles.extra : undefined}>{children}</div>}
      </ProCard>
    </section>
  );
}

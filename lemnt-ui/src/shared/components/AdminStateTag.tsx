import type { ReactNode } from 'react';
import styles from './adminStateTag.module.css';

type StateTone = 'success' | 'warning' | 'error' | 'processing' | 'default';

export function AdminStateTag({
  children,
  tone = 'default',
}: {
  children: ReactNode;
  tone?: StateTone;
}) {
  return (
    <span className={`${styles.tag} ${styles[tone]}`}>
      <span className={styles.dot} aria-hidden="true" />
      {children}
    </span>
  );
}

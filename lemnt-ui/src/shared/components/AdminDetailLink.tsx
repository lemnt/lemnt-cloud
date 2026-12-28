import type { ReactNode } from 'react';
import styles from './adminDetailLink.module.css';

interface AdminDetailLinkProps {
  /** 实际名称、标题或主业务编号。没有名称时不要伪造名称。 */
  value: string | number | null | undefined;
  /** 只有业务页确认具有原详情权限时才传入回调。 */
  onDetail?: () => void;
  disabled?: boolean;
  multiline?: boolean;
  /** 需要完整核对的业务编号允许自然换行。 */
  wrap?: boolean;
  children?: ReactNode;
}

/** 可用键盘打开详情；无权限时呈现普通文字而非失效链接。 */
export function AdminDetailLink({
  value,
  onDetail,
  disabled,
  multiline,
  wrap,
  children,
}: AdminDetailLinkProps) {
  const label = value == null || value === '' ? '—' : String(value);
  const content = children ?? label;
  if (!onDetail) return <>{content}</>;
  return (
    <button
      type="button"
      className={[styles.link, multiline && styles.multiline, wrap && styles.wrap]
        .filter(Boolean)
        .join(' ')}
      title={label}
      aria-label={`查看详情：${label}`}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        if (!disabled) onDetail();
      }}
    >
      {content}
    </button>
  );
}

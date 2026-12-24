import { Image, Tooltip, Typography } from 'antd';
import { PictureOutlined } from '@ant-design/icons';
import type { ReactNode } from 'react';
import styles from './adminEntityCell.module.css';

interface AdminEntityCellProps {
  title: string;
  description?: ReactNode;
  image?: string | null;
  compact?: boolean;
}

/** Compact name + metadata with full text available on hover; never fabricate thumbnails. */
export function AdminEntityCell({ title, description, image, compact }: AdminEntityCellProps) {
  const isImage = image && /^https?:\/\/[^\s]+$/i.test(image);
  return (
    <div className={styles.entity}>
      {image !== undefined && (
        <span className={compact ? styles.compactThumb : styles.thumb}>
          {isImage ? (
            <Image src={image} alt={title} preview={false} className={styles.image} />
          ) : (
            <PictureOutlined aria-label="未配置图片" />
          )}
        </span>
      )}
      <div className={styles.text}>
        <Typography.Text strong ellipsis={{ tooltip: title }} className={styles.title}>
          {title}
        </Typography.Text>
        {description != null && (
          <Tooltip title={description}>
            <Typography.Text type="secondary" className={styles.description}>
              {description}
            </Typography.Text>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

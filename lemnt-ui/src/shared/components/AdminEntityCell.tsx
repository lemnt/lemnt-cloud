import { AdminDetailLink } from './AdminDetailLink';
import { Image, Tooltip, Typography } from 'antd';
import { PictureOutlined, UserOutlined } from '@ant-design/icons';
import { isValidElement, type ReactNode } from 'react';
import styles from './adminEntityCell.module.css';

interface AdminEntityCellProps {
  title: string;
  description?: ReactNode;
  image?: string | null;
  compact?: boolean;
  multiline?: boolean;
  avatar?: boolean;
  onDetail?: () => void;
  detailDisabled?: boolean;
}

/** Compact name + metadata with full text available on hover; never fabricate thumbnails. */
export function AdminEntityCell({
  title,
  description,
  image,
  compact,
  multiline,
  avatar,
  onDetail,
  detailDisabled,
}: AdminEntityCellProps) {
  const isImage = image && /^https?:\/\/[^\s]+$/i.test(image);
  return (
    <div className={styles.entity}>
      {image !== undefined && (
        <span
          className={[compact ? styles.compactThumb : styles.thumb, avatar && styles.avatar]
            .filter(Boolean)
            .join(' ')}
        >
          {isImage ? (
            <Image src={image} alt={title} preview={false} className={styles.image} />
          ) : avatar ? (
            <UserOutlined aria-label="未配置头像" />
          ) : (
            <PictureOutlined aria-label="未配置图片" />
          )}
        </span>
      )}
      <div className={styles.text}>
        {onDetail ? (
          <AdminDetailLink
            value={title}
            onDetail={onDetail}
            disabled={detailDisabled}
            multiline={multiline}
          />
        ) : multiline ? (
          <Tooltip title={title}>
            <Typography.Text strong className={styles.multilineTitle}>
              {title}
            </Typography.Text>
          </Tooltip>
        ) : (
          <Typography.Text strong ellipsis={{ tooltip: title }} className={styles.title}>
            {title}
          </Typography.Text>
        )}
        {description != null && (
          <Tooltip
            title={
              isValidElement(description) && description.type === AdminDetailLink
                ? null
                : description
            }
          >
            <Typography.Text type="secondary" className={styles.description}>
              {description}
            </Typography.Text>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

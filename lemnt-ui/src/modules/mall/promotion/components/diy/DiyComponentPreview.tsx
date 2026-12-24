import { useState } from 'react';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import {
  diyComponentLabel,
  diyString,
  isDiyBusinessType,
  isDiyRecord,
  isKnownDiyType,
  safeDiyImageUrl,
} from './diyDocument';
import type { DiyComponent } from './diyDocument';
import styles from './diyDesigner.module.css';

function PreviewImage({ src, alt, className }: { src: unknown; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const image = diyString(src);
  if (!safeDiyImageUrl(image) || failed)
    return (
      <div className={`${styles.imagePlaceholder} ${className ?? ''}`}>
        {image ? '图片不可预览' : alt}
      </div>
    );
  return (
    <img
      src={image}
      alt={alt}
      className={className}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

function CarouselPreview({ items }: { items: unknown }) {
  const rows = Array.isArray(items)
    ? items.filter((row) => isDiyRecord(row) && row.type !== 'video').filter(isDiyRecord)
    : [];
  const [index, setIndex] = useState(0);
  const current = Math.min(index, Math.max(rows.length - 1, 0));
  return (
    <div className={styles.carousel}>
      <PreviewImage
        key={diyString(rows[current]?.imgUrl)}
        src={rows[current]?.imgUrl}
        alt="轮播图"
        className={styles.carouselImage}
      />
      {rows.length > 1 && (
        <div className={styles.carouselControls}>
          <Button
            type="text"
            size="small"
            aria-label="上一张轮播图"
            icon={<LeftOutlined />}
            onClick={(event) => {
              event.stopPropagation();
              setIndex((current + rows.length - 1) % rows.length);
            }}
          />
          <span>
            {current + 1}/{rows.length}
          </span>
          <Button
            type="text"
            size="small"
            aria-label="下一张轮播图"
            icon={<RightOutlined />}
            onClick={(event) => {
              event.stopPropagation();
              setIndex((current + 1) % rows.length);
            }}
          />
        </div>
      )}
    </div>
  );
}

export function DiyComponentPreview({ component }: { component: DiyComponent }) {
  const data = component.property;
  if (!isKnownDiyType(component.id) || !isDiyRecord(data))
    return (
      <div className={styles.unsupported}>
        {diyComponentLabel(component.id)} · 暂不支持预览，原数据保留
      </div>
    );
  if (component.id === 'Carousel') return <CarouselPreview items={data.items} />;
  if (component.id === 'ImageBar')
    return (
      <PreviewImage
        key={diyString(data.imgUrl)}
        src={data.imgUrl}
        alt="图片导航"
        className={styles.imageBar}
      />
    );
  if (component.id === 'TitleBar')
    return (
      <div className={styles.titleBar}>
        <strong>{diyString(data.title) || '请填写标题'}</strong>
        {diyString(data.description) && <div>{diyString(data.description)}</div>}
      </div>
    );
  if (component.id === 'NoticeBar') {
    const notices = Array.isArray(data.contents)
      ? data.contents
          .filter(isDiyRecord)
          .map((item) => diyString(item.text))
          .filter(Boolean)
      : [];
    return (
      <div className={styles.noticeStack}>
        {(notices.length ? notices : ['请填写公告内容']).map((notice, index) => (
          <div key={index} className={styles.noticeBar}>
            {notice}
          </div>
        ))}
      </div>
    );
  }
  if (component.id === 'MenuGrid') {
    const items = Array.isArray(data.list) ? data.list.filter(isDiyRecord) : [];
    if (!items.length) return <div className={styles.imagePlaceholder}>请添加导航项</div>;
    return (
      <div className={styles.menuGrid}>
        {items.map((item, index) => (
          <div key={index} className={styles.menuItem}>
            <PreviewImage
              key={diyString(item.iconUrl)}
              src={item.iconUrl}
              alt="图标"
              className={styles.menuIcon}
            />
            <span>{diyString(item.title) || '未命名'}</span>
          </div>
        ))}
      </div>
    );
  }
  if (component.id === 'Divider') return <div className={styles.divider} />;
  if (isDiyBusinessType(component.id)) {
    const ids = Array.isArray(data.ids) ? data.ids.filter((id) => typeof id === 'string') : [];
    return (
      <div className={styles.businessPreview}>
        <strong>{diyComponentLabel(component.id)}</strong>
        <span>已选择 {ids.length} 项，实际内容由小程序查询</span>
        {ids.slice(0, 3).map((id, index) => (
          <small key={index}>编号 {id}</small>
        ))}
        {ids.length > 3 && <small>另有 {ids.length - 3} 项</small>}
      </div>
    );
  }
  return null;
}

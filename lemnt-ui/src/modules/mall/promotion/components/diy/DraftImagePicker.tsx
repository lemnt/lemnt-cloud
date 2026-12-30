import { createContext, useContext, useState } from 'react';
import { Button, Empty, Input, Modal } from 'antd';
import type { DraftImage } from './diyMedia';
import styles from './diyDesigner.module.css';

export const DraftImageContext = createContext<DraftImage[]>([]);
export function DraftImagePicker({
  disabled,
  onChange,
}: {
  disabled: boolean;
  onChange: (url: string) => void;
}) {
  const images = useContext(DraftImageContext);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(24);
  if (!images.length) return null;
  const filtered = images.filter((v) =>
    (v.source + ' ' + v.url).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <Button
        disabled={disabled}
        onClick={() => {
          setQuery('');
          setLimit(24);
          setOpen(true);
        }}
      >
        复用图片
      </Button>
      <Modal
        title="本页已用图片"
        open={open && !disabled}
        onCancel={() => setOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Input.Search
          allowClear
          placeholder="搜索组件来源或图片地址"
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(24);
          }}
          value={query}
        />
        <div className={styles.mediaGrid}>
          {filtered.slice(0, limit).map((row) => (
            <button
              key={row.url}
              type="button"
              title={row.url}
              onClick={() => {
                if (!disabled) {
                  onChange(row.url);
                  setOpen(false);
                }
              }}
            >
              <img loading="lazy" referrerPolicy="no-referrer" src={row.url} alt="" />
              <span>{row.source}</span>
            </button>
          ))}
        </div>
        {!filtered.length && <Empty description="没有匹配的图片" />}
        {filtered.length > limit && (
          <Button onClick={() => setLimit(limit + 24)}>显示更多图片</Button>
        )}
      </Modal>
    </>
  );
}

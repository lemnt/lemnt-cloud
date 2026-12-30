import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Pagination,
  Popconfirm,
  Segmented,
  Space,
  Spin,
  Typography,
} from 'antd';
import { PictureOutlined } from '@ant-design/icons';
import { useSession } from '@/stores/userStore';
import { usePermission } from '@/shared/hooks/usePermission';
import { canUseSharedImages, archiveImage, listImages, selectImage, shareImage } from './api';
import type { SharedImage } from './api';
import styles from './images.module.css';
interface Props {
  disabled?: boolean;
  onSelect: (url: string) => void;
}
export function SharedImagePicker({ disabled, onSelect }: Props) {
  const { can } = usePermission();
  const account = useSession((s) => s.user?.user.userName);
  const [open, setOpen] = useState(false);
  if (!canUseSharedImages(can)) return null;
  return (
    <>
      <Button disabled={disabled} icon={<PictureOutlined />} onClick={() => setOpen(true)}>
        共享素材库
      </Button>
      {open && !disabled && (
        <Picker key={account} onClose={() => setOpen(false)} onSelect={onSelect} />
      )}
    </>
  );
}
function Picker({ onClose, onSelect }: { onClose: () => void; onSelect: (url: string) => void }) {
  const { message } = App.useApp();
  const [archived, setArchived] = useState(false),
    [page, setPage] = useState(1),
    [draft, setDraft] = useState(''),
    [q, setQ] = useState(''),
    [rev, refresh] = useState(0);
  const key = JSON.stringify([page, q, archived, rev]);
  const [result, setResult] = useState<{
    key: string;
    data?: { rows: SharedImage[]; total: number };
    error?: string;
  }>();
  const data = result?.key === key ? result.data : undefined;
  const err = result?.key === key ? result.error : undefined;
  const [busy, setBusy] = useState(false);
  const gate = useRef(false),
    mounted = useRef(true),
    input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    listImages(page, q, archived, ctrl.signal)
      .then((result) => {
        if (ctrl.signal.aborted) return;
        const max = Math.max(1, Math.ceil(result.total / 12));
        if (page > max) {
          setPage(max);
          return;
        }
        setResult({ key, data: result });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setResult({ key, error: String(e) });
      });
    return () => ctrl.abort();
  }, [page, q, archived, rev, key]);
  async function run(op: () => Promise<void>) {
    if (gate.current) return;
    gate.current = true;
    setBusy(true);
    try {
      await op();
    } catch (e) {
      if (mounted.current) {
        message.error(String(e));
        refresh((n) => n + 1);
      }
    } finally {
      gate.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <Modal
      open
      title="商城共享素材库"
      width={760}
      footer={null}
      onCancel={() => {
        if (!gate.current) onClose();
      }}
      closable={!busy}
      keyboard={!busy}
      mask={{ closable: !busy }}
    >
      <Space orientation="vertical" style={{ width: '100%' }}>
        <Typography.Text type="secondary">
          仅这里上传的图片会向有商品或运营编辑权限的同事共享。归档不会删除图片，也不会影响已发布内容。
        </Typography.Text>
        <Space wrap>
          <Segmented
            disabled={busy}
            value={archived ? '我的归档' : '可用素材'}
            options={['可用素材', '我的归档']}
            onChange={(v) => {
              setArchived(v === '我的归档');
              setPage(1);
            }}
          />
          <Input.Search
            disabled={busy}
            allowClear
            maxLength={120}
            value={draft}
            placeholder="按素材名称搜索"
            onChange={(e) => setDraft(e.target.value)}
            onSearch={(v) => {
              setQ(v.trim());
              setPage(1);
            }}
          />
          {!archived && (
            <Button disabled={busy} onClick={() => input.current?.click()}>
              上传至共享库
            </Button>
          )}
          <input
            type="file"
            aria-label="上传至共享素材库"
            hidden
            ref={input}
            accept="image/jpeg,image/png"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file)
                void run(async () => {
                  await shareImage(file);
                  if (mounted.current) {
                    message.success('图片已存入共享库');
                    setDraft('');
                    setQ('');
                    setPage(1);
                    refresh((n) => n + 1);
                  }
                });
            }}
          />
        </Space>
        {err ? (
          <Alert
            type="error"
            title={err}
            action={<Button onClick={() => refresh((n) => n + 1)}>重试</Button>}
          />
        ) : !data ? (
          <Spin />
        ) : !data.rows.length ? (
          <Empty description={archived ? '暂无已归档素材' : '没有匹配的素材'} />
        ) : (
          <div className={styles.grid}>
            {data.rows.map((i) => (
              <Card size="small" key={i.id}>
                <img
                  className={styles.thumb}
                  src={i.url}
                  alt={i.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
                <Typography.Text ellipsis={{ tooltip: i.name }} style={{ maxWidth: '100%' }}>
                  {i.name}
                </Typography.Text>
                <div>
                  <Typography.Text type="secondary">
                    {Math.ceil(i.size / 1024)} KB · {i.mine ? '我上传的' : '共享'}
                  </Typography.Text>
                </div>
                <Space wrap size={4}>
                  {!archived && (
                    <Button
                      disabled={busy}
                      type="link"
                      size="small"
                      onClick={() =>
                        void run(async () => {
                          const image = await selectImage(i.id);
                          if (mounted.current) {
                            onSelect(image.url);
                            onClose();
                          }
                        })
                      }
                    >
                      使用
                    </Button>
                  )}
                  {i.mine && (
                    <Popconfirm
                      title={archived ? '恢复到共享库？' : '从共享库归档？已使用的图片不受影响。'}
                      onConfirm={() =>
                        void run(async () => {
                          await archiveImage(i.id, archived);
                          if (mounted.current) refresh((n) => n + 1);
                        })
                      }
                    >
                      <Button disabled={busy} type="link" size="small">
                        {archived ? '恢复' : '归档'}
                      </Button>
                    </Popconfirm>
                  )}
                </Space>
              </Card>
            ))}
          </div>
        )}
        {data && data.total > 12 && (
          <Pagination
            current={page}
            pageSize={12}
            total={data.total}
            disabled={busy}
            onChange={(p) => setPage(p)}
            showSizeChanger={false}
          />
        )}
      </Space>
    </Modal>
  );
}
export function SharedImageUrlInput({
  value,
  onChange,
  disabled,
  id,
}: {
  value?: string;
  onChange?: (url: string) => void;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <Space.Compact style={{ width: '100%' }}>
      <Input
        id={id}
        maxLength={500}
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
      />
      <SharedImagePicker disabled={disabled} onSelect={(url) => onChange?.(url)} />
    </Space.Compact>
  );
}

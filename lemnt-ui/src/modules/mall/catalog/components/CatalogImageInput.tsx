import { useRef, useState } from 'react';
import { App, Button, Image, Input, Space } from 'antd';
import { isCatalogImageUrl, uploadCatalogImage } from '../api/catalogImageApi';

interface CatalogImageInputProps {
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  onUploadState?: (busy: boolean) => void;
  label: string;
  id?: string;
}

/** Controlled form input retaining URL entry and the returned uploaded image preview. */
export function CatalogImageInput({
  value,
  onChange,
  disabled,
  onUploadState,
  label,
  id,
}: CatalogImageInputProps) {
  const { message } = App.useApp();
  const chooser = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const [uploading, setUploading] = useState(false);
  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      {value && isCatalogImageUrl(value) && (
        <Image width={64} height={64} src={value} alt={label} />
      )}
      <Space.Compact style={{ width: '100%' }}>
        <Input
          id={id}
          aria-label={label}
          value={value ?? ''}
          maxLength={500}
          disabled={disabled || uploading}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder="输入图片 URL"
        />
        <Button
          disabled={disabled || uploading}
          loading={uploading}
          aria-label={label + '上传'}
          onClick={() => chooser.current?.click()}
        >
          上传
        </Button>
      </Space.Compact>
      <input
        ref={chooser}
        type="file"
        aria-label={label + '选择文件'}
        accept="image/jpeg,image/png,image/webp"
        hidden
        disabled={disabled || uploading}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file || disabled || pending.current) return;
          pending.current = true;
          setUploading(true);
          onUploadState?.(true);
          try {
            const url = await uploadCatalogImage(file);
            onChange?.(url);
            message.success('图片上传成功');
          } catch (reason) {
            message.error(reason instanceof Error ? reason.message : String(reason));
          } finally {
            pending.current = false;
            setUploading(false);
            onUploadState?.(false);
          }
        }}
      />
    </Space>
  );
}

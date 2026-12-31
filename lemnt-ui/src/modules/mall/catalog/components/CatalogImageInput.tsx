import { SharedImagePicker } from '@/shared/commerceImages/SharedImagePicker';
import { useRef, useState } from 'react';
import { PictureOutlined } from '@ant-design/icons';
import { App, Button, Image, Input, Space } from 'antd';
import { isCatalogImageUrl, uploadCatalogImage } from '../api/catalogImageApi';

interface CatalogImageInputProps {
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  onUploadState?: (busy: boolean) => void;
  label: string;
  id?: string;
  thumbnail?: boolean | 'compact';
}

/** 商品缩略图点击上传或更换，分类和品牌仍支持输入图片地址。 */
export function CatalogImageInput({
  value,
  onChange,
  disabled,
  onUploadState,
  label,
  id,
  thumbnail,
}: CatalogImageInputProps) {
  const compact = thumbnail === 'compact';
  const size = compact ? 40 : 100;
  const preview = value && isCatalogImageUrl(value) ? value : undefined;
  const { message } = App.useApp();
  const chooser = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const [uploading, setUploading] = useState(false);
  return (
    <Space
      orientation={compact ? 'horizontal' : 'vertical'}
      size={compact ? 0 : 'small'}
      style={{ width: '100%' }}
    >
      {thumbnail ? (
        <Button
          id={id}
          style={{ width: size, height: size, padding: 2 }}
          type="dashed"
          disabled={disabled || uploading}
          loading={uploading}
          aria-label={label + (preview ? '更换' : '上传')}
          title={preview ? '点击更换图片' : '点击上传图片'}
          onClick={() => chooser.current?.click()}
        >
          {!uploading &&
            (preview ? (
              <img
                width={size - 6}
                height={size - 6}
                style={{ objectFit: 'cover' }}
                src={preview}
                alt={label}
              />
            ) : (
              <PictureOutlined style={{ fontSize: compact ? 20 : 28 }} />
            ))}
        </Button>
      ) : (
        <>
          {preview && <Image width={64} height={64} src={preview} alt={label} />}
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
        </>
      )}
      {!compact && (
        <SharedImagePicker disabled={disabled || uploading} onSelect={(v) => onChange?.(v)} />
      )}
      <input
        ref={chooser}
        type="file"
        aria-label={label + '选择文件'}
        accept="image/jpeg,image/png,image/webp"
        hidden
        style={{ display: 'none' }}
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

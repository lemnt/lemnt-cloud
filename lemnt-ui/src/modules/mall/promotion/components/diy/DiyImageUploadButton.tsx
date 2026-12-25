import { useRef, useState } from 'react';
import { App, Button } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { uploadDiyImage } from './diyImageUpload';

interface DiyImageUploadButtonProps {
  disabled: boolean;
  onChange: (url: string) => void;
  onUploadStart: () => void;
  onUploadEnd: (changed: boolean) => void;
}

export function DiyImageUploadButton({
  disabled,
  onChange,
  onUploadStart,
  onUploadEnd,
}: DiyImageUploadButtonProps) {
  const ref = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const [uploading, setUploading] = useState(false);
  const { message } = App.useApp();

  async function upload(file?: File) {
    if (!file || disabled || lock.current) return;
    lock.current = true;
    setUploading(true);
    onUploadStart();
    let changed = false;
    try {
      const url = await uploadDiyImage(file);
      onChange(url);
      changed = true;
      message.success('图片已上传并填入草稿');
    } catch (error) {
      message.error(String(error));
    } finally {
      if (ref.current) ref.current.value = '';
      lock.current = false;
      setUploading(false);
      onUploadEnd(changed);
    }
  }

  return (
    <>
      <input
        ref={ref}
        hidden
        type="file"
        accept="image/png,image/jpeg"
        aria-label="选择上传图片文件"
        onChange={(event) => void upload(event.target.files?.[0])}
      />
      <Button
        icon={<UploadOutlined />}
        loading={uploading}
        disabled={disabled}
        onClick={() => ref.current?.click()}
      >
        上传图片
      </Button>
    </>
  );
}

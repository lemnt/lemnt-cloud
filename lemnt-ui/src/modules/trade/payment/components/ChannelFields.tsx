import { Form, Input, Button, Checkbox, Select, Space, Popconfirm, App, Upload } from 'antd';
import { useState } from 'react';
import { ProFormText, ProFormTextArea } from '@ant-design/pro-components';
import { uploadCatalogImage } from '@/modules/mall/catalog/api/catalogImageApi';
import type { ChannelField, PayChannelConfig } from '../api/payConfigApi';
import styles from '@/shared/components/formSection.module.css';

export function ChannelIcon({
  value,
  onChange,
  defaultIcon,
  onBusy,
}: {
  value?: string;
  onChange?: (v: string) => void;
  defaultIcon: string;
  onBusy: (busy: boolean) => void;
}) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  return (
    <Space wrap>
      <Upload
        accept="image/jpeg,image/png,image/webp"
        showUploadList={false}
        disabled={busy}
        beforeUpload={async (file) => {
          setBusy(true);
          onBusy(true);
          try {
            onChange?.(await uploadCatalogImage(file));
          } catch {
            message.error('上传失败，请选择不超过 5 MB 的 JPG、PNG 或 WebP 图片');
          } finally {
            setBusy(false);
            onBusy(false);
          }
          return false;
        }}
      >
        <Button loading={busy} style={{ height: 48 }}>
          <img
            alt=""
            width={32}
            height={32}
            style={{ objectFit: 'contain' }}
            src={value || defaultIcon}
          />
          {value ? '更换图标' : '上传图标'}
        </Button>
      </Upload>
      {value && (
        <Button type="link" disabled={busy} onClick={() => onChange?.('')}>
          恢复默认
        </Button>
      )}
    </Space>
  );
}

/** 参数键与展示名独立，改名或排序不会改变对应的值。 */
export function CustomFields({ value }: { value?: PayChannelConfig }) {
  return (
    <Form.List
      name="customFields"
      rules={[
        {
          validator: async (_, items: ChannelField[] = []) => {
            if (new Set(items.map((i) => i.label?.trim())).size !== items.length)
              throw Error('自定义参数名称不能重复');
          },
        },
      ]}
    >
      {(items, { add, remove, move }, { errors }) => (
        <>
          {items.map(({ key, name }) => (
            <div key={key} className={styles.grid}>
              <Form.Item hidden name={[name, 'key']}>
                <Input />
              </Form.Item>
              <Form.Item
                name={[name, 'label']}
                label="参数名称"
                rules={[{ required: true, whitespace: true }]}
              >
                <Input maxLength={48} />
              </Form.Item>
              <Form.Item name={[name, 'type']} label="类型" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'text', label: '单行文本' },
                    { value: 'textarea', label: '多行文本' },
                    { value: 'number', label: '数字' },
                    { value: 'url', label: '网址' },
                  ]}
                />
              </Form.Item>
              <Space wrap className={styles.fullWidth} style={{ marginBottom: 16 }}>
                <Form.Item noStyle name={[name, 'required']} valuePropName="checked">
                  <Checkbox>必填</Checkbox>
                </Form.Item>
                <Form.Item noStyle name={[name, 'sensitive']} valuePropName="checked">
                  <Checkbox disabled={!!value?.customFields[key]?.sensitive}>脱敏</Checkbox>
                </Form.Item>
                <Button size="small" disabled={!name} onClick={() => move(name, name - 1)}>
                  上移
                </Button>
                <Button
                  size="small"
                  disabled={name === items.length - 1}
                  onClick={() => move(name, name + 1)}
                >
                  下移
                </Button>
                <Popconfirm
                  title="保存后将删除此参数和对应的值，确认移除？"
                  onConfirm={() => remove(name)}
                >
                  <Button size="small" danger>
                    移除
                  </Button>
                </Popconfirm>
              </Space>
            </div>
          ))}
          <Form.ErrorList errors={errors} />
          <Button
            type="dashed"
            disabled={items.length >= 32}
            onClick={() =>
              add({
                key: 'ext_f' + Array.from(crypto.getRandomValues(new Uint32Array(3))).join('_'),
                label: '',
                type: 'text',
                required: false,
                sensitive: true,
              })
            }
          >
            添加自定义参数
          </Button>
        </>
      )}
    </Form.List>
  );
}

export function ParameterInput({
  field,
  enabled,
  saved,
}: {
  field: ChannelField;
  enabled: boolean;
  saved: boolean;
}) {
  const props = {
    name: ['parameters', field.key],
    label: field.label || '自定义参数值',
    placeholder: saved ? '******** 已配置，留空保留' : field.placeholder,
    rules: [
      {
        required: enabled && field.required && !saved,
        whitespace: true,
        min: field.minLength,
        max: field.maxLength,
      },
      ...(field.type === 'number'
        ? [{ pattern: /^-?[0-9]+([.][0-9]+)?$/, message: '请输入数字' }]
        : field.type === 'url'
          ? [{ pattern: /^https?:\/\/[^\s]+$/i, message: '请输入 HTTP(S) 地址' }]
          : []),
    ],
    preserve: false,
  };
  if (field.type === 'textarea')
    return <ProFormTextArea {...props} fieldProps={{ rows: 4, autoComplete: 'off' }} />;
  return field.sensitive ? (
    <ProFormText.Password {...props} fieldProps={{ autoComplete: 'new-password' }} />
  ) : (
    <ProFormText {...props} />
  );
}

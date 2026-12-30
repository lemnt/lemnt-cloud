import { useId, useState } from 'react';
import { Button, Form, Input, Modal, Select, Space, Typography } from 'antd';
import { catalogLink, LINK_CATALOG } from './diyLinkCatalog';

interface Props {
  id?: string;
  value?: string;
  onChange?: (url: string) => void;
  disabled?: boolean;
  maxLength?: number;
}

/** 保留自定义 HTTPS/历史草稿输入；常用目的页走白名单目录。仅确认后才修改表单。 */
export function DiyLinkInput({ id, value, disabled, onChange, maxLength }: Props) {
  const generated = useId();
  const fieldId = id ?? generated;
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string>();
  const [businessId, setBusinessId] = useState('');
  const selected = LINK_CATALOG.find((row) => row.label === choice);
  const link = selected ? catalogLink(selected, businessId) : undefined;
  return (
    <>
      <Space.Compact block>
        <Input
          id={fieldId}
          value={value ?? ''}
          disabled={disabled}
          maxLength={maxLength}
          placeholder="选择小程序页面或填写 HTTPS 链接"
          onChange={(e) => onChange?.(e.target.value)}
        />
        <Button
          disabled={disabled}
          onClick={() => {
            setChoice(undefined);
            setBusinessId('');
            setOpen(true);
          }}
        >
          选择页面
        </Button>
      </Space.Compact>
      <Modal
        open={open && !disabled}
        title="选择小程序页面"
        okText="使用此链接"
        cancelText="取消"
        onCancel={() => setOpen(false)}
        okButtonProps={{ disabled: !link || disabled }}
        onOk={() => {
          if (link && !disabled) {
            onChange?.(link);
            setOpen(false);
          }
        }}
        destroyOnHidden
      >
        <Form.Item label="目标页面" htmlFor={fieldId + '-target'}>
          <Select
            id={fieldId + '-target'}
            placeholder="输入页面名称搜索"
            value={choice}
            showSearch={{ optionFilterProp: 'label' }}
            options={[...new Set(LINK_CATALOG.map((r) => r.group))].map((label) => ({
              label,
              options: LINK_CATALOG.filter((r) => r.group === label).map((r) => ({
                label: r.label,
                value: r.label,
              })),
            }))}
            onChange={(v) => {
              setChoice(v);
              setBusinessId('');
            }}
          />
        </Form.Item>
        {selected?.param && (
          <Form.Item label="业务编号" htmlFor={fieldId + '-business'}>
            <Input
              id={fieldId + '-business'}
              value={businessId}
              inputMode="numeric"
              maxLength={19}
              placeholder="填写现有商品、页面、文章或活动编号"
              onChange={(e) => setBusinessId(e.target.value.trim())}
            />
          </Form.Item>
        )}
        {link && (
          <Typography.Text code copyable>
            {link}
          </Typography.Text>
        )}
      </Modal>
    </>
  );
}

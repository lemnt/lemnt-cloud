import { SharedImagePicker } from '@/shared/commerceImages/SharedImagePicker';
import { Alert, Button, Card, Form, Input, Space, Typography } from 'antd';
import type { ChangeEvent } from 'react';
import { DiyImageUploadButton } from './DiyImageUploadButton';
import { DraftImagePicker } from './DraftImagePicker';
import { DiyLinkInput } from './DiyLinkInput';
import { DiyBusinessFields } from './DiyBusinessFields';
import {
  diyComponentLabel,
  diyString,
  isDiyBusinessType,
  isDiyRecord,
  isKnownDiyType,
} from './diyDocument';
import type { DiyComponent, DiyRecord } from './diyDocument';
import styles from './diyDesigner.module.css';

interface UploadEvents {
  onUploadStart: () => void;
  onUploadEnd: (changed: boolean) => void;
}

interface FieldProps extends UploadEvents {
  id: string;
  label: string;
  value: unknown;
  disabled: boolean;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  image?: boolean;
  link?: boolean;
}

function TextField({
  id,
  label,
  value,
  disabled,
  onChange,
  placeholder,
  multiline,
  image,
  link,
  onUploadStart,
  onUploadEnd,
}: FieldProps) {
  const props = {
    id,
    value: diyString(value),
    disabled,
    placeholder,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(event.target.value),
  };
  return (
    <Form.Item label={label} htmlFor={id}>
      {image ? (
        <Space orientation="vertical" size="small" className={styles.itemStack}>
          <Input {...props} />
          <Space wrap>
            <DiyImageUploadButton
              disabled={disabled}
              onChange={onChange}
              onUploadStart={onUploadStart}
              onUploadEnd={onUploadEnd}
            />
            <SharedImagePicker disabled={disabled} onSelect={onChange} />
            <DraftImagePicker disabled={disabled} onChange={onChange} />
          </Space>
        </Space>
      ) : link ? (
        <DiyLinkInput id={id} value={diyString(value)} disabled={disabled} onChange={onChange} />
      ) : multiline ? (
        <Input.TextArea {...props} autoSize={{ minRows: 2, maxRows: 5 }} />
      ) : (
        <Input {...props} />
      )}
    </Form.Item>
  );
}

interface ItemField {
  image?: boolean;
  key: string;
  label: string;
  placeholder?: string;
  multiline?: boolean;
}

interface ItemEditorProps extends UploadEvents {
  label: string;
  value: unknown;
  fields: ItemField[];
  defaults: DiyRecord;
  disabled: boolean;
  isCarousel?: boolean;
  onChange: (items: unknown[]) => void;
}

function ItemEditor({
  label,
  value,
  fields,
  defaults,
  disabled,
  isCarousel,
  onChange,
  onUploadStart,
  onUploadEnd,
}: ItemEditorProps) {
  if (value != null && !Array.isArray(value))
    return (
      <Alert
        type="error"
        title={label + '不是数组，已保留旧属性，无法直接编辑。'}
        description={<pre className={styles.propertyJson}>{JSON.stringify(value, null, 2)}</pre>}
      />
    );
  const items: unknown[] = Array.isArray(value) ? value : [];
  const change = (index: number, key: string, next: string) =>
    onChange(
      items.map((item, i) => (i === index && isDiyRecord(item) ? { ...item, [key]: next } : item)),
    );
  return (
    <Space orientation="vertical" size="small" className={styles.itemStack}>
      {items.map((item, index) => (
        <Card
          key={index}
          size="small"
          title={`${label} ${index + 1}`}
          extra={
            <Button
              type="text"
              size="small"
              danger
              disabled={disabled}
              aria-label={`删除${label} ${index + 1}`}
              onClick={() => onChange(items.filter((_, i) => i !== index))}
            >
              删除
            </Button>
          }
        >
          {!isDiyRecord(item) || (isCarousel && item.type === 'video') ? (
            <Alert
              type="warning"
              title="旧配置暂不支持直接编辑，原数据已保留"
              description={
                <pre className={styles.propertyJson}>{JSON.stringify(item, null, 2)}</pre>
              }
            />
          ) : (
            fields.map((field) => (
              <TextField
                key={field.key}
                id={`diy-item-${index}-${field.key}`}
                label={field.label}
                value={item[field.key]}
                disabled={disabled}
                placeholder={field.placeholder}
                multiline={field.multiline}
                image={field.image}
                link={field.key === 'url'}
                onUploadStart={onUploadStart}
                onUploadEnd={onUploadEnd}
                onChange={(next) => change(index, field.key, next)}
              />
            ))
          )}
        </Card>
      ))}
      <Button
        block
        disabled={disabled || items.length >= 100}
        onClick={() => onChange([...items, { ...defaults }])}
      >
        添加{label}
      </Button>
    </Space>
  );
}

interface DiyPropertyPanelProps extends UploadEvents {
  component?: DiyComponent;
  disabled: boolean;
  onChange: (property: DiyRecord) => void;
}

export function DiyPropertyPanel({
  component,
  disabled,
  onChange,
  onUploadStart,
  onUploadEnd,
}: DiyPropertyPanelProps) {
  if (!component)
    return <Typography.Text type="secondary">选择画布上的组件查看属性。</Typography.Text>;
  const data = component.property;
  if (!isKnownDiyType(component.id) || !isDiyRecord(data))
    return (
      <Space orientation="vertical" className={styles.itemStack}>
        <Alert type="warning" title="暂不支持编辑此组件的旧属性，原始数据已保留。" />
        <pre className={styles.propertyJson}>{JSON.stringify(data, null, 2)}</pre>
      </Space>
    );
  const change = (key: string, value: unknown) => {
    if (!disabled) onChange({ ...data, [key]: value });
  };
  const field = (
    key: string,
    label: string,
    placeholder?: string,
    multiline = false,
    image = false,
  ) => (
    <TextField
      id={`diy-${key}`}
      label={label}
      value={data[key]}
      disabled={disabled}
      placeholder={placeholder}
      multiline={multiline}
      image={image}
      link={key === 'url'}
      onUploadStart={onUploadStart}
      onUploadEnd={onUploadEnd}
      onChange={(value) => change(key, value)}
    />
  );

  if (isDiyBusinessType(component.id)) {
    const ids = data.ids;
    if (ids != null && (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')))
      return (
        <Alert
          type="error"
          title="旧数据编号结构不合法，原始数据已保留。"
          description={<pre className={styles.propertyJson}>{JSON.stringify(ids, null, 2)}</pre>}
        />
      );
    return (
      <DiyBusinessFields
        type={component.id}
        value={(ids ?? []) as string[]}
        onChange={(ids) => change('ids', ids)}
        disabled={disabled}
      />
    );
  }
  const image: ItemField = {
    key: 'imgUrl',
    label: '图片地址',
    placeholder: 'https://...',
    image: true,
  };
  const link: ItemField = {
    key: 'url',
    label: '跳转链接',
    placeholder: '/pages/... 或 https://...',
  };
  return (
    <Form layout="vertical" component={false}>
      {component.id === 'Carousel' && (
        <ItemEditor
          label="轮播项"
          value={data.items}
          fields={[image, link]}
          defaults={{ type: 'img', imgUrl: '', url: '' }}
          disabled={disabled}
          onUploadStart={onUploadStart}
          onUploadEnd={onUploadEnd}
          isCarousel
          onChange={(items) => change('items', items)}
        />
      )}
      {component.id === 'ImageBar' && (
        <>
          {field('imgUrl', '图片地址', 'https://...', false, true)}
          {field('url', '跳转链接', '/pages/... 或 https://...')}
        </>
      )}
      {component.id === 'TitleBar' && (
        <>
          {field('title', '标题')}
          {field('description', '副标题', undefined, true)}
        </>
      )}
      {component.id === 'NoticeBar' && (
        <>
          <Typography.Paragraph type="secondary">已配置的公告会按顺序展示。</Typography.Paragraph>
          <ItemEditor
            label="公告"
            value={data.contents}
            fields={[{ key: 'text', label: '公告文字', multiline: true }, link]}
            defaults={{ text: '', url: '' }}
            disabled={disabled}
            onUploadStart={onUploadStart}
            onUploadEnd={onUploadEnd}
            onChange={(items) => change('contents', items)}
          />
        </>
      )}
      {component.id === 'MenuGrid' && (
        <ItemEditor
          label="导航项"
          value={data.list}
          fields={[
            { key: 'title', label: '名称' },
            { key: 'iconUrl', label: '图标地址', placeholder: 'https://...', image: true },
            link,
          ]}
          defaults={{ iconUrl: '', title: '', url: '' }}
          disabled={disabled}
          onUploadStart={onUploadStart}
          onUploadEnd={onUploadEnd}
          onChange={(items) => change('list', items)}
        />
      )}
      {component.id === 'Divider' && (
        <Typography.Paragraph type="secondary">
          {diyComponentLabel(component.id)}
          沿用小程序既有固定样式，可移动、复制或删除；原有扩展字段保留。
        </Typography.Paragraph>
      )}
    </Form>
  );
}

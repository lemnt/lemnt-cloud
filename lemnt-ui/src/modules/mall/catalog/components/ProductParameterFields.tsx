import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Typography,
  type FormInstance,
} from 'antd';
import { getSpuDetail, getSpuList } from '../api/catalogApi';
import { catalogKeys } from '../hooks/catalogKeys';
import { appendParameters, checkedParameters, MAX_PRODUCT_PARAMETERS } from '../productParameters';
import type { SpuFormValues } from './SpuEditor';
import styles from './spuEditor.module.css';

export function ProductParameterFields({
  form,
  disabled,
  allowCopy,
  onDirty,
}: {
  form: FormInstance<SpuFormValues>;
  disabled: boolean;
  allowCopy: boolean;
  onDirty: () => void;
}) {
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [selected, setSelected] = useState<string>();
  const params = { keyword, pageNum: 1, pageSize: 20 };
  const enabled = open && allowCopy && !disabled;
  const list = useQuery({
    queryKey: catalogKeys.spus(params),
    queryFn: () => getSpuList(params),
    enabled: enabled && !!keyword,
  });
  const source = useQuery({
    queryKey: catalogKeys.spu(selected ?? ''),
    queryFn: () => getSpuDetail(selected!),
    enabled: enabled && !!selected,
  });
  function close() {
    setOpen(false);
    setKeyword('');
    setSelected(undefined);
  }
  function copy() {
    if (
      !enabled ||
      !selected ||
      source.data?.id !== selected ||
      !source.isSuccess ||
      source.isFetching ||
      !source.data.parameters?.length
    )
      return;
    try {
      const rows = form.getFieldValue('parameters') ?? [];
      const merged = appendParameters(rows, source.data.parameters);
      if (merged.length !== rows.length) {
        form.setFieldValue('parameters', merged);
        onDirty();
        message.success('已追加 ' + (merged.length - rows.length) + ' 个参数');
      } else message.info('同名参数已存在，保留当前值');
      close();
    } catch (e) {
      message.error(String(e));
    }
  }
  return (
    <>
      <Form.List
        name="parameters"
        rules={[
          {
            validator: async (_, v) => {
              checkedParameters(v);
            },
          },
        ]}
      >
        {(fields, { add, remove }, { errors }) => (
          <>
            <Typography.Title level={5}>商品参数</Typography.Title>
            <Typography.Paragraph type="secondary">
              例如材质、产地。按填写顺序展示，不生成规格或改变库存。
            </Typography.Paragraph>
            {fields.map(({ key, name, ...rest }, index) => (
              <div key={key} className={styles.parameterRow}>
                <Form.Item
                  {...rest}
                  name={[name, 'name']}
                  rules={[{ required: true, whitespace: true, message: '填写参数名' }]}
                >
                  <Input
                    disabled={disabled}
                    aria-label={'参数名 ' + (index + 1)}
                    placeholder="参数名"
                    maxLength={40}
                  />
                </Form.Item>
                <Form.Item
                  {...rest}
                  name={[name, 'value']}
                  rules={[{ required: true, whitespace: true, message: '填写参数值' }]}
                >
                  <Input
                    disabled={disabled}
                    aria-label={'参数值 ' + (index + 1)}
                    placeholder="参数值"
                    maxLength={200}
                  />
                </Form.Item>
                <Button
                  disabled={disabled}
                  aria-label={'移除参数 ' + (index + 1)}
                  onClick={() => {
                    remove(name);
                    onDirty();
                  }}
                >
                  移除
                </Button>
              </div>
            ))}
            <Space wrap>
              <Button
                disabled={disabled || fields.length >= MAX_PRODUCT_PARAMETERS}
                onClick={() => {
                  add({ name: '', value: '' });
                  onDirty();
                }}
              >
                添加参数
              </Button>
              {allowCopy && (
                <Button disabled={disabled} onClick={() => setOpen(true)}>
                  从其他商品复制
                </Button>
              )}
            </Space>
            <Form.ErrorList errors={errors} />
          </>
        )}
      </Form.List>
      {open && allowCopy && (
        <Modal
          open
          title="从其他商品复制参数"
          onCancel={close}
          onOk={copy}
          okText="追加未重复参数"
          okButtonProps={{
            disabled:
              disabled ||
              !source.isSuccess ||
              source.isFetching ||
              !source.data?.parameters?.length ||
              source.data.id !== selected,
          }}
        >
          <Space orientation="vertical" style={{ width: '100%' }}>
            <Input.Search
              placeholder="输入商品名称、关键字、编码或编号"
              maxLength={200}
              onSearch={(v) => {
                setKeyword(v.trim());
                setSelected(undefined);
              }}
              allowClear
            />
            {keyword && (
              <Select
                style={{ width: '100%' }}
                aria-label="来源商品"
                placeholder="选择来源商品（最多显示前 20 件，可缩小搜索范围）"
                value={selected}
                onChange={setSelected}
                loading={list.isFetching}
                options={list.data?.data.map((r) => ({
                  value: r.id,
                  label: r.name + ' · ' + r.code,
                }))}
              />
            )}
            {(list.isError || source.isError) && (
              <Alert
                type="error"
                title="商品读取失败"
                action={
                  <Button onClick={() => (list.isError ? list.refetch() : source.refetch())}>
                    重试
                  </Button>
                }
              />
            )}
            {selected && source.isSuccess && (
              <Typography.Text>
                {source.data.parameters?.length
                  ? '将读取 ' +
                    source.data.parameters.length +
                    ' 个参数，同名项沿用当前草稿，不联动修改来源商品。'
                  : '来源商品未配置展示参数。'}
              </Typography.Text>
            )}
          </Space>
        </Modal>
      )}
    </>
  );
}

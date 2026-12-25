import { Button, Form, Input, InputNumber, Space, Table, TreeSelect } from 'antd';
import type { TableColumnsType } from 'antd';
import { useAdminStepDirty } from '@/shared/components/AdminStepForm';
import { areaOptions, type AreaNode } from '@/modules/system/area/api/areaApi';
import type { ChargeValues, FreeValues, TemplateValues } from '../api/deliveryApi';
import styles from './deliveryRuleTable.module.css';

interface DeliveryRuleTableProps {
  kind: 'charges' | 'frees';
  areas: AreaNode[];
  disabled?: boolean;
}

const MAX_RULES = 100;
const MAX_INTEGER = 2147483647;
const DEFAULT_CHARGE: ChargeValues = {
  areaIds: [],
  startCount: '1',
  extraCount: '1',
  startPrice: '0.00',
  extraPrice: '0.00',
};
const DEFAULT_FREE: FreeValues = { areaIds: [], freeCount: 0, freePrice: '0.00' };

export function DeliveryRuleTable({ kind, areas, disabled = false }: DeliveryRuleTableProps) {
  const dirty = useAdminStepDirty();
  const form = Form.useFormInstance<TemplateValues>();
  const mode =
    Form.useWatch('chargeMode', { form, preserve: true }) ?? form.getFieldValue('chargeMode');
  const charge = kind === 'charges';
  const unit = mode === 2 ? 'kg' : mode === 3 ? 'm³' : '件';
  const title = charge ? '计费区域' : '包邮区域';
  const options = areaOptions(areas);
  return (
    <Form.List name={kind}>
      {(fields, { add, remove }, { errors }) => {
        type Row = (typeof fields)[number];
        const textColumn = (
          name: string,
          label: string,
          width: number,
        ): TableColumnsType<Row>[number] => ({
          title: label,
          width,
          key: name,
          render: (_, row) => (
            <Form.Item name={[row.name, name]} rules={[{ required: true }]}>
              <Input disabled={disabled} aria-label={`${title} ${row.name + 1} ${label}`} />
            </Form.Item>
          ),
        });
        const columns: TableColumnsType<Row> = [
          {
            title: charge ? '配送区域' : '包邮区域',
            key: 'areaIds',
            width: 320,
            render: (_, row) => (
              <>
                <Form.Item name={[row.name, 'id']} hidden>
                  <Input />
                </Form.Item>
                <Form.Item
                  name={[row.name, 'areaIds']}
                  rules={[{ required: true, type: 'array', min: 1 }]}
                >
                  <TreeSelect
                    aria-label={`${title} ${row.name + 1} 地区`}
                    treeData={options}
                    disabled={disabled}
                    treeCheckable
                    showCheckedStrategy={TreeSelect.SHOW_CHILD}
                    showSearch
                    treeNodeFilterProp="title"
                    maxTagCount="responsive"
                    placeholder="选择配送地区"
                  />
                </Form.Item>
              </>
            ),
          },
          ...(charge
            ? [
                textColumn('startCount', `首量（${unit}）`, 130),
                textColumn('startPrice', '首费（元）', 150),
                textColumn('extraCount', `续量（${unit}）`, 130),
                textColumn('extraPrice', '续费（元）', 150),
              ]
            : [
                {
                  title: `包邮数量门槛（${unit}，整数）`,
                  key: 'freeCount',
                  width: 180,
                  render: (_: unknown, row: Row) => (
                    <Form.Item name={[row.name, 'freeCount']} rules={[{ required: true }]}>
                      <InputNumber
                        aria-label={`${title} ${row.name + 1} 包邮数量门槛`}
                        disabled={disabled}
                        min={0}
                        max={MAX_INTEGER}
                        precision={0}
                      />
                    </Form.Item>
                  ),
                },
                textColumn('freePrice', '包邮金额门槛（元）', 200),
              ]),
          {
            title: '操作',
            key: 'actions',
            width: 90,
            render: (_, row) => (
              <Button
                type="link"
                danger
                disabled={disabled || (charge && fields.length <= 1)}
                aria-label={`删除${title} ${row.name + 1}`}
                onClick={() => {
                  remove(row.name);
                  dirty?.();
                }}
              >
                删除
              </Button>
            ),
          },
        ];
        return (
          <>
            <Table<Row>
              className={styles.table}
              size="middle"
              rowKey="key"
              columns={columns}
              dataSource={fields}
              pagination={false}
              scroll={{ x: columns.reduce((sum, column) => sum + Number(column.width ?? 0), 0) }}
              locale={{
                emptyText: charge ? '请至少添加一条计费规则' : '暂未配置包邮规则（可留空）',
              }}
            />
            <Form.ErrorList errors={errors} />
            <Space className={styles.actions}>
              <Button
                type="dashed"
                disabled={disabled || fields.length >= MAX_RULES}
                onClick={() => {
                  add(
                    charge ? { ...DEFAULT_CHARGE, areaIds: [] } : { ...DEFAULT_FREE, areaIds: [] },
                  );
                  dirty?.();
                }}
              >
                添加{title}
              </Button>
              <span>
                {fields.length} / {MAX_RULES} 条规则
              </span>
            </Space>
          </>
        );
      }}
    </Form.List>
  );
}

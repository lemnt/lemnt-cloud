import { ActivityEntity } from './activityListPresentation';
import type { ProColumns } from '@ant-design/pro-components';
import { Button, Popconfirm } from 'antd';
import type { SeckillActivity, SeckillConfig } from '../types';

export interface SeckillActivityColumnActions {
  can: (permission: string) => boolean;
  closing: boolean;
  configs: SeckillConfig[];
  onOpen: (id: string, readOnly: boolean) => void;
  onChange: (id: string, remove: boolean) => void;
}

/** 秒杀活动列定义，时段筛选取自已加载的时段列表。 */
export function seckillActivityColumns({
  can,
  closing,
  configs,
  onOpen,
  onChange,
}: SeckillActivityColumnActions): ProColumns<SeckillActivity>[] {
  return [
    {
      title: '活动名称',
      dataIndex: 'name',
      render: (_, row) => <ActivityEntity name={row.name} id={row.id} />,
    },
    { title: '商品', dataIndex: 'spuName', search: false },
    { title: '秒杀价', dataIndex: 'seckillPrice', search: false },
    {
      title: '库存',
      dataIndex: 'stock',
      search: false,
      render: (_, row) => `${row.stock}/${row.totalStock}`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: { 0: { text: '开启', status: 'Success' }, 1: { text: '关闭', status: 'Default' } },
    },
    {
      title: '时段',
      dataIndex: 'configId',
      search: true,
      valueType: 'select',
      fieldProps: {
        options: configs.map((row) => ({ label: row.name, value: row.id })),
      },
    },
    {
      title: '活动时间',
      dataIndex: 'startTime',
      search: false,
      render: (_, row) => `${row.startTime} 至 ${row.endTime}`,
    },
    {
      title: '操作',
      valueType: 'option',
      width: 196,
      fixed: 'right',
      render: (_, row) => [
        can('mall:promotion:query') && (
          <Button key="detail" type="link" onClick={() => onOpen(row.id, true)}>
            详情
          </Button>
        ),
        row.status === 0 && can('mall:promotion:update') && can('mall:promotion:query') && (
          <Button key="edit" type="link" onClick={() => onOpen(row.id, false)}>
            编辑
          </Button>
        ),
        row.status === 0 && can('mall:promotion:update') && (
          <Popconfirm
            key="close"
            title="关闭后不能重新开启，确认关闭？"
            onConfirm={() => onChange(row.id, false)}
          >
            <Button type="link" disabled={closing}>
              关闭
            </Button>
          </Popconfirm>
        ),
        row.status === 1 && can('mall:promotion:delete') && (
          <Popconfirm
            key="delete"
            title="确认删除已关闭活动？"
            onConfirm={() => onChange(row.id, true)}
          >
            <Button type="link" danger disabled={closing}>
              删除
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
}

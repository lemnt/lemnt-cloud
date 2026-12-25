import { LIST_ACTION } from '@/shared/components/listActions';
import {
  ActivityEntity,
  ActivityLifecycleTag,
  ActivityTimeRange,
} from './activityListPresentation';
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
      width: 185,
      dataIndex: 'name',
      render: (_, row) => (
        <ActivityEntity
          name={row.name}
          id={row.id}
          onDetail={can('mall:promotion:query') ? () => onOpen(row.id, true) : undefined}
        />
      ),
    },
    { title: '商品', width: 136, dataIndex: 'spuName', search: false },
    { title: '秒杀价（元）', width: 103, dataIndex: 'seckillPrice', search: false },
    {
      title: '活动库存',
      width: 88,
      dataIndex: 'stock',
      search: false,
      render: (_, row) => `${row.stock}/${row.totalStock}`,
    },
    {
      title: '秒杀时段',
      width: 135,
      dataIndex: 'configId',
      search: true,
      valueType: 'select',
      fieldProps: {
        options: configs.map((row) => ({ label: row.name, value: row.id })),
      },
      renderText: (_, row) =>
        row.configIds
          .map((id) => configs.find((config) => config.id === id)?.name ?? id)
          .join('、') || '—',
    },
    {
      title: '状态',
      width: 100,
      dataIndex: 'lifecycle',
      search: false,
      render: (_, row) => <ActivityLifecycleTag row={row} seckill />,
    },
    {
      title: '活动时间',
      width: 174,
      dataIndex: 'startTime',
      search: false,
      render: (_, row) => <ActivityTimeRange start={row.startTime} end={row.endTime} />,
    },
    {
      title: '操作',
      valueType: 'option',
      width: 138,
      fixed: 'right',
      render: (_, row) => [
        row.status === 0 && can('mall:promotion:update') && can('mall:promotion:query') && (
          <Button key="edit" type="link" onClick={() => onOpen(row.id, false)}>
            {LIST_ACTION.edit}
          </Button>
        ),
        row.status === 0 && can('mall:promotion:update') && (
          <Popconfirm
            key="close"
            title="关闭后不能重新开启，确认关闭？"
            onConfirm={() => onChange(row.id, false)}
          >
            <Button type="link" disabled={closing}>
              {LIST_ACTION.close}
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
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
}

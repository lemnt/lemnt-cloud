import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { LIST_ACTION } from '@/shared/components/listActions';
import type { ProColumns } from '@ant-design/pro-components';
import { Button, Popconfirm } from 'antd';
import type { SeckillConfig } from '../types';

export interface SeckillConfigColumnActions {
  can: (permission: string) => boolean;
  closing: boolean;
  onOpen: (id: string, readOnly: boolean) => void;
  onChange: (id: string, remove: boolean) => void;
}

/** 秒杀时段列定义，操作按钮按权限与状态显隐。 */
export function seckillConfigColumns({
  can,
  closing,
  onOpen,
  onChange,
}: SeckillConfigColumnActions): ProColumns<SeckillConfig>[] {
  return [
    {
      title: '时段名称',
      dataIndex: 'name',
      width: 248,
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          description={`时段编号：${row.id}`}
          onDetail={can('mall:promotion:query') ? () => onOpen(row.id, true) : undefined}
        />
      ),
    },
    { title: '开始时间', dataIndex: 'startTime', width: 112, search: false },
    { title: '结束时间', dataIndex: 'endTime', width: 112, search: false },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      valueType: 'select',
      valueEnum: { 0: { text: '开启', status: 'Success' }, 1: { text: '关闭', status: 'Default' } },
    },
    { title: '时段编号', dataIndex: 'id', width: 180, search: false },
    { title: '关联活动', dataIndex: 'activityCount', width: 105, align: 'right', search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 116,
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
            title="关闭后该时段不再展示，确认关闭？"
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
            title="确认删除该时段？"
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

import { Table } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { areaOptions, type AreaNode } from '@/modules/system/area/api/areaApi';
import type { Template } from '../api/deliveryApi';

const MODES: Record<number, { label: string; unit: string }> = {
  1: { label: '按件', unit: '件' },
  2: { label: '按重量（kg）', unit: 'kg' },
  3: { label: '按体积（m³）', unit: 'm³' },
};

export function DeliveryTemplateDetails({ value, areas }: { value: Template; areas: AreaNode[] }) {
  const mode = MODES[value.chargeMode];
  const areaLabels = new Map<number, string>();
  function collect(nodes: ReturnType<typeof areaOptions>) {
    for (const node of nodes) {
      areaLabels.set(node.value, node.title);
      collect(node.children);
    }
  }
  collect(areaOptions(areas));
  const regionNames = (ids: number[]) =>
    ids.map((id) => (areaLabels.has(id) ? areaLabels.get(id) + '（' + id + '）' : id)).join('、');
  return (
    <>
      <AdminDetailSection
        title="基本信息"
        items={[
          { key: 'id', label: '编号', children: value.id },
          { key: 'name', label: '名称', children: value.name },
          { key: 'sort', label: '排序', children: value.sort },
          { key: 'charge-mode', label: '计费方式', children: mode?.label ?? value.chargeMode },
        ]}
      />
      <AdminDetailSection title="计费区域">
        <Table
          size="small"
          tableLayout="fixed"
          scroll={{ x: 980 }}
          pagination={false}
          rowKey="key"
          dataSource={value.charges.map((row, index) => ({ ...row, key: row.id ?? String(index) }))}
          locale={{ emptyText: '没有计费规则' }}
          columns={[
            { title: '规则编号', dataIndex: 'id', width: 175, render: (id) => id ?? '—' },
            {
              title: '配送区域',
              width: 300,
              render: (_, row) => regionNames(row.areaIds),
              onCell: () => ({ style: { overflowWrap: 'anywhere' } }),
            },
            { title: '首量（' + mode?.unit + '）', dataIndex: 'startCount', width: 120 },
            { title: '首费（元）', dataIndex: 'startPrice', width: 120 },
            { title: '续量（' + mode?.unit + '）', dataIndex: 'extraCount', width: 120 },
            { title: '续费（元）', dataIndex: 'extraPrice', width: 120 },
          ]}
        />
      </AdminDetailSection>
      <AdminDetailSection title="包邮区域">
        <Table
          size="small"
          tableLayout="fixed"
          scroll={{ x: 820 }}
          pagination={false}
          rowKey="key"
          dataSource={value.frees.map((row, index) => ({ ...row, key: row.id ?? String(index) }))}
          locale={{ emptyText: '没有包邮规则' }}
          columns={[
            { title: '规则编号', dataIndex: 'id', width: 175, render: (id) => id ?? '—' },
            {
              title: '包邮区域',
              width: 300,
              render: (_, row) => regionNames(row.areaIds),
              onCell: () => ({ style: { overflowWrap: 'anywhere' } }),
            },
            { title: '包邮数量门槛（' + mode?.unit + '）', dataIndex: 'freeCount', width: 170 },
            { title: '包邮金额门槛（元）', dataIndex: 'freePrice', width: 175 },
          ]}
        />
      </AdminDetailSection>
    </>
  );
}

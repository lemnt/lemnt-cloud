import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { Alert, Button, Card, Input, Result, Space } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminTreePanel, filterAdminTree, mapAdminTree } from '@/shared/components/AdminTreePanel';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { getAreas, type AreaNode } from '@/modules/system/area/api/areaApi';

interface AreaResult {
  id: number;
  name: string;
  path: string;
  level: number;
}

/** 只从真实地区树生成全路径，按地区名、全称或编号筛选。 */
export function flattenDeliveryAreas(nodes: AreaNode[], parent = '', level = 1): AreaResult[] {
  return nodes.flatMap((row) => {
    const path = parent ? parent + ' / ' + row.name : row.name;
    return [
      { id: row.id, name: row.name, path, level },
      ...flattenDeliveryAreas(row.children, path, level + 1),
    ];
  });
}

export default function DeliveryAreaPage() {
  const { can } = usePermission();
  const allowed = can('trade:delivery-template:list');
  const [keyword, setKeyword] = useAdminListState('keyword', '');
  const [selected, setSelected] = useAdminListState<string | undefined>('selected', undefined);
  const areas = useQuery({ queryKey: ['areas'], queryFn: getAreas, enabled: allowed });
  if (!allowed) return <Result status="403" title="没有配送地区查看权限" />;
  const all = flattenDeliveryAreas(areas.data ?? []);
  const term = keyword.trim().toLowerCase();
  const selectedRows = selected
    ? new Set(
        flattenDeliveryAreas(
          filterAdminTree(areas.data ?? [], selected, (row) => String(row.id)),
        ).map((row) => row.id),
      )
    : undefined;
  const scoped = selectedRows ? all.filter((row) => selectedRows.has(row.id)) : all;
  const rows = term
    ? scoped.filter((row) => String(row.id).includes(term) || row.path.toLowerCase().includes(term))
    : scoped;
  return (
    <AdminListPage title="城市数据">
      <Space orientation="vertical" style={{ width: '100%' }}>
        <Alert
          type="info"
          title="地区编号由系统统一维护，运费模板及自提门店使用同一份地区树。当前服务只提供读取，不支持修改、删除或导入。"
        />
        <Card size="small">
          <Space wrap>
            <Input.Search
              placeholder="按地区名称、全称或编号搜索"
              allowClear
              onSearch={setKeyword}
            />
            <Button loading={areas.isFetching} onClick={() => areas.refetch()}>
              刷新
            </Button>
          </Space>
        </Card>
        {areas.isError && (
          <Alert
            type="error"
            title="地区读取失败"
            description={String(areas.error)}
            action={<Button onClick={() => areas.refetch()}>重试</Button>}
          />
        )}
        <AdminTreePanel
          title="地区树"
          nodes={mapAdminTree(
            areas.data ?? [],
            (row) => String(row.id),
            (row) => row.name,
          )}
          selected={selected}
          onSelect={setSelected}
          loading={areas.isLoading}
        >
          <Card size="small">
            <Table<AreaResult>
              rowKey="id"
              loading={areas.isFetching}
              dataSource={rows}
              columns={[
                { title: '地区编号', dataIndex: 'id', width: 160 },
                { title: '地区名称', dataIndex: 'name', width: 180 },
                { title: '完整路径', dataIndex: 'path' },
                { title: '层级', dataIndex: 'level', width: 100 },
              ]}
              pagination={{
                defaultPageSize: 50,
                pageSizeOptions: [20, 50, 100],
                showSizeChanger: true,
                showTotal: (n) => `共 ${n} 个地区`,
              }}
            />
          </Card>
        </AdminTreePanel>
      </Space>
    </AdminListPage>
  );
}

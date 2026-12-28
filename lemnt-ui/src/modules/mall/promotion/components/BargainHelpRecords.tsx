import { useState } from 'react';
import { Result } from 'antd';
import { useQuery } from '@tanstack/react-query';
import type { ProColumns } from '@ant-design/pro-components';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { usePermission } from '@/shared/hooks/usePermission';
import { getBargainHelpPage } from '../api/bargainApi';
import type { BargainHelp } from '../types';

const columns: ProColumns<BargainHelp>[] = [
  { title: '助力编号', dataIndex: 'id', width: 176 },
  {
    title: '助力会员编号',
    dataIndex: 'userId',
    width: 176,
  },
  { title: '砍掉金额（元）', width: 138, dataIndex: 'reducePrice', align: 'right' },
];

export function BargainHelpRecords({ recordId }: { recordId: string }) {
  const { can } = usePermission();
  const allowed = can('mall:promotion:list') && can('mall:promotion:query');
  const [page, setPage] = useState({ pageNum: 1, pageSize: 20 });
  const helps = useQuery({
    queryKey: ['bargain', 'helps', recordId, page],
    queryFn: () => getBargainHelpPage({ recordId, ...page }),
    enabled: allowed,
    gcTime: 0,
  });
  if (!allowed) return <Result status="403" title="没有助力记录查询权限" />;
  return (
    <AdminProTable<BargainHelp>
      fitContent
      rowKey="id"
      columns={columns}
      search={false}
      options={false}
      toolBarRender={false}
      workspaceColumns={{}}
      knownTotal={helps.isSuccess && !helps.isFetching ? helps.data.total : undefined}
      dataSource={!helps.isError ? (helps.data?.records ?? []) : []}
      loading={helps.isFetching}
      loadError={
        helps.isError ? { description: String(helps.error), retry: helps.refetch } : undefined
      }
      pagination={{
        current: page.pageNum,
        pageSize: page.pageSize,
        pageSizeOptions: [20, 50, 100],
        total: helps.data?.total ?? 0,
        onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
      }}
    />
  );
}

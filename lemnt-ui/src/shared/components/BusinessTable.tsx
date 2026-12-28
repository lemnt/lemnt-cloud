import { Table, type TableProps } from 'antd';
import './businessTable.css';

/** 业务子表按比例分配空间。窄容器折行后，每个值仍带原列名。 */
export function BusinessTable<T extends object>({
  columns,
  className,
  scroll,
  ...props
}: TableProps<T>) {
  const total = columns?.reduce((sum, column) => sum + (Number(column.width) || 140), 0) || 1;
  return (
    <Table<T>
      {...props}
      className={['business-table', className].filter(Boolean).join(' ')}
      tableLayout="fixed"
      scroll={scroll?.y ? { y: scroll.y } : undefined}
      columns={columns?.map((column) => ({
        ...column,
        fixed: false,
        width: ((Number(column.width) || 140) / total) * 100 + '%',
        onCell: (row, index) => ({
          'aria-label': typeof column.title === 'string' ? column.title : undefined,
          ...column.onCell?.(row, index),
        }),
      }))}
    />
  );
}

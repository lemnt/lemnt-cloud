import { ProTable } from '@ant-design/pro-components';
import { Grid } from 'antd';
import type { ParamsType, ProTableProps } from '@ant-design/pro-components';

/**
 * 管理列表统一紧凑密度、搜索与分页外观。
 * 业务页显式传入的 false、受控分页、筛选及滚动尺寸保持原样。
 */
export function AdminProTable<
  DataType extends object,
  Params extends ParamsType = ParamsType,
  ValueType = 'text',
>({
  className,
  defaultSize = 'middle',
  search,
  options,
  pagination,
  scroll,
  columns,
  ...props
}: ProTableProps<DataType, Params, ValueType>) {
  const screens = Grid.useBreakpoint();
  const visibleColumnCount = columns?.filter((column) => !column.hideInTable).length ?? 0;
  // 小屏完整保留横向滚动，固定操作列不挤占可读区域。
  const displayColumns =
    screens.md === false
      ? columns?.map((column) => (column.fixed ? { ...column, fixed: undefined } : column))
      : columns;
  return (
    <ProTable<DataType, Params, ValueType>
      {...props}
      columns={displayColumns}
      className={['admin-pro-table', className].filter(Boolean).join(' ')}
      defaultSize={defaultSize}
      search={search === false ? false : { labelWidth: 'auto', ...search }}
      options={
        options === false
          ? false
          : { density: true, reload: !!props.request, setting: true, fullScreen: false, ...options }
      }
      pagination={
        pagination === false
          ? false
          : {
              defaultCurrent: 1,
              defaultPageSize: 20,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: (total) => `共 ${total} 条`,
              ...pagination,
            }
      }
      scroll={scroll ?? (visibleColumnCount >= 4 ? { x: 'max-content' } : undefined)}
    />
  );
}

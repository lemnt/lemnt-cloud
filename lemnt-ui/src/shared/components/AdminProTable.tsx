import { ProTable } from '@ant-design/pro-components';
import { AdminStateTag } from './AdminStateTag';
import { resolveTableState, isNumericMeasure } from './adminTablePresentation';
import { Grid, Tabs } from 'antd';
import type { ReactNode } from 'react';
import type { ParamsType, ProTableProps } from '@ant-design/pro-components';

export interface AdminTableStatusTabs {
  activeKey: string;
  items: { key: string; label: ReactNode }[];
  onChange: (key: string) => void;
}

type AdminProTableProps<Data extends object, Params extends ParamsType, ValueType> = ProTableProps<
  Data,
  Params,
  ValueType
> & {
  /** 同一批数据的状态筛选，显示在查询卡片之后、表格操作之前。 */
  statusTabs?: AdminTableStatusTabs;
};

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
  statusTabs,
  cardProps,
  ...props
}: AdminProTableProps<DataType, Params, ValueType>) {
  const screens = Grid.useBreakpoint();
  const visibleColumnCount = columns?.filter((column) => !column.hideInTable).length ?? 0;
  // 小屏完整保留横向滚动，固定操作列不挤占可读区域。
  const displayColumns = columns?.map((source) => {
    const column = { ...source };
    if (screens.md === false && column.fixed) column.fixed = undefined;
    if (column.align == null && isNumericMeasure(column.title)) column.align = 'right';
    if (
      column.dataIndex === 'status' &&
      column.valueEnum &&
      !column.render &&
      typeof column.valueEnum === 'object'
    ) {
      const values = column.valueEnum;
      column.render = (dom, row) => {
        const state = resolveTableState((row as { status?: unknown }).status, values);
        return state ? <AdminStateTag tone={state.tone}>{state.label}</AdminStateTag> : dom;
      };
    }
    return column;
  });
  return (
    <ProTable<DataType, Params, ValueType>
      {...props}
      columns={displayColumns}
      className={['admin-pro-table', statusTabs && 'admin-status-table', className]
        .filter(Boolean)
        .join(' ')}
      cardProps={
        statusTabs && cardProps !== false
          ? {
              ...cardProps,
              title: (
                <>
                  {cardProps?.title}
                  <Tabs {...statusTabs} className="admin-table-status-tabs" />
                </>
              ),
              headerBordered: true,
            }
          : cardProps
      }
      defaultSize={defaultSize}
      search={search === false ? false : { labelWidth: 'auto', layout: 'vertical', ...search }}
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

import './businessTable.css';
import { ProTable } from '@ant-design/pro-components';
import { AdminStateTag } from './AdminStateTag';
import {
  resolveTableState,
  isNumericMeasure,
  adminColumnKind,
  adminColumnWidth,
  formatWorkspaceCell,
} from './adminTablePresentation';
import { lastValidPage } from '@/shared/listContext/listContextMemory';
import { useAdminTableContext } from './useAdminTableContext';
import { AdminRowActions } from './AdminRowActions';
import { isValidElement, useEffect, useState } from 'react';
import { Alert, Button, Empty, Grid, Tabs } from 'antd';
import type { ReactNode } from 'react';
import type {
  ColumnsState,
  ParamsType,
  ProColumns,
  ProTableProps,
} from '@ant-design/pro-components';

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
  /** 业务表格按可用宽度布局，系统列表仍采用原滚动策略。 */
  fitContent?: boolean;
  /** 主列表显式开启：仅当前登录会话记住已提交筛选与分页。 */
  rememberContext?: string;
  rememberScope?: string;
  /** 只有已成功取得的总条数才可用于处理页尾删除，不能以失败或加载中的零值裁剪页码。 */
  knownTotal?: number;
  /** 运营列表显式开启：尊重业务列宽，低频列可通过原生列设置重新显示。 */
  workspaceColumns?: { defaultHidden?: readonly string[] };
  /** 受控运营列表读取失败与真实空列表分开显示，保留原筛选和已加载的数据。 */
  loadError?: { title?: ReactNode; description?: ReactNode; retry: () => unknown };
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
  fitContent = false,
  defaultSize = 'middle',
  search,
  options,
  pagination,
  scroll,
  columns,
  statusTabs,
  cardProps,
  rememberContext,
  rememberScope,
  knownTotal,
  workspaceColumns,
  columnsState,
  loadError,
  ...props
}: AdminProTableProps<DataType, Params, ValueType>) {
  const screens = Grid.useBreakpoint();
  const defaults: Record<string, ColumnsState> = Object.fromEntries(
    (workspaceColumns?.defaultHidden ?? []).map((key) => [key, { show: false }]),
  );
  const [selectedColumns, setSelectedColumns] = useState<Record<string, ColumnsState>>(
    () => defaults,
  );
  const tableColumnsState = workspaceColumns
    ? {
        defaultValue: defaults,
        value: selectedColumns,
        // ProTable can notify from its own state updater; defer the parent update.
        onChange: (map: Record<string, ColumnsState>) =>
          queueMicrotask(() => setSelectedColumns(map)),
        ...columnsState,
      }
    : columnsState;
  const columnIsVisible = (column: ProColumns<DataType, ValueType>) => {
    if (column.hideInTable) return false;
    const key = column.key ?? column.dataIndex;
    return (
      !workspaceColumns ||
      key == null ||
      tableColumnsState?.value?.[Array.isArray(key) ? key.join('-') : String(key)]?.show !== false
    );
  };
  const remembered = useAdminTableContext(rememberContext, rememberScope, {
    ...props,
    pagination,
    search,
  });
  const rememberedPagination = remembered.pagination;
  useEffect(() => {
    if (
      pagination === false ||
      !pagination ||
      knownTotal === undefined ||
      !Number.isSafeInteger(knownTotal) ||
      knownTotal < 0
    )
      return;
    const current = pagination.current;
    const size = pagination.pageSize;
    if (
      !current ||
      !size ||
      !Number.isSafeInteger(current) ||
      !Number.isSafeInteger(size) ||
      size < 1
    )
      return;
    const last = lastValidPage(knownTotal, size);
    if (last !== undefined && current > last) pagination.onChange?.(last, size);
  }, [pagination, knownTotal]);
  const visible = columns?.filter(columnIsVisible) ?? [];
  // 默认一列核心实体/文本吸收剩余宽度，避免金额、状态、操作平均摊宽。
  const flexible = visible.find(
    (column) =>
      !column.fixed &&
      !column.children?.length &&
      ['entity', 'long'].includes(adminColumnKind(column.title)),
  );
  let contentWidth = 0;
  // 先按字段类型计算宽度，业务表格再按可见列换算为比例。
  const displayColumns = columns?.map((source) => {
    const column = { ...source };
    if (!column.hideInTable && !column.children?.length) {
      const action =
        column.valueType === 'option' ||
        (column.title === '操作' && !column.dataIndex && !!column.render);
      const kind = adminColumnKind(column.title, action);
      const width =
        workspaceColumns && typeof column.width === 'number' && column.width > 0
          ? column.width
          : adminColumnWidth(
              kind,
              column.title,
              typeof column.width === 'number' || typeof column.width === 'string'
                ? column.width
                : undefined,
            );
      if (columnIsVisible(source)) contentWidth += typeof width === 'number' ? width : 128;
      column.className = [column.className, `admin-column-${kind}`].filter(Boolean).join(' ');
      if (source === flexible && typeof width === 'number' && !column.fixed && !workspaceColumns) {
        column.width = undefined;
        column.minWidth = width;
      } else {
        column.width = width;
      }
      if (
        column.ellipsis === undefined &&
        !column.render &&
        !column.renderText &&
        !column.valueEnum &&
        (kind === 'long' || kind === 'entity')
      )
        column.ellipsis = { showTitle: true };
      if (
        workspaceColumns &&
        !column.render &&
        !column.renderText &&
        !column.valueEnum &&
        (column.valueType === undefined || column.valueType === 'text') &&
        (typeof column.dataIndex === 'string' || typeof column.dataIndex === 'number') &&
        typeof column.title === 'string' &&
        /(?:（元）|\(元\)|时间)$/.test(column.title)
      ) {
        const index = column.dataIndex;
        const title = column.title;
        column.render = (dom, row) => formatWorkspaceCell(title, Reflect.get(row, index)) ?? dom;
      }
      if (action && column.render) {
        const render = column.render;
        column.render = (...args) => {
          const value = render(...args);
          if (
            value &&
            typeof value === 'object' &&
            !isValidElement(value) &&
            !Array.isArray(value) &&
            'props' in value &&
            'children' in value
          )
            return { ...value, children: <AdminRowActions>{value.children}</AdminRowActions> };
          return <AdminRowActions>{value as ReactNode}</AdminRowActions>;
        };
      }
    }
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
  const minScrollWidth = contentWidth + (props.rowSelection ? 48 : 0) + (props.expandable ? 48 : 0);
  const x =
    typeof scroll?.x === 'number'
      ? Math.max(scroll.x, minScrollWidth)
      : scroll?.x === undefined || scroll.x === 'max-content'
        ? minScrollWidth || undefined
        : scroll.x;
  if (fitContent && contentWidth) {
    for (const column of displayColumns ?? []) {
      if (column.hideInTable) continue;
      const title = column.title;
      const onCell = column.onCell;
      if (typeof title === 'string') {
        column.onCell = (row, index) => ({ 'aria-label': title, ...onCell?.(row, index) });
      }
      column.fixed = false;
      column.width = ((Number(column.width ?? column.minWidth) || 128) * 100) / contentWidth + '%';
      column.minWidth = undefined;
    }
  }
  const displayScroll = fitContent
    ? undefined
    : visible.length >= 2 || scroll
      ? { ...scroll, x }
      : undefined;
  return (
    <>
      {loadError && (
        <Alert
          type="error"
          showIcon
          title={loadError.title ?? '列表读取失败'}
          description={loadError.description}
          action={
            <Button size="small" loading={props.loading === true} onClick={() => loadError.retry()}>
              重试
            </Button>
          }
        />
      )}
      <ProTable<DataType, Params, ValueType>
        {...props}
        locale={
          workspaceColumns
            ? {
                emptyText:
                  props.loading === true ? null : loadError ? (
                    '读取失败，重试后查看'
                  ) : (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无可显示记录" />
                  ),
                ...props.locale,
              }
            : props.locale
        }
        actionRef={remembered.actionRef}
        request={remembered.request}
        onSubmit={remembered.onSubmit}
        onReset={remembered.onReset}
        formRef={remembered.formRef}
        columns={displayColumns}
        columnsState={tableColumnsState}
        className={[
          'admin-pro-table',
          fitContent && 'business-table',
          statusTabs && 'admin-status-table',
          workspaceColumns && 'admin-operations-table',
          className,
        ]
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
            : {
                density: true,
                reload: !!props.request,
                setting: true,
                fullScreen: false,
                ...options,
              }
        }
        pagination={
          rememberedPagination === false
            ? false
            : {
                defaultCurrent: 1,
                defaultPageSize: 20,
                showSizeChanger: true,
                pageSizeOptions: [10, 20, 50, 100],
                showTotal: (total) =>
                  loadError
                    ? '读取失败'
                    : workspaceColumns && props.loading === true
                      ? '加载中'
                      : `共 ${total} 条`,
                ...rememberedPagination,
              }
        }
        tableLayout={props.tableLayout ?? 'fixed'}
        scroll={displayScroll}
      />
    </>
  );
}

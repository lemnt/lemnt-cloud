import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminProTable } from './AdminProTable';
import type { ProColumns, ProTableProps } from '@ant-design/pro-components';

interface Row {
  id: string;
  name: string;
}
const { renderTable, screens } = vi.hoisted(() => ({
  renderTable: vi.fn(),
  screens: { md: true },
}));
vi.mock('@ant-design/pro-components', () => ({
  ProTable: (props: ProTableProps<Row, Record<string, unknown>>) => {
    renderTable(props);
    return <div>列表</div>;
  },
}));
vi.mock('antd', () => ({
  Grid: { useBreakpoint: () => screens },
  Tabs: () => <div>状态标签</div>,
  Empty: () => <div>暂无可显示记录</div>,
  Alert: () => <div>列表读取失败</div>,
  Button: () => <button>重试</button>,
}));

const columns: ProColumns<Row>[] = [
  { title: '编号', dataIndex: 'id' },
  { title: '名称', dataIndex: 'name' },
  { title: '信息', dataIndex: 'name' },
  { title: '操作', fixed: 'right', width: 120, valueType: 'option' },
  { title: '搜索条件', dataIndex: 'name', hideInTable: true },
];

it('标准列表提供默认密度、搜索、操作栏与分页，并保持业务请求', () => {
  const request = vi.fn();
  renderToStaticMarkup(<AdminProTable<Row> columns={columns} request={request} rowKey="id" />);
  expect(renderTable).toHaveBeenLastCalledWith(
    expect.objectContaining({
      className: 'admin-pro-table',
      defaultSize: 'middle',
      search: { labelWidth: 'auto', layout: 'vertical' },
      options: { density: true, reload: true, setting: true, fullScreen: false },
      pagination: expect.objectContaining({
        defaultCurrent: 1,
        defaultPageSize: 20,
        showSizeChanger: true,
        pageSizeOptions: [10, 20, 50, 100],
      }),
      scroll: { x: 732 },
      tableLayout: 'fixed',
      request,
      rowKey: 'id',
      columns: [
        expect.objectContaining({ title: '编号', width: 164 }),
        expect.objectContaining({ title: '名称', minWidth: 224, width: undefined }),
        expect.objectContaining({ title: '信息', width: 224 }),
        expect.objectContaining({ title: '操作', width: 120 }),
        columns[4],
      ],
    }),
  );
});

it('业务页禁用搜索、分页、操作栏时仍然禁用', () => {
  renderToStaticMarkup(
    <AdminProTable<Row> columns={columns} search={false} options={false} pagination={false} />,
  );
  expect(renderTable).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: false, options: false, pagination: false }),
  );
});

it('受控分页、选项、搜索及自定义横向滚动覆盖默认值', () => {
  const onChange = vi.fn();
  const onSubmit = vi.fn();
  renderToStaticMarkup(
    <AdminProTable<Row>
      columns={columns}
      defaultSize="large"
      search={{ labelWidth: 72 }}
      options={{ reload: false }}
      pagination={{ current: 3, pageSize: 10, total: 99, showSizeChanger: false, onChange }}
      scroll={{ x: 800 }}
      onSubmit={onSubmit}
    />,
  );
  expect(renderTable).toHaveBeenLastCalledWith(
    expect.objectContaining({
      defaultSize: 'large',
      search: { labelWidth: 72, layout: 'vertical' },
      options: expect.objectContaining({ reload: false }),
      pagination: expect.objectContaining({
        current: 3,
        pageSize: 10,
        total: 99,
        showSizeChanger: false,
        onChange,
      }),
      scroll: { x: 800 },
      onSubmit,
    }),
  );
});

it('受控数据源列表默认不显示无效的刷新按钮', () => {
  renderToStaticMarkup(<AdminProTable<Row> columns={columns} dataSource={[]} />);
  expect(renderTable).toHaveBeenLastCalledWith(
    expect.objectContaining({ options: expect.objectContaining({ reload: false }) }),
  );
  renderToStaticMarkup(
    <AdminProTable<Row> columns={columns} dataSource={[]} options={{ reload: true }} />,
  );
  expect(renderTable).toHaveBeenLastCalledWith(
    expect.objectContaining({ options: expect.objectContaining({ reload: true }) }),
  );
});

it('小屏取消固定操作列，保留宽度和原数据列定义', () => {
  screens.md = false;
  try {
    renderToStaticMarkup(<AdminProTable<Row> columns={columns} />);
    const props = renderTable.mock.lastCall?.[0] as ProTableProps<Row, Record<string, unknown>>;
    expect(props.columns?.[3]).toMatchObject({ title: '操作', width: 120, fixed: undefined });
    expect(columns[3].fixed).toBe('right');
    expect(props.scroll).toEqual({ x: 732 });
  } finally {
    screens.md = true;
  }
});

it('状态标签作为原生表格卡片头，保留搜索、分页及业务操作', () => {
  const onChange = vi.fn();
  const onSubmit = vi.fn();
  const toolBarRender = vi.fn();
  renderToStaticMarkup(
    <AdminProTable<Row>
      columns={columns}
      statusTabs={{
        activeKey: 'active',
        items: [{ key: 'active', label: '启用' }],
        onChange,
      }}
      toolBarRender={toolBarRender}
      onSubmit={onSubmit}
      cardProps={{ title: '数据' }}
    />,
  );
  const props = renderTable.mock.lastCall?.[0] as ProTableProps<Row, Record<string, unknown>>;
  expect(props.className).toBe('admin-pro-table admin-status-table');
  expect(props.cardProps).toMatchObject({ headerBordered: true });
  expect(props.toolBarRender).toBe(toolBarRender);
  expect(props.onSubmit).toBe(onSubmit);
  expect(props.search).toEqual({ labelWidth: 'auto', layout: 'vertical' });
});

it('运营工作区仅统计默认可见列且保留原生列设置，普通表不改变列宽', () => {
  const compact: ProColumns<Row>[] = [
    { title: '编号', dataIndex: 'id', width: 100 },
    { title: '名称', dataIndex: 'name', width: 180 },
    { title: '辅助信息', key: 'optional', width: 220 },
    { title: '操作', key: 'action', valueType: 'option', fixed: 'right', width: 152 },
  ];
  renderToStaticMarkup(
    <AdminProTable<Row> columns={compact} workspaceColumns={{ defaultHidden: ['optional'] }} />,
  );
  expect(renderTable).toHaveBeenLastCalledWith(
    expect.objectContaining({
      scroll: { x: 432 },
      columnsState: expect.objectContaining({
        defaultValue: { optional: { show: false } },
        value: { optional: { show: false } },
      }),
      columns: expect.arrayContaining([
        expect.objectContaining({ title: '编号', width: 100 }),
        expect.objectContaining({ title: '辅助信息', width: 220 }),
      ]),
    }),
  );
  renderToStaticMarkup(<AdminProTable<Row> columns={compact} />);
  expect(renderTable).toHaveBeenLastCalledWith(expect.objectContaining({ scroll: { x: 764 } }));
});

it('运营列表失败和加载态不冒充空结果，普通表保留原行为', () => {
  const retry = vi.fn();
  const html = renderToStaticMarkup(
    <AdminProTable<Row> columns={columns} workspaceColumns={{}} loadError={{ retry }} />,
  );
  expect(html).toContain('列表读取失败');
  const props = renderTable.mock.lastCall?.[0] as ProTableProps<Row, Record<string, unknown>>;
  expect(props.locale?.emptyText).toBe('读取失败，重试后查看');
  renderToStaticMarkup(<AdminProTable<Row> columns={columns} workspaceColumns={{}} loading />);
  expect(renderTable.mock.lastCall?.[0].locale.emptyText).toBeNull();
  renderToStaticMarkup(<AdminProTable<Row> columns={columns} />);
  expect(renderTable.mock.lastCall?.[0].locale).toBeUndefined();
});

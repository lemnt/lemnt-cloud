import { Button, Dropdown, Popconfirm, Space } from 'antd';
import { expect, it, vi } from 'vitest';
import { AdminRowActions, partitionListActions } from './AdminRowActions';
import { renderToStaticMarkup } from 'react-dom/server';
import { LIST_ACTION } from './listActions';

it('标准词汇明确区分编辑、详情、恢复与永久删除', () => {
  expect(LIST_ACTION.detail).toBe('详情');
  expect(LIST_ACTION.edit).toBe('编辑');
  expect(LIST_ACTION.remove).toBe('删除');
  expect(LIST_ACTION.permanentDelete).toBe('永久删除');
  expect(LIST_ACTION.restore).toBe('恢复');
});

it('过滤不可见权限项，只展开布局，两个主按钮之外的操作保留原确认与回调', () => {
  const confirm = vi.fn();
  const other = vi.fn();
  const result = partitionListActions(
    <Space>
      {false}
      <Button key="detail">{LIST_ACTION.detail}</Button>
      <Popconfirm key="delete" title="确认删除？" onConfirm={confirm}>
        <Button type="link" danger>
          {LIST_ACTION.remove}
        </Button>
      </Popconfirm>
      <>
        <Button key="edit">{LIST_ACTION.edit}</Button>
        {null}
        <Button key="ship" onClick={other} disabled>
          登记发货
        </Button>
      </>
    </Space>,
  );
  expect(result.primary.map((node) => node.props.children)).toEqual(['详情', '编辑']);
  expect(result.overflow).toHaveLength(2);
  expect(result.overflow[0].type).toBe(Popconfirm);
  expect(result.overflow[0].props).toMatchObject({ onConfirm: confirm, title: '确认删除？' });
  expect(result.overflow[1].props).toMatchObject({ onClick: other, disabled: true });
  expect(confirm).not.toHaveBeenCalled();
  expect(other).not.toHaveBeenCalled();
});

it('已有更多菜单（系统用户/角色）不产生重复的更多入口', () => {
  const result = partitionListActions([
    <Button key="edit">编辑</Button>,
    <Button key="scope">数据权限</Button>,
    <Dropdown key="more" menu={{ items: [{ key: 'user', label: '分配用户' }] }}>
      <Button type="link">更多</Button>
    </Dropdown>,
  ]);
  expect(result.primary).toHaveLength(2);
  expect(result.overflow).toEqual([]);
  expect(result.existing?.type).toBe(Dropdown);
});
it('首屏只展示两个业务动作和更多；不足两个时不渲染空菜单', () => {
  const html = renderToStaticMarkup(
    <AdminRowActions>
      <Button type="link">详情</Button>
      <Button type="link">编辑</Button>
      <Button type="link">其他动作</Button>
      <Button type="link" danger>
        删除
      </Button>
    </AdminRowActions>,
  );
  expect(html).toContain('详情');
  expect(html).toContain('编辑');
  expect(html).toContain('aria-label="更多操作"');
  expect(html).not.toContain('其他动作');
  expect(html).not.toContain('删除');
  expect(
    renderToStaticMarkup(
      <AdminRowActions>
        <Button type="link">详情</Button>
      </AdminRowActions>,
    ),
  ).not.toContain('更多操作');
});

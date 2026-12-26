import { useEffect, useRef, useState } from 'react';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Dropdown,
  Empty,
  Input,
  List,
  Modal,
  Segmented,
  Space,
  Spin,
  Typography,
} from 'antd';
import { useNavigate } from 'react-router-dom';
import { homeShortcuts } from '@/modules/home/homeNavigation';
import { getSpuList } from '@/modules/mall/catalog/api/catalogApi';
import { getOrders } from '@/modules/trade/fulfillment/api/fulfillmentApi';
import { pages } from '@/router/routes';
import { useSession } from '@/stores/userStore';
import { usePermission } from '@/shared/hooks/usePermission';
import type { MenuRoute } from '@/router/menu';
import styles from './workspaceActions.module.css';

type Scope = 'menu' | 'product' | 'order';

const CREATE_ENTRIES = [
  {
    title: '新增商品',
    menu: 'mall/spu/index',
    path: '/mall/spu/edit',
    permissions: [
      'product:spu:list',
      'product:spu:add',
      'product:category:list',
      'product:brand:list',
      'trade:delivery-template:query',
      'product:spec:query',
      'product:spec-value:query',
    ],
  },
  {
    title: '新增优惠券',
    menu: 'mall/coupon/index',
    path: '/mall/coupon/edit',
    permissions: ['mall:coupon-template:list', 'mall:coupon-template:add'],
  },
  {
    title: '新增文章',
    menu: 'mall/promotion/article/index',
    path: '/mall/promotion/article/edit',
    permissions: ['mall:promotion:list', 'mall:promotion:query', 'mall:promotion:create'],
  },
] as const;

export function workspaceCreateEntries(menus: MenuRoute[], can: (permission: string) => boolean) {
  return CREATE_ENTRIES.filter(
    (entry) => entry.permissions.every(can) && homeShortcuts(menus, [entry.menu]).length > 0,
  );
}

/** 功能搜索来自真实菜单；商品/订单查询只在用户明确提交搜索、且已有权限时请求。 */
export function WorkspaceActions() {
  const navigate = useNavigate();
  const menus = useSession((state) => state.menus);
  const { can } = usePermission();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<Scope>('menu');
  const [inputs, setInputs] = useState({ menu: '', product: '', order: '' });
  const input = inputs[scope];
  const [active, setActive] = useState(-1);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active >= 0)
      results.current?.querySelectorAll('button')[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  const [term, setTerm] = useState('');
  const allowedProduct =
    can('product:spu:list') &&
    can('product:spu:query') &&
    homeShortcuts(menus, ['mall/spu/index']).length > 0;
  const allowedOrder =
    can('trade:fulfillment:list') &&
    can('trade:fulfillment:query') &&
    homeShortcuts(menus, ['trade/order/index']).length > 0;
  const products = useQuery({
    queryKey: ['workspace-search', 'spu', term],
    queryFn: () => getSpuList({ keyword: term, pageNum: 1, pageSize: 5 }),
    enabled: open && scope === 'product' && allowedProduct && term.length > 0,
  });
  const orders = useQuery({
    queryKey: ['workspace-search', 'order', term],
    queryFn: () => getOrders({ orderNo: term, pageNum: 1, pageSize: 5 }),
    enabled: open && scope === 'order' && allowedOrder && term.length > 0 && term.length <= 40,
  });
  const shortcuts = homeShortcuts(menus, Object.keys(pages));
  const search = input.trim().toLocaleLowerCase();
  const menuResults = shortcuts
    .filter(
      (item) =>
        item.title.toLocaleLowerCase().includes(search) ||
        item.path.toLocaleLowerCase().includes(search),
    )
    .slice(0, 12);
  const creates = workspaceCreateEntries(menus, can);
  function go(path: string) {
    setActive(-1);
    setOpen(false);
    navigate(path);
  }
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !event.repeat) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  const searchRows =
    scope === 'menu'
      ? menuResults.map((item) => ({
          key: item.path,
          title: item.title,
          subtitle: item.path,
          path: item.path,
        }))
      : scope === 'product' && allowedProduct && term && !products.isError
        ? (products.data?.data ?? []).map((item) => ({
            key: item.id,
            title: item.name,
            subtitle: item.code,
            path: '/mall/spu/detail?id=' + encodeURIComponent(item.id),
          }))
        : scope === 'order' && allowedOrder && term && !orders.isError
          ? (orders.data?.records ?? []).map((item) => ({
              key: item.orderNo,
              title: item.orderNo,
              subtitle: '¥ ' + item.totalAmount,
              path: '/trade/order/detail?orderNo=' + encodeURIComponent(item.orderNo),
            }))
          : [];
  const query = scope === 'product' ? products : orders;
  return (
    <Space size={8} className={styles.actions}>
      <Button
        icon={<SearchOutlined />}
        onClick={() => setOpen(true)}
        aria-label="全局搜索"
        className={styles.searchButton}
      >
        <span className={styles.desktopLabel}>
          搜索功能、商品、订单{' '}
          <kbd>
            {typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
              ? '⌘ K'
              : 'Ctrl K'}
          </kbd>
        </span>
      </Button>
      {creates.length > 0 && (
        <Dropdown
          menu={{
            items: creates.map((entry) => ({ key: entry.path, label: entry.title })),
            onClick: ({ key }) => go(key),
          }}
          trigger={['click']}
        >
          <Button icon={<PlusOutlined />} aria-label="快捷新建" className={styles.createButton}>
            <span className={styles.desktopLabel}>快捷新建</span>
          </Button>
        </Dropdown>
      )}
      <Modal
        open={open}
        title="全局搜索"
        footer={null}
        onCancel={() => {
          setOpen(false);
          setActive(-1);
        }}
        width={600}
        destroyOnHidden
      >
        <Space orientation="vertical" size="middle" className={styles.modalBody}>
          <Segmented<Scope>
            value={scope}
            options={[
              { label: '功能', value: 'menu' },
              ...(allowedProduct ? [{ label: '商品', value: 'product' as const }] : []),
              ...(allowedOrder ? [{ label: '订单', value: 'order' as const }] : []),
            ]}
            onChange={(value) => {
              setScope(value);
              setTerm('');
              setActive(-1);
            }}
          />
          <Input.Search
            autoFocus
            value={input}
            onChange={(event) => {
              setInputs({ ...inputs, [scope]: event.target.value });
              setActive(-1);
              setTerm('');
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || !searchRows.length) return;
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                setActive(
                  event.key === 'ArrowDown'
                    ? (active + 1) % searchRows.length
                    : active <= 0
                      ? searchRows.length - 1
                      : active - 1,
                );
              }
            }}
            onSearch={(value) => {
              const selected =
                searchRows[active] ??
                (scope === 'menu' && value.trim() ? searchRows[0] : undefined);
              if (selected) return go(selected.path);
              if (scope !== 'menu') setTerm(value.trim());
            }}
            maxLength={scope === 'order' ? 40 : 200}
            placeholder={
              scope === 'menu'
                ? '搜索已授权功能名称或路径'
                : scope === 'product'
                  ? '输入商品名称 / 编码 / ID'
                  : '输入完整订单编号'
            }
            enterButton={scope !== 'menu' ? '搜索' : undefined}
          />
          {scope !== 'menu' && term && query.isError && (
            <Alert
              type="error"
              title="查询失败"
              action={<Button onClick={() => query.refetch()}>重试</Button>}
            />
          )}
          <div ref={results} className={styles.results}>
            {!(scope !== 'menu' && term && query.isError) && (
              <Spin spinning={scope !== 'menu' && !!term && query.isFetching}>
                <List
                  dataSource={searchRows}
                  locale={{
                    emptyText:
                      scope !== 'menu' && term && query.isFetching ? (
                        '搜索中…'
                      ) : (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={
                            scope === 'menu' || term ? '未找到可访问结果' : '请输入关键词并搜索'
                          }
                        />
                      ),
                  }}
                  renderItem={(row, index) => (
                    <List.Item>
                      <button
                        type="button"
                        className={styles.result}
                        data-active={active === index}
                        onClick={() => go(row.path)}
                      >
                        <span>
                          <Typography.Text strong>{row.title}</Typography.Text>
                          <span className={styles.meta}>{row.subtitle}</span>
                        </span>
                        <span>打开</span>
                      </button>
                    </List.Item>
                  )}
                />
              </Spin>
            )}
          </div>
        </Space>
      </Modal>
    </Space>
  );
}

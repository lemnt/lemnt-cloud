import { App, Button, Popconfirm, Result, Space, Typography, Alert, Card } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { refreshSystemCache, type SystemCacheKind } from '../api/cacheApi';

const CACHE_ACTIONS = [
  {
    kind: 'configuration',
    permission: 'system:config:remove',
    title: '系统参数缓存',
    description: '重新加载系统参数配置缓存，不删除数据库中的参数。',
  },
  {
    kind: 'dictionary',
    permission: 'system:dict:remove',
    title: '数据字典缓存',
    description: '重新加载字典类型与条目缓存，不删除数据库中的字典。',
  },
] as const;

export default function CachePage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const refresh = useMutation({ mutationFn: refreshSystemCache });
  const allowed = CACHE_ACTIONS.filter((item) => can(item.permission));
  if (!allowed.length) return <Result status="403" title="没有系统缓存刷新权限" />;
  async function handleRefresh(kind: SystemCacheKind) {
    const action = CACHE_ACTIONS.find((item) => item.kind === kind);
    if (!action || !can(action.permission) || refresh.isPending) return;
    try {
      await refresh.mutateAsync(kind);
      message.success(`${action.title}已刷新`);
    } catch (error) {
      message.error(String(error));
    }
  }
  return (
    <AdminListPage title="缓存维护">
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <Alert
          type="info"
          showIcon
          title="仅支持指定系统缓存刷新"
          description="此页不清空 Redis 全库、订单、会员、文件或其他业务数据。每项刷新均需确认。"
        />
        {allowed.map((action) => (
          <Card key={action.kind} title={action.title} size="small">
            <Space wrap>
              <Typography.Text>{action.description}</Typography.Text>
              <Popconfirm
                title={`确认刷新${action.title}？`}
                description="不删除持久化数据；请在确定需要重新加载缓存时执行。"
                disabled={refresh.isPending}
                onConfirm={() => handleRefresh(action.kind)}
              >
                <Button
                  type="primary"
                  disabled={refresh.isPending}
                  loading={refresh.isPending && refresh.variables === action.kind}
                >
                  刷新缓存
                </Button>
              </Popconfirm>
            </Space>
          </Card>
        ))}
      </Space>
    </AdminListPage>
  );
}

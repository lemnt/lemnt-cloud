import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { Result } from 'antd';
import { BrokerageConfigPanel } from '../components/BrokerageConfigPanel';

/** 独立分销配置菜单与分销员列表各自遵循原有后台权限。 */
export function BrokerageConfigPage() {
  const { can } = usePermission();
  if (!can('trade:config:query')) return <Result status="403" title="没有交易配置查询权限" />;
  return (
    <AdminListPage title="分销配置">
      <BrokerageConfigPanel />
    </AdminListPage>
  );
}

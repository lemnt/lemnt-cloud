import { Result, Tabs } from 'antd';
import GiftReceiptsPanel from './GiftReceiptsPanel';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import CouponRecordsPanel from './CouponRecordsPanel';

/** 会员持券管理独立于模板编辑权限。 */
export default function CouponRecordPage() {
  const { can } = usePermission();
  if (!can('mall:coupon:list')) return <Result status="403" title="没有优惠券查询权限" />;
  return (
    <AdminListPage title="会员优惠券">
      <Tabs
        items={[
          { key: 'issued', label: '会员持券', children: <CouponRecordsPanel /> },
          { key: 'gifts', label: '活动赠券补偿', children: <GiftReceiptsPanel /> },
        ]}
      />
    </AdminListPage>
  );
}

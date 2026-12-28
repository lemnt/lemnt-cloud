import { MemberQuickLink } from '@/modules/member/account/components/MemberQuickLink';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Descriptions, Drawer, Empty, Space, Spin, Typography } from 'antd';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { QuickProgress } from './QuickProgress';
import { FulfillmentStatus } from './FulfillmentStatus';
import { usePermission } from '@/shared/hooks/usePermission';
import { getOrder, getOrderLogs } from '../api/fulfillmentApi';
import { canShip, fulfillmentHint, fulfillmentKeys } from '../constants';
import type { OrderSummary } from '../types';
import styles from '../fulfillment.module.css';

/** 售后列表只提供订单号，订单列表还可在加载时展示已有摘要。 */
export function OrderQuickPanel({
  order,
  onClose,
  onDetail,
  onShip,
}: {
  order: OrderSummary | Pick<OrderSummary, 'orderNo'>;
  onClose: () => void;
  onDetail: () => void;
  onShip?: (order: Pick<OrderSummary, 'orderNo' | 'deliveryType'>) => void;
}) {
  const { can } = usePermission();

  const allowed = can('trade:fulfillment:list') && can('trade:fulfillment:query');
  const detail = useQuery({
    queryKey: fulfillmentKeys.detail(order.orderNo),
    queryFn: () => getOrder(order.orderNo),
    enabled: allowed,
    gcTime: 0,
  });
  const logs = useQuery({
    queryKey: fulfillmentKeys.logs(order.orderNo),
    queryFn: () => getOrderLogs(order.orderNo),
    enabled: allowed && detail.isSuccess,
    gcTime: 0,
  });
  if (!allowed) return null;
  const current = detail.isError ? undefined : detail.data;
  const summary = current ?? ('status' in order ? order : undefined);
  const body = (
    <div className={styles.quickBody}>
      <div>
        <Typography.Title level={5} className={styles.quickNumber}>
          {order.orderNo}
        </Typography.Title>
        {'createTime' in order && (
          <Typography.Text type="secondary">{order.createTime}</Typography.Text>
        )}
      </div>
      {detail.isError && (
        <Alert
          type="error"
          title="订单详情读取失败"
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      )}
      {summary && (
        <div className={styles.quickSummary}>
          <FulfillmentStatus status={summary.status} />
          <Typography.Text strong>¥ {summary.totalAmount}</Typography.Text>
        </div>
      )}
      {current ? (
        <>
          {fulfillmentHint(current) && (
            <Typography.Text strong>{fulfillmentHint(current)}</Typography.Text>
          )}
          <Descriptions
            size="small"
            column={1}
            items={[
              {
                key: 'member',
                label: '会员编号',
                children: <MemberQuickLink id={current.memberId} />,
              },
              {
                key: 'inventory',
                label: '库存确认',
                children: current.inventoryConfirmed ? '完成' : '未完成',
              },
              { key: 'refund', label: '待处理售后', children: current.activeRefund ? '有' : '无' },
              {
                key: 'shipping',
                label: '物流',
                children:
                  current.deliveryType === 2
                    ? '门店自提'
                    : current.shipment
                      ? current.shipment.trackingNo
                      : '暂无运单',
              },
            ]}
          />
          <div className={styles.quickDivider}>
            <Typography.Text strong>订单商品</Typography.Text>
            {current.items.length ? (
              current.items.slice(0, 5).map((item, index) => (
                <div
                  className={styles.quickItem}
                  key={item.orderItemId ?? `${item.productId}:${index}`}
                >
                  <AdminEntityCell
                    compact
                    title={item.spuName || item.productName}
                    description={`${item.specs?.map((spec) => spec.specValueName).join(' / ') || item.productCode} · × ${item.quantity}`}
                    image={item.picUrl ?? null}
                  />
                  <Typography.Text strong>原价 ¥{item.lineAmount}</Typography.Text>
                </div>
              ))
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无商品明细" />
            )}
            {current.items.length > 5 && (
              <Typography.Text type="secondary">其余商品请查看完整详情</Typography.Text>
            )}
          </div>
          <QuickProgress logs={logs} fallback="订单状态变更" />
        </>
      ) : detail.isLoading ? (
        <Spin />
      ) : null}
      <Space wrap className={styles.quickFooter}>
        <Button onClick={onDetail}>完整详情</Button>
        {onShip &&
          can('trade:fulfillment:ship') &&
          current &&
          canShip(current) &&
          !detail.isFetching && (
            <Button type="primary" onClick={() => onShip(current)}>
              登记发货
            </Button>
          )}
      </Space>
    </div>
  );
  return (
    <Drawer open title="订单快捷查看" onClose={onClose} size="min(480px, 100vw)">
      {body}
    </Drawer>
  );
}

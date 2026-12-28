import { MemberQuickLink } from '@/modules/member/account/components/MemberQuickLink';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Descriptions, Drawer, Spin, Typography } from 'antd';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { getAfterSale, getAfterSaleLogs } from '../api/fulfillmentApi';
import { fulfillmentKeys } from '../constants';
import type { RefundRequest } from '../types';
import { FulfillmentStatus } from './FulfillmentStatus';
import { QuickProgress } from './QuickProgress';
import styles from '../fulfillment.module.css';

/** 从售后列表打开，先展示单号和申请金额，再读取最新详情与进度。 */
export function AfterSaleQuickPanel({
  sale,
  onClose,
  onDetail,
}: {
  sale: RefundRequest;
  onClose: () => void;
  onDetail: () => void;
}) {
  const no = sale.refundNo;
  const detail = useQuery({
    queryKey: fulfillmentKeys.afterSale(no),
    queryFn: () => getAfterSale(no),
    gcTime: 0,
  });
  const logs = useQuery({
    queryKey: fulfillmentKeys.afterSaleLogs(no),
    queryFn: () => getAfterSaleLogs(no),
    enabled: detail.isSuccess,
    gcTime: 0,
  });
  const current = detail.isError ? undefined : detail.data;
  return (
    <Drawer open title="售后快捷查看" onClose={onClose} size="min(480px, 100vw)">
      <div className={styles.quickBody}>
        <div>
          <Typography.Title level={5} className={styles.quickNumber}>
            {no}
          </Typography.Title>
          <Typography.Text type="secondary">{sale.requestedAt}</Typography.Text>
        </div>
        <div className={styles.quickSummary}>
          <FulfillmentStatus status={current?.status ?? sale.status} />
          <Typography.Text strong>¥ {current?.amount ?? sale.amount}</Typography.Text>
        </div>
        {detail.isError ? (
          <Alert
            type="error"
            title="售后详情读取失败"
            action={<Button onClick={() => detail.refetch()}>重试</Button>}
          />
        ) : current ? (
          <>
            <Descriptions size="small" column={1}>
              <Descriptions.Item label="订单编号">
                <BusinessDetailLink target="order" value={current.orderNo} />
              </Descriptions.Item>
              <Descriptions.Item label="会员编号">
                <MemberQuickLink id={current.memberId} />
              </Descriptions.Item>
              <Descriptions.Item label="售后方式">
                {current.type === 'RETURN_REFUND'
                  ? '退货退款'
                  : current.type === 'REFUND_ONLY'
                    ? '仅退款'
                    : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="申请原因">{current.reason}</Descriptions.Item>
              {current.decisionReason && (
                <Descriptions.Item label="处理原因">{current.decisionReason}</Descriptions.Item>
              )}
              {current.returnTrackingNo && (
                <Descriptions.Item label="退货运单号">{current.returnTrackingNo}</Descriptions.Item>
              )}
            </Descriptions>
            <div className={styles.quickDivider}>
              <Typography.Text strong>售后商品</Typography.Text>
              <div className={styles.quickItem}>
                <AdminEntityCell
                  compact
                  multiline
                  title={current.spuName || (current.skuId ? 'SKU ' + current.skuId : '商品未记录')}
                  description={current.specs?.map((spec) => spec.specValueName).join(' / ')}
                  image={current.picUrl ?? null}
                />
                <Typography.Text>
                  {current.quantity == null ? '数量未记录' : '× ' + current.quantity}
                </Typography.Text>
              </div>
            </div>
            <QuickProgress logs={logs} fallback="售后状态变更" />
          </>
        ) : (
          <Spin />
        )}
        <div className={styles.quickFooter}>
          <Button onClick={onDetail}>完整详情</Button>
        </div>
      </div>
    </Drawer>
  );
}

import { Empty, Spin, Timeline } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { OrderLog, AfterSaleLog } from '../types';
import styles from '../fulfillment.module.css';

/** 两类日志均按编号升序返回，展示时将最新操作放在最上方。 */
export function FulfillmentTimeline({
  rows,
  loading,
  states,
}: {
  rows?: (OrderLog | AfterSaleLog)[];
  loading: boolean;
  states: Record<number, string>;
}) {
  return (
    <AdminDetailSection compact title="操作记录">
      <Spin spinning={loading}>
        {rows?.length ? (
          <Timeline
            items={[...rows].reverse().map((row) => ({
              key: row.id,
              children: (
                <div className={styles.log}>
                  <strong>{row.content || '状态变更'}</strong>
                  <div>
                    {row.beforeStatus === null ? '—' : (states[row.beforeStatus] ?? '未知')} →{' '}
                    {states[row.afterStatus] ?? '未知'}
                  </div>
                  <div className={styles.secondary}>
                    {row.createTime} ·{' '}
                    {row.userType === 0
                      ? '系统'
                      : (row.userType === 1 ? '会员 ' : '后台用户 ') + row.userId}
                  </div>
                </div>
              ),
            }))}
          />
        ) : (
          !loading && <Empty description="暂无操作记录" />
        )}
      </Spin>
    </AdminDetailSection>
  );
}

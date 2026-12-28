import { Alert, Button, Spin, Timeline, Typography } from 'antd';
import type { UseQueryResult } from '@tanstack/react-query';
import type { OrderLog, AfterSaleLog } from '../types';
import styles from '../fulfillment.module.css';

/** 快捷查看只展示最近五条操作，完整记录保留在详情页。 */
export function QuickProgress({
  logs,
  fallback,
}: {
  logs: UseQueryResult<OrderLog[]> | UseQueryResult<AfterSaleLog[]>;
  fallback: string;
}) {
  return (
    <div className={styles.quickDivider}>
      <Typography.Text strong>处理进度</Typography.Text>
      <Spin spinning={logs.isLoading}>
        {logs.isError ? (
          <Alert
            type="warning"
            title="操作日志读取失败"
            action={<Button onClick={() => logs.refetch()}>重试</Button>}
          />
        ) : logs.data?.length ? (
          <Timeline
            items={logs.data
              .slice(-5)
              .reverse()
              .map((log) => ({
                children: (
                  <>
                    <div>{log.content || fallback}</div>
                    <Typography.Text type="secondary">{log.createTime}</Typography.Text>
                  </>
                ),
              }))}
          />
        ) : (
          <Typography.Text type="secondary">暂无已记录的处理进度</Typography.Text>
        )}
      </Spin>
    </div>
  );
}

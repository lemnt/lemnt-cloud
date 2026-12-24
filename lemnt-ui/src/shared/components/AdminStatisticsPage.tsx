import { PageContainer, ProCard } from '@ant-design/pro-components';
import { Button, Form, Input, Space, Statistic } from 'antd';
import { useAdminPageBreadcrumb } from '@/shared/hooks/useAdminPageBreadcrumb';
import type { ReactNode } from 'react';
import styles from './adminStatisticsPage.module.css';

interface AdminStatisticsPageProps {
  title: ReactNode;
  children: ReactNode;
}

/** 统计整页与列表/编辑页共用 PageContainer 和授权菜单面包屑。 */
export function AdminStatisticsPage({ title, children }: AdminStatisticsPageProps) {
  const breadcrumb = useAdminPageBreadcrumb(title);
  return (
    <PageContainer
      title={title}
      breadcrumb={breadcrumb}
      className="admin-work-page admin-statistics-page"
    >
      <AdminStatisticsContent>{children}</AdminStatisticsContent>
    </PageContainer>
  );
}

/** 抽屉同样使用内容区容器，使指标栅格根据可用宽度而非整个窗口断点变化。 */
export function AdminStatisticsContent({ children }: { children: ReactNode }) {
  return <div className={styles.content}>{children}</div>;
}

export interface AdminDateRange {
  from: string;
  to: string;
}

interface AdminDateRangeFilterProps {
  onFinish: (range: AdminDateRange) => void;
  loading?: boolean;
}

export function recentDateRange(days: 1 | 7 | 30, now = new Date()): AdminDateRange {
  const localDate = (d: Date) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
  const from = new Date(now);
  from.setDate(from.getDate() - (days - 1));
  return { from: localDate(from), to: localDate(now) };
}

/** 保留 YYYY-MM-DD 传输契约；快捷区间由用户点击确认。 */
export function AdminDateRangeFilter({ onFinish, loading = false }: AdminDateRangeFilterProps) {
  const [form] = Form.useForm<AdminDateRange>();
  return (
    <ProCard size="small" variant="outlined" className={styles.filterCard}>
      <Form<AdminDateRange>
        form={form}
        layout="vertical"
        className={styles.filter}
        onFinish={onFinish}
      >
        <Form.Item
          name="from"
          label="开始日期"
          rules={[{ required: true, message: '请选择开始日期' }]}
        >
          <Input type="date" />
        </Form.Item>
        <Form.Item
          name="to"
          label="结束日期"
          dependencies={['from']}
          rules={[
            { required: true, message: '请选择结束日期' },
            ({ getFieldValue }) => ({
              validator: (_, value: string | undefined) => {
                const from: unknown = getFieldValue('from');
                return value && typeof from === 'string' && value < from
                  ? Promise.reject(new Error('结束日期不能早于开始日期'))
                  : Promise.resolve();
              },
            }),
          ]}
        >
          <Input type="date" />
        </Form.Item>
        <Form.Item className={styles.filterAction}>
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={loading}>
              查询
            </Button>
            {([1, 7, 30] as const).map((days) => (
              <Button
                key={days}
                disabled={loading}
                onClick={() => {
                  const range = recentDateRange(days);
                  form.setFieldsValue(range);
                  form.submit();
                }}
              >
                {days === 1 ? '今天' : `近${days}天`}
              </Button>
            ))}
          </Space>
        </Form.Item>
      </Form>
    </ProCard>
  );
}

interface AdminStatisticGridProps {
  children: ReactNode;
  columns?: 2 | 3 | 4;
}

export function AdminStatisticGrid({ children, columns = 4 }: AdminStatisticGridProps) {
  const gridClass = columns === 2 ? styles.two : columns === 3 ? styles.three : styles.four;
  return (
    <div className={`admin-statistic-grid ${styles.grid} ${gridClass}`} data-columns={columns}>
      {children}
    </div>
  );
}

interface AdminStatisticCardProps {
  title: ReactNode;
  value?: string | number | null;
  loading?: boolean;
  description?: ReactNode;
  icon?: ReactNode;
}

/** 金额字符串直接渲染，不经过 Number 转换；缺省指标显示破折号而非假零。 */
export function AdminStatisticCard({
  title,
  value,
  loading = false,
  description,
  icon,
}: AdminStatisticCardProps) {
  const display =
    typeof value === 'number'
      ? value.toLocaleString('zh-CN', { maximumFractionDigits: 20 })
      : value;
  const metricClass =
    typeof display === 'string' && display.length > 18
      ? `${styles.metric} ${styles.longValue}`
      : styles.metric;
  return (
    <ProCard size="small" variant="outlined" className={`admin-statistic-card ${metricClass}`}>
      <Statistic
        title={
          <div className={styles.metricTitle}>
            {title}
            {icon && <span className={styles.metricIcon}>{icon}</span>}
          </div>
        }
        value={display ?? '—'}
        loading={loading}
        formatter={() => display ?? '—'}
      />
      {description != null && <div className={styles.description}>{description}</div>}
    </ProCard>
  );
}

/** 仅格式化单位为元的十进制字符串，不进行浮点数换算或舍入。 */
export function formatStatisticAmount(value?: string | null): string | undefined {
  if (value == null) return undefined;
  const [integer, fraction = ''] = value.split('.');
  return `${integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction.padEnd(2, '0')}`;
}

interface AdminStatisticsSectionProps {
  title: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
}

/** 统计趋势明细、排行、快照使用一致的卡片标题和内容边距。 */
export function AdminStatisticsSection({ title, extra, children }: AdminStatisticsSectionProps) {
  return (
    <section className={styles.section} aria-label={typeof title === 'string' ? title : undefined}>
      <ProCard title={title} extra={extra} headerBordered size="small" variant="outlined">
        {children}
      </ProCard>
    </section>
  );
}

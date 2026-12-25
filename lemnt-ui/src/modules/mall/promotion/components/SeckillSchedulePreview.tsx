import { Alert, Form, Space, Typography } from 'antd';
import type { SeckillActivitySave, SeckillConfig } from '../types';

function seconds(time: string): number | undefined {
  if (!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)) return undefined;
  const [h, m, s] = time.split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

/** 只展示真实时段。生命周期的活动日期范围和每日参与时段保持独立。 */
export function SeckillSchedulePreview({ configs }: { configs: SeckillConfig[] }) {
  const form = Form.useFormInstance<SeckillActivitySave>();
  const ids = Form.useWatch('configIds', form) ?? [];
  if (!ids.length) return <Alert type="info" title="请选择每日秒杀时段" />;
  const selected = ids
    .flatMap((id) => {
      const config = configs.find((row) => row.id === id);
      if (!config) return [];
      const start = seconds(config.startTime),
        end = seconds(config.endTime);
      if (start === undefined || end === undefined || start >= end) return [];
      return [{ ...config, start, end }];
    })
    .sort((a, b) => a.start - b.start);
  const unknown = selected.length !== ids.length || selected.some((row) => row.status !== 0);
  const overlap = selected.some((row, i) =>
    selected.slice(0, i).some((other) => row.start < other.end),
  );
  return (
    <Alert
      type={unknown || overlap ? 'warning' : 'info'}
      showIcon
      title="每日秒杀时段（0:00–24:00）"
      description={
        <Space orientation="vertical" style={{ display: 'flex' }}>
          {selected.map((row) => (
            <div key={row.id}>
              <Typography.Text>
                {row.name}：{row.startTime} – {row.endTime}（{row.status === 0 ? '开启' : '关闭'}）
              </Typography.Text>
              <div
                style={{ position: 'relative', height: 10, background: '#d9e2ef', borderRadius: 4 }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    height: '100%',
                    left: `${row.start / 864}%`,
                    width: `${(row.end - row.start) / 864}%`,
                    background: row.status === 0 ? '#1677ff' : '#8c8c8c',
                    borderRadius: 4,
                  }}
                />
              </div>
            </div>
          ))}
          {unknown && '存在未读取或已关闭时段，保存前请重新选择。'}
          {overlap && '所选时段区间有重叠，请检查时段配置。'}
          <Typography.Text type="secondary">实际冲突、参与资格和库存由服务端核验。</Typography.Text>
        </Space>
      }
    />
  );
}

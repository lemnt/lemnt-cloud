import { Card, Progress, Typography } from 'antd';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import {
  cartesianSpecs,
  matrixMatches,
  type SkuFormValues,
  type SpecGroup,
  type SpecMode,
} from '../skuMatrix';
import styles from './spuEditorOverview.module.css';

function cents(value: number | string | null | undefined): bigint | undefined {
  const text = typeof value === 'number' && Number.isFinite(value) ? String(value) : value;
  if (typeof text !== 'string' || !/^\d+(\.\d{1,2})?$/.test(text)) return undefined;
  const [yuan, fraction = ''] = text.split('.');
  return BigInt(yuan) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function formatCents(value: bigint) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

export function summarizeSpuDraft(mode: SpecMode, groups: SpecGroup[], rows: SkuFormValues[]) {
  const prices = rows.map((row) => cents(row.price));
  const hasPrices = rows.length > 0 && prices.every((price) => price !== undefined);
  let priceRange = '—';
  if (hasPrices) {
    let min = prices[0]!;
    let max = min;
    for (const price of prices) {
      if (price! < min) min = price!;
      if (price! > max) max = price!;
    }
    priceRange =
      min === max ? '¥ ' + formatCents(min) : `¥ ${formatCents(min)} - ${formatCents(max)}`;
  }
  const validStock =
    rows.length > 0 &&
    rows.every(
      (row) => typeof row.stock === 'number' && Number.isSafeInteger(row.stock) && row.stock >= 0,
    );
  const stock = validStock ? rows.reduce((sum, row) => sum + row.stock!, 0) : undefined;
  let matrixReady = false;
  try {
    matrixReady = matrixMatches(cartesianSpecs(mode, groups), rows);
  } catch {
    /* incomplete or excessive combinations */
  }
  return {
    priceRange,
    stock: stock != null && Number.isSafeInteger(stock) ? stock : undefined,
    hasPrices,
    matrixReady,
  };
}

export function SpuEditorOverview({
  name,
  code,
  image,
  step,
  totalSteps,
  mode,
  groups,
  rows,
}: {
  name?: string;
  code?: string;
  image?: string | null;
  step: number;
  totalSteps: number;
  mode: SpecMode;
  groups: SpecGroup[];
  rows: SkuFormValues[];
}) {
  const summary = summarizeSpuDraft(mode, groups, rows);
  return (
    <Card size="small" title="编辑概览" className={styles.overview}>
      <AdminEntityCell
        title={name || '未填写商品名称'}
        description={code || 'SPU 编码待填写'}
        image={image ?? null}
      />
      <div className={styles.section}>
        <div className={styles.line}>
          <Typography.Text type="secondary">当前步骤</Typography.Text>
          <Typography.Text strong>
            {step + 1} / {totalSteps}
          </Typography.Text>
        </div>
        <Progress
          percent={Math.round(((step + 1) / totalSteps) * 100)}
          showInfo={false}
          size="small"
        />
        <div className={styles.line}>
          <Typography.Text type="secondary">规格组</Typography.Text>
          <Typography.Text strong>{mode === 'single' ? 0 : groups.length} 组</Typography.Text>
        </div>
        <div className={styles.line}>
          <Typography.Text type="secondary">SKU 数量</Typography.Text>
          <Typography.Text strong>{rows.length} 个</Typography.Text>
        </div>
        <div className={styles.line}>
          <Typography.Text type="secondary">总库存</Typography.Text>
          <Typography.Text strong>
            {summary.stock == null ? '—' : summary.stock + ' 件'}
          </Typography.Text>
        </div>
        <div className={styles.line}>
          <Typography.Text type="secondary">价格区间</Typography.Text>
          <Typography.Text strong>{summary.priceRange}</Typography.Text>
        </div>
      </div>
      <div className={styles.section}>
        <Typography.Text type="secondary">规格库存检查</Typography.Text>
        <div className={styles.line}>
          <span>规格组合匹配</span>
          <AdminStateTag tone={summary.matrixReady ? 'success' : 'warning'}>
            {summary.matrixReady ? '正常' : '待检查'}
          </AdminStateTag>
        </div>
        <div className={styles.line}>
          <span>售价格式</span>
          <AdminStateTag tone={summary.hasPrices ? 'success' : 'warning'}>
            {summary.hasPrices ? '已填写' : '待填写'}
          </AdminStateTag>
        </div>
      </div>
      <Typography.Text type="secondary" className={styles.hint}>
        仅显示当前表单状态，最终保存仍执行完整字段与业务校验。
      </Typography.Text>
    </Card>
  );
}

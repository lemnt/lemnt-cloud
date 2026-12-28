import type { ProColumns } from '@ant-design/pro-components';

/** 窄屏按单据分组时，字段标签跟随列显隐和排序。 */
export function fulfillmentColumns<T extends object>(columns: ProColumns<T>[]): ProColumns<T>[] {
  return columns.map((column) => {
    const label = column.title;
    if (typeof label !== 'string' || column.hideInTable) return column;
    return { ...column, onCell: () => ({ 'aria-label': label }) };
  });
}

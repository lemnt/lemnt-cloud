import { ProFormDigit, ProFormSelect, ProFormText } from '@ant-design/pro-components';
import { Alert, Form } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail } from '../../catalog/api/catalogApi';
import rowStyles from './promotionRuleList.module.css';
import type { SeckillActivitySave } from '../types';

/** 秒杀活动下的 SKU 行，SKU 选项取自所选商品详情。 */
export function SeckillProductFields() {
  const { can } = usePermission();
  const form = Form.useFormInstance<SeckillActivitySave>();
  const spuId = Form.useWatch('spuId', form);
  const skus = useQuery({
    queryKey: ['seckill', 'spu', spuId],
    queryFn: () => getSpuDetail(String(spuId)),
    enabled: !!spuId && can('product:spu:query'),
  });
  return (
    <div className={`${rowStyles.fields} ${rowStyles.seckillFields}`}>
      {!can('product:spu:query') && (
        <Alert className={rowStyles.fullRow} type="warning" title="读取商品SKU需要商品详情权限" />
      )}
      <ProFormSelect
        name="skuId"
        label="SKU"
        disabled={!spuId || !can('product:spu:query') || skus.isFetching || skus.isError}
        options={
          skus.data?.skus.map((row) => ({
            label: `${row.name}（${row.code}，${row.price}元）`,
            value: row.id,
          })) ?? []
        }
        rules={[{ required: true }]}
      />
      <ProFormText name="seckillPrice" label="秒杀价（元）" rules={[{ required: true }]} />
      <ProFormDigit
        name="stock"
        label="秒杀库存"
        min={0}
        fieldProps={{ precision: 0 }}
        rules={[{ required: true }]}
      />
    </div>
  );
}

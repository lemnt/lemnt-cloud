import {
  ProFormTextArea,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
} from '@ant-design/pro-components';
import { Alert, Form } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { FormSection } from '@/shared/components/FormSection';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail, getSpuList } from '../../catalog/api/catalogApi';
import { PromotionRuleList } from './PromotionRuleList';
import { PointActivityDetails } from './PointActivityDetails';
import formStyles from '@/shared/components/formSection.module.css';
import rowStyles from './promotionRuleList.module.css';
import type { PointActivity, PointActivitySave } from '../types';

export function PointActivityForm({
  readOnly,
  value,
}: {
  readOnly: boolean;
  value?: PointActivity;
}) {
  if (readOnly && value) return <PointActivityDetails value={value} />;
  return (
    <>
      <FormSection number={1} title="活动基本信息">
        <div className={formStyles.grid}>
          <PointProductFields />
          <ProFormTextArea name="remark" label="备注" />
          <ProFormDigit
            name="sort"
            label="排序"
            min={0}
            fieldProps={{ precision: 0 }}
            rules={[{ required: true }]}
          />
        </div>
      </FormSection>
      <FormSection number={2} title="SKU兑换规则">
        <PromotionRuleList
          name="products"
          label="积分商品"
          rowTitle="商品 SKU"
          creatorText="添加商品SKU"
        >
          {(field) => <PointProductLineFields key={field.key} />}
        </PromotionRuleList>
      </FormSection>
    </>
  );
}

function PointProductFields() {
  const { can } = usePermission();
  return (
    <ProFormSelect
      name="spuId"
      label="商品"
      showSearch
      debounceTime={300}
      disabled={!can('product:spu:list')}
      request={async ({ keyWords }) =>
        can('product:spu:list')
          ? (await getSpuList({ name: keyWords, pageNum: 1, pageSize: 100 })).data.map((row) => ({
              label: row.name,
              value: row.id,
            }))
          : []
      }
      rules={[{ required: true }]}
    />
  );
}

function PointProductLineFields() {
  const { can } = usePermission();
  const form = Form.useFormInstance<PointActivitySave>();
  const spuId = Form.useWatch('spuId', form);
  const skus = useQuery({
    queryKey: ['point', 'spu', spuId],
    queryFn: () => getSpuDetail(String(spuId)),
    enabled: !!spuId && can('product:spu:query'),
  });
  return (
    <div className={`${rowStyles.fields} ${rowStyles.pointFields}`}>
      {!can('product:spu:query') && (
        <Alert className={rowStyles.fullRow} type="warning" title="读取商品SKU需要商品详情权限" />
      )}
      <ProFormSelect
        name="skuId"
        formItemProps={{ className: rowStyles.pointSku }}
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
      <ProFormDigit
        name="exchangeCount"
        label="可兑换次数"
        min={1}
        fieldProps={{ precision: 0 }}
        rules={[{ required: true }]}
      />
      <ProFormDigit
        name="point"
        label="所需积分"
        min={0}
        fieldProps={{ precision: 0 }}
        rules={[{ required: true }]}
      />
      <ProFormText name="price" label="补差金额（元，可为0）" rules={[{ required: true }]} />
      <ProFormDigit
        name="stock"
        label="库存"
        min={0}
        fieldProps={{ precision: 0 }}
        rules={[{ required: true }]}
      />
    </div>
  );
}

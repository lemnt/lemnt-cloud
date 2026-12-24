import {
  ProFormDateTimePicker,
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
import { CombinationActivityDetails } from './CombinationActivityDetails';
import formStyles from '@/shared/components/formSection.module.css';
import rowStyles from './promotionRuleList.module.css';
import type { CombinationActivity, CombinationActivitySave } from '../types';

export type CombinationForm = Omit<CombinationActivitySave, 'virtualGroup'> & {
  virtualGroup: 'true' | 'false';
};

export function CombinationActivityForm({
  readOnly,
  value,
}: {
  readOnly: boolean;
  value?: CombinationActivity;
}) {
  const { can } = usePermission();
  if (readOnly && value) return <CombinationActivityDetails value={value} />;
  return (
    <>
      <FormSection number={1} title="活动基本信息">
        <div className={formStyles.grid}>
          <ProFormText name="name" label="活动名称" rules={[{ required: true }, { max: 100 }]} />
          <ProFormSelect
            name="spuId"
            label="商品"
            showSearch
            debounceTime={300}
            disabled={!can('product:spu:list')}
            request={async ({ keyWords }) =>
              can('product:spu:list')
                ? (await getSpuList({ name: keyWords, pageNum: 1, pageSize: 100 })).data.map(
                    (row) => ({
                      label: row.name,
                      value: row.id,
                    }),
                  )
                : []
            }
            rules={[{ required: true }]}
          />
          <ProFormDateTimePicker name="startTime" label="开始时间" rules={[{ required: true }]} />
          <ProFormDateTimePicker name="endTime" label="结束时间" rules={[{ required: true }]} />
        </div>
      </FormSection>
      <FormSection number={2} title="成团与限购规则">
        <div className={formStyles.grid}>
          <ProFormDigit
            name="userSize"
            label="成团人数"
            min={2}
            fieldProps={{ precision: 0 }}
            rules={[{ required: true }]}
          />
          <ProFormSelect
            name="virtualGroup"
            label="虚拟成团"
            options={[
              { label: '是', value: 'true' },
              { label: '否', value: 'false' },
            ]}
            rules={[{ required: true }]}
          />
          <ProFormDigit
            name="limitDuration"
            label="拼团时限（小时）"
            min={1}
            fieldProps={{ precision: 0 }}
            rules={[{ required: true }]}
          />
          <ProFormDigit
            name="totalLimitCount"
            label="总限购数量"
            min={1}
            fieldProps={{ precision: 0 }}
            rules={[{ required: true }]}
          />
          <ProFormDigit
            name="singleLimitCount"
            label="单次限购数量"
            min={1}
            fieldProps={{ precision: 0 }}
            rules={[{ required: true }]}
          />
        </div>
      </FormSection>
      <FormSection number={3} title="SKU拼团规则">
        <PromotionRuleList
          name="products"
          label="拼团商品"
          rowTitle="商品 SKU"
          creatorText="添加商品SKU"
        >
          {(field) => <CombinationProductFields key={field.key} />}
        </PromotionRuleList>
      </FormSection>
    </>
  );
}

function CombinationProductFields() {
  const { can } = usePermission();
  const form = Form.useFormInstance<CombinationActivitySave>();
  const spuId = Form.useWatch('spuId', form);
  const skus = useQuery({
    queryKey: ['combination', 'spu', spuId],
    queryFn: () => getSpuDetail(String(spuId)),
    enabled: !!spuId && can('product:spu:query'),
  });
  return (
    <div className={`${rowStyles.fields} ${rowStyles.combinationFields}`}>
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
      <ProFormText name="combinationPrice" label="拼团价（元）" rules={[{ required: true }]} />
    </div>
  );
}

import {
  ProFormDateTimePicker,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { FormSection } from '@/shared/components/FormSection';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuList } from '../../catalog/api/catalogApi';
import type { SeckillActivity, SeckillConfig } from '../types';
import { SeckillActivityDetails } from './SeckillActivityDetails';
import { PromotionRuleList } from './PromotionRuleList';
import formStyles from '@/shared/components/formSection.module.css';
import { SeckillProductFields } from './SeckillProductFields';

/** 秒杀活动表单，商品取自商品中心，价格低于原价由后端再次校验。 */
export function SeckillActivityForm({
  readOnly,
  value,
  configs,
}: {
  readOnly: boolean;
  value?: SeckillActivity;
  configs: SeckillConfig[];
}) {
  const { can } = usePermission();
  if (readOnly && value) return <SeckillActivityDetails value={value} configs={configs} />;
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
      <FormSection number={2} title="时段与限购">
        <div className={formStyles.grid}>
          <ProFormSelect
            name="configIds"
            label="秒杀时段"
            mode="multiple"
            options={configs
              .filter((row) => row.status === 0)
              .map((row) => ({
                label: `${row.name}（${row.startTime} - ${row.endTime}）`,
                value: row.id,
              }))}
            rules={[{ required: true }]}
          />
          <ProFormDigit
            name="sort"
            label="排序"
            min={0}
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
          <ProFormTextArea name="remark" label="备注" />
        </div>
      </FormSection>
      <FormSection number={3} title="SKU秒杀规则">
        <PromotionRuleList
          name="products"
          label="秒杀商品"
          rowTitle="商品 SKU"
          creatorText="添加商品SKU"
        >
          {(field) => <SeckillProductFields key={field.key} />}
        </PromotionRuleList>
      </FormSection>
    </>
  );
}

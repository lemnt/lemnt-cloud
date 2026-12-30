import {
  ProFormDateTimePicker,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { FormSection } from '@/shared/components/FormSection';
import { AdminFormStep } from '@/shared/components/AdminStepForm';
import type { SeckillActivity, SeckillConfig } from '../types';
import { SeckillSchedulePreview } from './SeckillSchedulePreview';
import { SeckillActivityDetails } from './SeckillActivityDetails';
import { PromotionSkuSelector, PromotionSkuTable, PromotionSpuSelect } from './PromotionSkuEditor';
import formStyles from '@/shared/components/formSection.module.css';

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
  if (readOnly && value) return <SeckillActivityDetails value={value} configs={configs} />;
  return (
    <>
      <AdminFormStep index={0}>
        <FormSection number={1} title="活动基本信息">
          <div className={formStyles.grid}>
            <ProFormText name="name" label="活动名称" rules={[{ required: true }, { max: 100 }]} />
            <ProFormDateTimePicker name="startTime" label="开始时间" rules={[{ required: true }]} />
            <ProFormDateTimePicker name="endTime" label="结束时间" rules={[{ required: true }]} />
            <ProFormTextArea name="remark" label="备注" />
          </div>
        </FormSection>
      </AdminFormStep>
      <AdminFormStep index={1}>
        <FormSection
          number={2}
          title="商品与SKU"
          description="选择商品后，从已有 SKU 中选择参与本次秒杀的规格。"
        >
          <PromotionSpuSelect fixed={!!value} />
          <PromotionSkuSelector kind="seckill" />
        </FormSection>
      </AdminFormStep>
      <AdminFormStep index={2}>
        <FormSection number={3} title="时段、限购与SKU秒杀规则">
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
              label="每会员累计限购数量"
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
          <SeckillSchedulePreview configs={configs} />
          <PromotionSkuTable kind="seckill" />
        </FormSection>
      </AdminFormStep>
    </>
  );
}

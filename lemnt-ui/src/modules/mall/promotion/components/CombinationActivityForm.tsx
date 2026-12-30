import {
  ProFormDateTimePicker,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
} from '@ant-design/pro-components';
import { AdminFormStep } from '@/shared/components/AdminStepForm';
import { FormSection } from '@/shared/components/FormSection';
import { CombinationRulePreview } from './CampaignRulePreviews';
import { CombinationActivityDetails } from './CombinationActivityDetails';
import { PromotionSpuSelect, PromotionSkuSelector, PromotionSkuTable } from './PromotionSkuEditor';
import type { CombinationActivity, CombinationActivitySave } from '../types';
import formStyles from '@/shared/components/formSection.module.css';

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
  if (readOnly && value) return <CombinationActivityDetails value={value} />;
  return (
    <>
      <AdminFormStep index={0}>
        <FormSection number={1} title="活动基本信息">
          <div className={formStyles.grid}>
            <ProFormText name="name" label="活动名称" rules={[{ required: true }, { max: 100 }]} />
            <ProFormDateTimePicker name="startTime" label="开始时间" rules={[{ required: true }]} />
            <ProFormDateTimePicker name="endTime" label="结束时间" rules={[{ required: true }]} />
          </div>
        </FormSection>
      </AdminFormStep>
      <AdminFormStep index={1}>
        <FormSection number={2} title="选择商品与SKU" description="选择参与拼团的商品和已有SKU">
          <PromotionSpuSelect />
          <PromotionSkuSelector kind="combination" />
        </FormSection>
      </AdminFormStep>
      <AdminFormStep index={2}>
        <FormSection number={3} title="成团与限购规则">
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
              label="到期自动成团"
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
          <CombinationRulePreview />
        </FormSection>
        <FormSection number={4} title="SKU拼团价格">
          <PromotionSkuTable kind="combination" />
        </FormSection>
      </AdminFormStep>
    </>
  );
}

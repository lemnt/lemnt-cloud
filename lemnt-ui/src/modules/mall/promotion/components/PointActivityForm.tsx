import { ProFormTextArea, ProFormDigit } from '@ant-design/pro-components';
import { AdminFormStep } from '@/shared/components/AdminStepForm';
import { FormSection } from '@/shared/components/FormSection';
import { PointActivityDetails } from './PointActivityDetails';
import { PromotionSpuSelect, PromotionSkuSelector, PromotionSkuTable } from './PromotionSkuEditor';
import type { PointActivity } from '../types';
import formStyles from '@/shared/components/formSection.module.css';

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
      <AdminFormStep index={0}>
        <FormSection number={1} title="活动基本信息">
          <div className={formStyles.grid}>
            <PromotionSpuSelect fixed={!!value} />
            <ProFormTextArea name="remark" label="备注" />
            <ProFormDigit
              name="sort"
              label="排序"
              min={0}
              fieldProps={{ precision: 0 }}
              rules={[{ required: true }]}
            />
          </div>
          <PromotionSkuSelector kind="point" />
        </FormSection>
      </AdminFormStep>
      <AdminFormStep index={1}>
        <FormSection number={2} title="SKU兑换规则">
          <PromotionSkuTable kind="point" />
        </FormSection>
      </AdminFormStep>
    </>
  );
}

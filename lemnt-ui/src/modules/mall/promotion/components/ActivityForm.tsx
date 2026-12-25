import {
  ProForm,
  ProFormDateTimePicker,
  ProFormDependency,
  ProFormDigit,
  ProFormSelect,
  ProFormSwitch,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { Alert, Form } from 'antd';
import { FormSection } from '@/shared/components/FormSection';
import { AdminFormStep } from '@/shared/components/AdminStepForm';
import { usePermission } from '@/shared/hooks/usePermission';
import { getCategoryList, getSpuList } from '../../catalog/api/catalogApi';
import { PromotionRuleList } from './PromotionRuleList';
import { PromotionSkuSelector, PromotionSkuTable } from './PromotionSkuEditor';
import { ActivityDetails } from './ActivityDetails';
import { RewardRulePreview } from './CampaignRulePreviews';
import { RewardCouponFields } from './RewardCouponFields';
import formStyles from '@/shared/components/formSection.module.css';
import rowStyles from './promotionRuleList.module.css';
import type {
  ActivityEditorValues,
  ActivityKind,
  RewardActivity,
  DiscountActivity,
} from '../types';

export function activityEditorValues(
  loaded?: RewardActivity | DiscountActivity,
): ActivityEditorValues {
  return loaded
    ? 'rules' in loaded
      ? {
          ...loaded,
          rules: loaded.rules.map((rule) => ({
            limit: rule.limit,
            discountPrice: rule.discountPrice,
            freeDelivery: rule.freeDelivery === true,
            point: rule.point ?? 0,
            couponCounts: Object.entries(rule.giveCouponTemplateCounts ?? {})
              .map(([key, value]) => `${key}:${value}`)
              .join(','),
          })),
        }
      : {
          ...loaded,
          products: loaded.products.map((p) => ({
            ...p,
            discountRate: p.discountPercent == null ? undefined : String(p.discountPercent / 1000),
          })),
        }
    : {
        name: '',
        startTime: '',
        endTime: '',
        conditionType: 'PRICE',
        productScope: 'ALL',
        productScopeValues: [],
        rules: [{ limit: '', discountPrice: '', freeDelivery: false, point: 0, couponCounts: '' }],
        products: [],
      };
}

export function ActivityForm({
  kind,
  value,
  readOnly,
}: {
  kind: ActivityKind;
  value?: RewardActivity | DiscountActivity;
  readOnly: boolean;
}) {
  if (readOnly && value) return <ActivityDetails value={value} />;
  return (
    <>
      <AdminFormStep index={0}>
        <FormSection number={1} title="基本信息">
          <div className={formStyles.grid}>
            <ProFormText
              name="name"
              label="活动名称"
              rules={[{ required: true, whitespace: true }, { max: 100 }]}
            />
            <ProFormDateTimePicker name="startTime" label="开始时间" rules={[{ required: true }]} />
            <ProFormDateTimePicker name="endTime" label="结束时间" rules={[{ required: true }]} />
            <ProFormTextArea name="remark" label="备注" />
          </div>
        </FormSection>
      </AdminFormStep>
      {kind === 'reward' ? (
        <>
          <AdminFormStep index={1}>
            <FormSection number={2} title="适用范围">
              <RewardScopeFields />
            </FormSection>
          </AdminFormStep>
          <AdminFormStep index={2}>
            <FormSection number={3} title="阶梯优惠规则">
              <RewardRuleFields />
              <RewardRulePreview />
            </FormSection>
          </AdminFormStep>
        </>
      ) : (
        <>
          <AdminFormStep index={1}>
            <FormSection number={2} title="选择商品及已有SKU">
              <PromotionSkuSelector kind="discount" />
            </FormSection>
          </AdminFormStep>
          <AdminFormStep index={2}>
            <FormSection number={3} title="SKU批量折扣规则">
              <PromotionSkuTable kind="discount" />
            </FormSection>
          </AdminFormStep>
        </>
      )}
    </>
  );
}

function RewardScopeFields() {
  const { can } = usePermission();
  const form = Form.useFormInstance<ActivityEditorValues>();
  return (
    <div className={formStyles.grid}>
      <ProFormSelect
        name="conditionType"
        label="优惠条件"
        options={[
          { label: '满金额', value: 'PRICE' },
          { label: '满件数', value: 'COUNT' },
        ]}
        rules={[{ required: true }]}
      />
      <ProFormSelect
        name="productScope"
        label="适用范围"
        options={[
          { label: '全部商品', value: 'ALL' },
          { label: '指定商品', value: 'SPU_IDS' },
          { label: '指定分类', value: 'CATEGORY_IDS' },
        ]}
        fieldProps={{ onChange: () => form.setFieldValue('productScopeValues', []) }}
        rules={[{ required: true }]}
      />
      <ProFormDependency name={['productScope']}>
        {({ productScope }) =>
          productScope !== 'ALL' && (
            <>
              {!(productScope === 'CATEGORY_IDS'
                ? can('product:category:list')
                : can('product:spu:list')) && (
                <Alert type="warning" title="需要对应商品或分类查询权限后才能选择范围" />
              )}
              <ProFormSelect
                key={productScope}
                name="productScopeValues"
                label="适用商品或分类"
                mode="multiple"
                showSearch
                debounceTime={300}
                disabled={
                  !(productScope === 'CATEGORY_IDS'
                    ? can('product:category:list')
                    : can('product:spu:list'))
                }
                params={{ productScope }}
                request={async ({ keyWords, productScope: requestedScope }) => {
                  if (requestedScope === 'CATEGORY_IDS')
                    return can('product:category:list')
                      ? (await getCategoryList()).map((r) => ({ label: r.name, value: r.id }))
                      : [];
                  return can('product:spu:list')
                    ? (await getSpuList({ name: keyWords, pageNum: 1, pageSize: 100 })).data.map(
                        (r) => ({ label: r.name, value: r.id }),
                      )
                    : [];
                }}
                rules={[{ required: true }]}
              />
            </>
          )
        }
      </ProFormDependency>
    </div>
  );
}

function RewardRuleFields() {
  const form = Form.useFormInstance<ActivityEditorValues>();
  const condition = Form.useWatch('conditionType', form);
  return (
    <PromotionRuleList
      name="rules"
      label="满减阶梯（门槛递增）"
      rowTitle="阶梯"
      creatorText="添加阶梯"
    >
      <div className={`${rowStyles.fields} ${rowStyles.rewardFields}`}>
        <ProFormText
          name="limit"
          label={condition === 'COUNT' ? '优惠门槛（件）' : '优惠门槛（元）'}
          rules={[{ required: true }]}
        />
        <ProFormText name="discountPrice" label="减免金额（元）" rules={[{ required: true }]} />
        <ProFormSwitch name="freeDelivery" label="赠送包邮" />
        <ProFormDigit name="point" label="赠送积分" min={0} fieldProps={{ precision: 0 }} />
        <ProForm.Item name="couponCounts" label="赠送优惠券" className={rowStyles.fullRow}>
          <RewardCouponFields />
        </ProForm.Item>
      </div>
    </PromotionRuleList>
  );
}

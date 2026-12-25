import { ProFormSelect } from '@ant-design/pro-components';
import { Alert, Form } from 'antd';
import { useAdminStepDirty, useAdminStepInitialValues } from '@/shared/components/AdminStepForm';
import { canEditCouponScope, type CouponScopeAccess } from '../couponTemplateForm';
import type { CouponTemplateCreateRequest } from '../types';
import { loadCouponScopeOptions, selectedCouponScopeOptions } from '../couponScopeOptions';
import formStyles from '@/shared/components/formSection.module.css';

export function CouponScopeFields({ access }: { access: CouponScopeAccess }) {
  const form = Form.useFormInstance<CouponTemplateCreateRequest>();
  const initial = useAdminStepInitialValues<CouponTemplateCreateRequest>();
  const dirty = useAdminStepDirty();
  const scope =
    Form.useWatch('productScope', { form, preserve: true }) ??
    form.getFieldValue('productScope') ??
    initial?.productScope ??
    'ALL';
  const selected: string[] =
    Form.useWatch('productScopeValues', { form, preserve: true }) ??
    form.getFieldValue('productScopeValues') ??
    initial?.productScopeValues ??
    [];
  const canLookup = canEditCouponScope(scope, access);
  const selectedOptions = selectedCouponScopeOptions(selected);

  return (
    <>
      <div className={formStyles.grid}>
        <ProFormSelect
          name="productScope"
          label="适用范围"
          options={[
            { label: '全部商品', value: 'ALL' },
            {
              label: '指定SPU',
              value: 'SPU_IDS',
              disabled: !access.spu && scope !== 'SPU_IDS',
            },
            {
              label: '指定分类',
              value: 'CATEGORY_IDS',
              disabled: !access.category && scope !== 'CATEGORY_IDS',
            },
          ]}
          fieldProps={{
            onChange: (next) => {
              if (next !== scope) {
                form.setFieldValue('productScopeValues', []);
                form.setFields([{ name: 'productScopeValues', errors: [], warnings: [] }]);
                dirty?.();
              }
            },
          }}
          rules={[{ required: true }]}
        />
        {scope !== 'ALL' && (
          <ProFormSelect
            key={scope}
            name="productScopeValues"
            label={scope === 'SPU_IDS' ? '适用商品' : '适用分类'}
            mode="multiple"
            showSearch
            debounceTime={300}
            disabled={!canLookup}
            options={canLookup ? undefined : selectedOptions}
            params={{ scope, selected: selected.join(',') }}
            request={canLookup ? (params) => loadCouponScopeOptions(params, access) : undefined}
            rules={[{ required: true }]}
          />
        )}
      </div>
      {scope !== 'ALL' && !canLookup && (
        <Alert
          type="warning"
          title="没有该范围的目录查询权限"
          description="已关联编号会原样保留，可继续修改模板的其他字段。"
        />
      )}
    </>
  );
}

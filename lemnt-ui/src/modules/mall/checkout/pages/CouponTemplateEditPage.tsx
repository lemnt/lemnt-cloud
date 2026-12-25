import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import {
  ProFormDateTimePicker,
  ProFormDependency,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
} from '@ant-design/pro-components';
import { Alert, App, Button, Form, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminFormStep, AdminStepForm } from '@/shared/components/AdminStepForm';
import { couponTemplatePayload, couponTemplateSteps } from '../components/couponTemplateSteps';
import { useBusinessBack } from '@/shared/components/BusinessDetailLink';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { getCategoryList, getSpuList } from '../../catalog/api/catalogApi';
import { createCouponTemplate, getCouponTemplates, updateCouponTemplate } from '../api/checkoutApi';
import { couponKindOptions, MAX_COUPON_AMOUNT } from '../constants';
import { checkoutKeys } from '../hooks/checkoutKeys';
import { CouponTemplateDetails } from '../components/CouponTemplateDetails';
import type { CouponTemplate, CouponTemplateCreateRequest } from '../types';

const LIST_PATH = '/mall/coupon';

const DEFAULTS: CouponTemplateCreateRequest = {
  code: '',
  name: '',
  kind: 'FIXED',
  threshold: 0,
  totalCount: 100,
  takeType: 'ADMIN',
  takeLimitCount: 1,
  productScope: 'ALL',
  productScopeValues: [],
  validityType: 'DATE',
  fixedStartTerm: 0,
  fixedEndTerm: 7,
  validFrom: null,
  validUntil: null,
};

function valuesOf(template: CouponTemplate): CouponTemplateCreateRequest {
  return {
    code: template.code,
    name: template.name,
    kind: template.kind,
    threshold: Number(template.threshold),
    fixedAmount: template.fixedAmount == null ? undefined : Number(template.fixedAmount),
    discountPercent: template.discountPercent ?? undefined,
    discountLimit: template.discountLimit == null ? undefined : Number(template.discountLimit),
    totalCount: template.totalCount,
    description: template.description,
    takeType: template.takeType,
    takeLimitCount: template.takeLimitCount,
    productScope: template.productScope,
    productScopeValues: template.productScopeValues,
    validityType: template.validityType,
    fixedStartTerm: template.fixedStartTerm,
    fixedEndTerm: template.fixedEndTerm,
    validFrom: template.validFrom,
    validUntil: template.validUntil,
  };
}

function CouponScopeSelect() {
  const form = Form.useFormInstance<CouponTemplateCreateRequest>();
  return (
    <ProFormSelect
      name="productScope"
      label="适用范围"
      options={[
        { label: '全部商品', value: 'ALL' },
        { label: '指定SPU', value: 'SPU_IDS' },
        { label: '指定分类', value: 'CATEGORY_IDS' },
      ]}
      rules={[{ required: true }]}
      fieldProps={{ onChange: () => form.setFieldValue('productScopeValues', []) }}
    />
  );
}

/** 优惠券模板独立编辑页，新建与修改共用同一表单。 */
interface CouponTemplateEditorProps {
  id?: string;
  viewOnly: boolean;
}

function CouponTemplateEditor({ id, viewOnly }: CouponTemplateEditorProps) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const client = useQueryClient();
  const isEditing = id !== undefined;
  const readOnly = viewOnly || (isEditing && !can('mall:coupon-template:edit'));
  const allowed =
    can('mall:coupon-template:list') &&
    (isEditing || (!viewOnly && can('mall:coupon-template:add')));
  const businessBack = useBusinessBack(listPath);
  const back = readOnly ? businessBack.back : () => navigate(listPath);
  const backText = readOnly ? businessBack.backText : undefined;
  const templates = useQuery({
    queryKey: checkoutKeys.templates(),
    queryFn: getCouponTemplates,
    enabled: isEditing && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: async (values: CouponTemplateCreateRequest) => {
      if (isEditing) {
        if (!(await updateCouponTemplate(id, couponTemplatePayload(values))))
          throw new Error('模板未确认保存成功');
      } else await createCouponTemplate(couponTemplatePayload(values));
    },
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = isEditing ? (readOnly ? '查看优惠券模板' : '修改优惠券模板') : '新建优惠券模板';
  if (!allowed)
    return (
      <AdminEditPage title={title} onBack={back} backText={backText}>
        <Result status="403" title="没有优惠券模板操作权限" />
      </AdminEditPage>
    );
  if (isEditing && (templates.isFetching || templates.isPending))
    return (
      <AdminEditPage title={title} onBack={back} backText={backText} saving={save.isPending}>
        <Spin tip="正在读取模板…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  const current = isEditing ? templates.data?.find((row) => row.id === id) : undefined;
  if (isEditing && templates.isError)
    return (
      <AdminEditPage title={title} onBack={back} backText={backText} saving={save.isPending}>
        <Alert
          type="error"
          title="模板读取失败"
          description={String(templates.error)}
          action={<Button onClick={() => templates.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (isEditing && !current)
    return (
      <AdminEditPage title={title} onBack={back} backText={backText} saving={save.isPending}>
        <Result status="404" title="模板不存在或已被删除" />
      </AdminEditPage>
    );
  if (readOnly && current)
    return (
      <AdminEditPage title={title} onBack={back} backText={backText}>
        <CouponTemplateDetails value={current} />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title={title} onBack={back} backText={backText} saving={save.isPending}>
      {guard.dialog}
      <AdminStepForm<CouponTemplateCreateRequest>
        steps={couponTemplateSteps}
        saving={save.isPending}
        dateFormatter="string"
        initialValues={current ? valuesOf(current) : DEFAULTS}
        disabled={readOnly || save.isPending}
        onDirty={guard.markDirty}
        onFinish={async (values) => {
          if (save.isPending || readOnly || !allowed) return false;
          if (!can(isEditing ? 'mall:coupon-template:edit' : 'mall:coupon-template:add')) {
            message.error('没有优惠券模板保存权限');
            return false;
          }
          try {
            await save.mutateAsync(values);
          } catch (reason) {
            message.error(String(reason));
            return false;
          }
          guard.markSaved();
          message.success('模板已保存');
          try {
            await client.invalidateQueries({ queryKey: checkoutKeys.all }, { throwOnError: true });
          } catch {
            message.warning('操作已成功，刷新失败请重试');
          }
          back();
          return true;
        }}
      >
        <AdminFormStep index={0}>
          <FormSection
            number={1}
            title="基本信息"
            description="编码全局唯一，名称与说明用于后台识别"
          >
            <div className={formStyles.grid}>
              <ProFormText name="code" label="模板编码" rules={[{ required: true }, { max: 64 }]} />
              <ProFormText name="name" label="名称" rules={[{ required: true }, { max: 100 }]} />
              <ProFormSelect
                name="kind"
                label="类型"
                options={couponKindOptions}
                rules={[{ required: true }]}
              />
              <ProFormDigit
                name="threshold"
                label="商品金额门槛（元）"
                min={0}
                max={MAX_COUPON_AMOUNT}
                fieldProps={{ precision: 2 }}
                rules={[{ required: true }]}
              />
            </div>
            <ProFormText name="description" label="使用说明" rules={[{ max: 500 }]} />
          </FormSection>
          <FormSection
            number={2}
            title="优惠规则"
            description="满减与折扣互斥，按类型只提交对应字段"
          >
            <div className={formStyles.grid}>
              <ProFormDependency name={['kind']}>
                {({ kind }) =>
                  kind === 'FIXED' ? (
                    <ProFormDigit
                      name="fixedAmount"
                      label="满减金额（元）"
                      min={0.01}
                      max={MAX_COUPON_AMOUNT}
                      fieldProps={{ precision: 2 }}
                      rules={[{ required: true }]}
                    />
                  ) : (
                    <>
                      <ProFormDigit
                        name="discountPercent"
                        label="支付百分比（80表示8折）"
                        min={1}
                        max={100}
                        fieldProps={{ precision: 0 }}
                        rules={[{ required: true }]}
                      />
                      <ProFormDigit
                        name="discountLimit"
                        label="最多优惠金额（元，可不填）"
                        min={0.01}
                        max={MAX_COUPON_AMOUNT}
                        fieldProps={{ precision: 2 }}
                      />
                    </>
                  )
                }
              </ProFormDependency>
            </div>
          </FormSection>
        </AdminFormStep>
        <AdminFormStep index={1}>
          <FormSection number={3} title="发放规则" description="总量、领取方式与每人限领次数">
            <div className={formStyles.grid}>
              <ProFormDigit
                name="totalCount"
                label="会员自助领取总名额（-1不限）"
                tooltip="仅限制会员自助领取，后台发放仍遵循每人累计限领规则。"
                min={-1}
                fieldProps={{ precision: 0 }}
                rules={[{ required: true }]}
              />
              <ProFormSelect
                name="takeType"
                label="领取方式"
                options={[
                  { label: '会员领取', value: 'USER' },
                  { label: '后台发放', value: 'ADMIN' },
                  ...(current?.takeType === 'REGISTER'
                    ? [{ label: '注册赠送（历史类型）', value: 'REGISTER' }]
                    : []),
                ]}
                rules={[{ required: true }]}
              />
              <ProFormDigit
                name="takeLimitCount"
                label="每人限领（-1不限）"
                min={-1}
                fieldProps={{ precision: 0 }}
                rules={[
                  { required: true },
                  {
                    validator: (_, v) =>
                      v === -1 || v > 0
                        ? Promise.resolve()
                        : Promise.reject(new Error('填写正整数或-1')),
                  },
                ]}
              />
            </div>
          </FormSection>
          <FormSection number={4} title="适用范围" description="全部商品外需选择具体商品或分类">
            <div className={formStyles.grid}>
              <CouponScopeSelect />
              <ProFormDependency name={['productScope']}>
                {({ productScope }) =>
                  productScope !== 'ALL' && (
                    <ProFormSelect
                      key={productScope}
                      name="productScopeValues"
                      label={productScope === 'SPU_IDS' ? '适用商品' : '适用分类'}
                      mode="multiple"
                      showSearch
                      debounceTime={300}
                      request={async ({ keyWords }) =>
                        productScope === 'CATEGORY_IDS'
                          ? (await getCategoryList()).map((row) => ({
                              label: row.name,
                              value: row.id,
                            }))
                          : (
                              await getSpuList({ name: keyWords, pageNum: 1, pageSize: 100 })
                            ).data.map((row) => ({ label: row.name, value: row.id }))
                      }
                      rules={[{ required: true }]}
                    />
                  )
                }
              </ProFormDependency>
            </div>
          </FormSection>
        </AdminFormStep>
        <AdminFormStep index={2}>
          <FormSection
            number={5}
            title="有效期"
            description="固定日期按数据库时区，领取后生效按天数计算"
          >
            <ProFormSelect
              name="validityType"
              label="有效期类型"
              options={[
                { label: '固定日期', value: 'DATE' },
                { label: '领取后生效', value: 'TERM' },
              ]}
              rules={[{ required: true }]}
            />
            <div className={formStyles.grid}>
              <ProFormDependency name={['validityType']}>
                {({ validityType }) =>
                  validityType === 'TERM' ? (
                    <>
                      <ProFormDigit
                        name="fixedStartTerm"
                        label="领取后生效天数"
                        min={0}
                        fieldProps={{ precision: 0 }}
                        rules={[{ required: true }]}
                      />
                      <ProFormDigit
                        name="fixedEndTerm"
                        label="生效后有效天数"
                        min={1}
                        fieldProps={{ precision: 0 }}
                        rules={[{ required: true }]}
                      />
                    </>
                  ) : (
                    <>
                      <ProFormDateTimePicker
                        name="validFrom"
                        label="生效时间（数据库时区）"
                        rules={[{ required: true }]}
                      />
                      <ProFormDateTimePicker
                        name="validUntil"
                        label="过期时间（右开边界）"
                        rules={[{ required: true }]}
                      />
                    </>
                  )
                }
              </ProFormDependency>
            </div>
          </FormSection>
        </AdminFormStep>
      </AdminStepForm>
    </AdminEditPage>
  );
}

/** 新建、修改与查看使用同一个页面，查询参数变化时重置表单状态。 */
export default function CouponTemplateEditPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  return <CouponTemplateEditor key={String(id) + '-' + viewOnly} id={id} viewOnly={viewOnly} />;
}

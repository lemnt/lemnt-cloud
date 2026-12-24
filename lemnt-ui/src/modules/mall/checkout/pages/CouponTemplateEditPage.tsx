import {
  PageContainer,
  ProForm,
  ProFormDateTimePicker,
  ProFormDependency,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
} from '@ant-design/pro-components';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import { usePermission } from '@/shared/hooks/usePermission';
import { getCategoryList, getSpuList } from '../../catalog/api/catalogApi';
import { createCouponTemplate, getCouponTemplates, updateCouponTemplate } from '../api/checkoutApi';
import { couponKindOptions, MAX_COUPON_AMOUNT } from '../constants';
import { checkoutKeys } from '../hooks/checkoutKeys';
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

/** 类型外的优惠字段不提交，避免残留值导致后端校验失败。 */
function payload(values: CouponTemplateCreateRequest): CouponTemplateCreateRequest {
  return {
    ...values,
    fixedAmount: values.kind === 'FIXED' ? values.fixedAmount : undefined,
    discountPercent: values.kind === 'PERCENT' ? values.discountPercent : undefined,
    discountLimit: values.kind === 'PERCENT' ? values.discountLimit : undefined,
  };
}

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

/** 优惠券模板独立编辑页，新建与修改共用同一表单。 */
export default function CouponTemplateEditPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  const readOnly = params.get('view') === '1' || (!!id && !can('mall:coupon-template:edit'));
  const templates = useQuery({
    queryKey: checkoutKeys.templates(),
    queryFn: getCouponTemplates,
    enabled: can('mall:coupon-template:list'),
  });
  const save = useMutation({
    mutationFn: async (values: CouponTemplateCreateRequest) => {
      if (id) await updateCouponTemplate(id, payload(values));
      else await createCouponTemplate(payload(values));
    },
  });
  const title = id ? (readOnly ? '查看优惠券模板' : '修改优惠券模板') : '新建优惠券模板';
  if (!can('mall:coupon-template:list'))
    return <Result status="403" title="没有优惠券模板查询权限" />;
  if (id && templates.isFetching)
    return (
      <PageContainer title={title}>
        <Spin tip="正在读取模板…">
          <div style={{ height: 160 }} />
        </Spin>
      </PageContainer>
    );
  const current = id ? templates.data?.find((row) => row.id === id) : undefined;
  if (templates.isError)
    return (
      <PageContainer title={title}>
        <Alert
          type="error"
          title="模板读取失败"
          description={String(templates.error)}
          action={<Button onClick={() => templates.refetch()}>重试</Button>}
        />
      </PageContainer>
    );
  if (id && !current)
    return (
      <PageContainer title={title}>
        <Result
          status="404"
          title="模板不存在或已被删除"
          extra={<Button onClick={() => navigate(LIST_PATH)}>返回列表</Button>}
        />
      </PageContainer>
    );
  return (
    <PageContainer title={title}>
      <ProForm<CouponTemplateCreateRequest>
        initialValues={current ? valuesOf(current) : DEFAULTS}
        disabled={readOnly}
        onFinish={async (values) => {
          if (save.isPending) return false;
          if (!can(id ? 'mall:coupon-template:edit' : 'mall:coupon-template:add')) {
            message.error('没有优惠券模板保存权限');
            return false;
          }
          try {
            await save.mutateAsync(values);
            message.success('模板已保存');
            await client.invalidateQueries({ queryKey: checkoutKeys.all });
            navigate(LIST_PATH);
            return true;
          } catch (reason) {
            message.error(String(reason));
            return false;
          }
        }}
        submitter={
          readOnly
            ? false
            : {
                searchConfig: { submitText: '保存', resetText: '重置' },
                submitButtonProps: { loading: save.isPending },
                render: (_, dom) => [
                  <Button key="back" onClick={() => navigate(LIST_PATH)}>
                    返回列表
                  </Button>,
                  ...dom,
                ],
              }
        }
      >
        <FormSection number={1} title="基本信息" description="编码全局唯一，名称与说明用于后台识别">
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
            <ProFormText name="description" label="使用说明" rules={[{ max: 500 }]} />
          </div>
        </FormSection>
        <FormSection number={2} title="优惠规则" description="满减与折扣互斥，按类型只提交对应字段">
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
        <FormSection number={3} title="发放规则" description="总量、领取方式与每人限领次数">
          <div className={formStyles.grid}>
            <ProFormDigit
              name="totalCount"
              label="总发放数量（-1不限）"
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
            <ProFormSelect
              name="productScope"
              label="适用范围"
              options={[
                { label: '全部商品', value: 'ALL' },
                { label: '指定SPU', value: 'SPU_IDS' },
                { label: '指定分类', value: 'CATEGORY_IDS' },
              ]}
              rules={[{ required: true }]}
            />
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
        <FormSection
          number={5}
          title="有效期"
          description="固定日期按数据库时区，领取后生效按天数计算"
        >
          <div className={formStyles.grid}>
            <ProFormSelect
              name="validityType"
              label="有效期类型"
              options={[
                { label: '固定日期', value: 'DATE' },
                { label: '领取后生效', value: 'TERM' },
              ]}
              rules={[{ required: true }]}
            />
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
      </ProForm>
    </PageContainer>
  );
}

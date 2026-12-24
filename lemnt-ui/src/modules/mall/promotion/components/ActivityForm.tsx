import {
  ProFormDateTimePicker,
  ProFormDependency,
  ProFormDigit,
  ProFormList,
  ProFormSelect,
  ProFormSwitch,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { Alert, Button, Descriptions, Form, Table } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import { usePermission } from '@/shared/hooks/usePermission';
import { getCategoryList, getSpuList, getSpuDetail } from '../../catalog/api/catalogApi';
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
        products: [{ spuId: '', skuId: '', discountType: 'PERCENT', discountRate: '8' }],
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
      <FormSection number={1} title="基本信息">
        <div className={formStyles.grid}>
          <ProFormText name="name" label="活动名称" rules={[{ required: true }, { max: 100 }]} />
          <ProFormDateTimePicker name="startTime" label="开始时间" rules={[{ required: true }]} />
          <ProFormDateTimePicker name="endTime" label="结束时间" rules={[{ required: true }]} />
          <ProFormTextArea name="remark" label="备注" />
        </div>
      </FormSection>
      <FormSection number={2} title={kind === 'reward' ? '适用范围与满减规则' : '商品折扣规则'}>
        {kind === 'reward' ? <RewardFields /> : <DiscountFields />}
      </FormSection>
    </>
  );
}

function ActivityDetails({ value }: { value: RewardActivity | DiscountActivity }) {
  return (
    <>
      <Descriptions
        column={1}
        items={[
          { key: 'name', label: '名称', children: value.name },
          { key: 'status', label: '状态', children: value.status === 0 ? '开启' : '关闭' },
          { key: 'time', label: '活动时间', children: `${value.startTime} 至 ${value.endTime}` },
          { key: 'remark', label: '备注', children: value.remark || '—' },
        ]}
      />
      {'rules' in value ? (
        <>
          <p>
            适用范围：
            {value.productScope === 'ALL'
              ? '全部商品'
              : `${value.productScope === 'SPU_IDS' ? '商品' : '分类'} ${value.productScopeValues.join('、')}`}
          </p>
          {value.rules.map((rule, i) => (
            <p key={i}>
              满 {rule.limit} {value.conditionType === 'PRICE' ? '元' : '件'}，减{' '}
              {rule.discountPrice} 元{rule.freeDelivery ? '，包邮' : ''}
              {rule.point ? `，赠 ${rule.point} 积分` : ''}
              {rule.giveCouponTemplateCounts && Object.keys(rule.giveCouponTemplateCounts).length
                ? `，赠券 ${Object.entries(rule.giveCouponTemplateCounts)
                    .map(([key, count]) => `${key}×${count}`)
                    .join('、')}`
                : ''}
            </p>
          ))}
        </>
      ) : (
        <Table
          rowKey="skuId"
          pagination={false}
          dataSource={value.products}
          columns={[
            { title: '商品编号', dataIndex: 'spuId' },
            { title: 'SKU编号', dataIndex: 'skuId' },
            {
              title: '优惠',
              render: (_, row) =>
                row.discountType === 'PRICE'
                  ? `每件减 ${row.discountPrice} 元`
                  : row.discountPercent == null
                    ? '折扣未记录'
                    : `${row.discountPercent / 1000} 折`,
            },
          ]}
        />
      )}
    </>
  );
}
function RewardFields() {
  const { can } = usePermission();
  const form = Form.useFormInstance<ActivityEditorValues>();
  const condition = Form.useWatch('conditionType', form);
  return (
    <>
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
                request={async ({ keyWords }) => {
                  if (productScope === 'CATEGORY_IDS')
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
      <ProFormList
        name="rules"
        label="满减阶梯（门槛递增）"
        min={1}
        copyIconProps={false}
        creatorButtonProps={{ creatorButtonText: '添加阶梯' }}
      >
        <div className={formStyles.grid}>
          <ProFormText
            name="limit"
            label={condition === 'COUNT' ? '优惠门槛（件）' : '优惠门槛（元）'}
            rules={[{ required: true }]}
          />
          <ProFormText name="discountPrice" label="减免金额（元）" rules={[{ required: true }]} />
          <ProFormSwitch name="freeDelivery" label="赠送包邮" />
          <ProFormDigit name="point" label="赠送积分" min={0} fieldProps={{ precision: 0 }} />
          <ProFormText
            name="couponCounts"
            label="赠送优惠券（模板ID:数量，逗号分隔）"
            placeholder="例如 3:1,5:2"
          />
        </div>
      </ProFormList>
    </>
  );
}
function DiscountFields() {
  const { can } = usePermission();
  return (
    <>
      {(!can('product:spu:list') || !can('product:spu:query')) && (
        <Alert type="warning" title="选择活动SKU需要商品列表及详情查询权限" />
      )}
      <ProFormList
        name="products"
        label="折扣商品"
        min={1}
        copyIconProps={false}
        creatorButtonProps={{ creatorButtonText: '添加商品SKU' }}
      >
        {(field) => <DiscountProductFields index={field.name} />}
      </ProFormList>
    </>
  );
}
function DiscountProductFields({ index }: { index: number }) {
  const { can } = usePermission();
  const form = Form.useFormInstance<ActivityEditorValues>();
  const raw = Form.useWatch(['products', index, 'spuId'], form);
  const mode = Form.useWatch(['products', index, 'discountType'], form);
  const spuId = typeof raw === 'string' ? raw : undefined;
  const skus = useQuery({
    queryKey: ['promotion', 'spu', spuId],
    queryFn: () => getSpuDetail(spuId ?? ''),
    enabled: !!spuId && can('product:spu:query'),
  });
  return (
    <div className={formStyles.grid}>
      <ProFormSelect
        name="spuId"
        label="商品"
        showSearch
        debounceTime={300}
        disabled={!can('product:spu:list')}
        request={async ({ keyWords }) =>
          can('product:spu:list')
            ? (await getSpuList({ name: keyWords, pageNum: 1, pageSize: 100 })).data.map((r) => ({
                label: r.name,
                value: r.id,
              }))
            : []
        }
        fieldProps={{ onChange: () => form.setFieldValue(['products', index, 'skuId'], undefined) }}
        rules={[{ required: true }]}
      />
      {skus.isError && (
        <Alert
          type="error"
          title="SKU读取失败"
          action={<Button onClick={() => skus.refetch()}>重试</Button>}
        />
      )}
      <ProFormSelect
        name="skuId"
        label="SKU"
        disabled={!spuId || !can('product:spu:query') || skus.isFetching || skus.isError}
        options={skus.data?.skus.map((r) => ({
          label: `${r.name}（${r.code}，${r.price}元）`,
          value: r.id,
        }))}
        rules={[{ required: true }]}
      />
      <ProFormSelect
        name="discountType"
        label="优惠方式"
        options={[
          { label: '减价', value: 'PRICE' },
          { label: '打折', value: 'PERCENT' },
        ]}
        rules={[{ required: true }]}
      />
      {mode === 'PRICE' ? (
        <ProFormText name="discountPrice" label="每件减价金额（元）" rules={[{ required: true }]} />
      ) : (
        <ProFormText name="discountRate" label="折扣（折，例如8）" rules={[{ required: true }]} />
      )}
    </div>
  );
}

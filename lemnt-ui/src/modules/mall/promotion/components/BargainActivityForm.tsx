import {
  ProFormDateTimePicker,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
} from '@ant-design/pro-components';
import { Alert, Button, Form } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminFormStep } from '@/shared/components/AdminStepForm';
import { BargainRulePreview } from './CampaignRulePreviews';
import { FormSection } from '@/shared/components/FormSection';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail, getSpuList } from '../../catalog/api/catalogApi';
import type { BargainActivity, BargainActivitySave } from '../types';
import formStyles from '@/shared/components/formSection.module.css';

export function BargainActivityForm({ value }: { value?: BargainActivity }) {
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
        <FormSection
          number={2}
          title="选择商品与规格"
          description="每场砍价活动仅绑定一个商品的一个已有 SKU，不能在此新建规格。"
        >
          <BargainProductFields value={value} />
        </FormSection>
      </AdminFormStep>
      <AdminFormStep index={2}>
        <FormSection
          number={3}
          title="砍价、助力与库存规则"
          description="金额以元填写，底价必须小于起始价，已有活动可售罄；有参与记录后不能更换商品、SKU或助力规则。"
        >
          <div className={formStyles.grid}>
            <ProFormText
              name="bargainFirstPrice"
              label="砍价起始价（元）"
              rules={[{ required: true }]}
            />
            <ProFormText
              name="bargainMinPrice"
              label="砍价底价（元）"
              rules={[{ required: true }]}
            />
            <ProFormText
              name="randomMinPrice"
              label="单次最小砍价（元）"
              rules={[{ required: true }]}
            />
            <ProFormText
              name="randomMaxPrice"
              label="单次最大砍价（元）"
              rules={[{ required: true }]}
            />
            <ProFormDigit
              name="helpMaxCount"
              label="助力人数上限（达标即成功）"
              min={1}
              fieldProps={{ precision: 0 }}
              rules={[{ required: true }]}
            />
            <ProFormDigit
              name="bargainCount"
              label="每人可帮砍次数"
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
            {value && <ProFormDigit name="expectedStock" hidden />}
            <ProFormDigit
              name="stock"
              label="砍价库存"
              min={value ? 0 : 1}
              fieldProps={{ precision: 0 }}
              rules={[{ required: true }]}
            />
          </div>
          <BargainRulePreview />
        </FormSection>
      </AdminFormStep>
    </>
  );
}

function BargainProductFields({ value }: { value?: BargainActivity }) {
  const { can } = usePermission();
  const form = Form.useFormInstance<BargainActivitySave>();
  const spuId = Form.useWatch('spuId', form);
  const canList = can('product:spu:list');
  const canQuery = can('product:spu:query');
  const skus = useQuery({
    queryKey: ['bargain', 'spu', spuId],
    queryFn: () => getSpuDetail(String(spuId)),
    enabled: !!spuId && canQuery,
    refetchOnWindowFocus: false,
  });
  const options =
    skus.data?.skus.map((row) => ({
      label: `${row.name}（${row.code}，${row.price}元）`,
      value: row.id,
    })) ?? [];
  if (value && value.spuId === spuId && !options.some((row) => row.value === value.skuId)) {
    options.push({ label: `原 SKU：${value.skuId}`, value: value.skuId });
  }

  return (
    <>
      {!canList && <Alert type="warning" title="更换商品需要商品列表权限" />}
      {!canQuery && <Alert type="warning" title="读取商品SKU需要商品详情权限" />}
      {skus.isError && (
        <Alert
          type="error"
          title="商品规格读取失败"
          description={String(skus.error)}
          action={<Button onClick={() => skus.refetch()}>重试</Button>}
        />
      )}
      <div className={formStyles.grid}>
        <ProFormSelect
          name="spuId"
          label="商品"
          showSearch
          debounceTime={300}
          disabled={!canList}
          request={async ({ keyWords }) => {
            const rows = canList
              ? (await getSpuList({ name: keyWords, pageNum: 1, pageSize: 100 })).data.map(
                  (row) => ({
                    label: row.name,
                    value: row.id,
                  }),
                )
              : [];
            if (value && !rows.some((row) => row.value === value.spuId))
              rows.push({ label: value.spuName ?? value.spuId, value: value.spuId });
            return rows;
          }}
          fieldProps={{ onChange: () => form.setFieldValue('skuId', undefined) }}
          rules={[{ required: true }]}
        />
        <ProFormSelect
          name="skuId"
          label="SKU"
          disabled={!spuId || !canQuery || skus.isFetching || skus.isError}
          options={options}
          rules={[{ required: true }]}
        />
      </div>
    </>
  );
}

import {
  ProFormDateTimePicker,
  ProFormDigit,
  ProFormList,
  ProFormSelect,
  ProFormText,
} from '@ant-design/pro-components';
import { Alert, Descriptions, Form, Table } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail, getSpuList } from '../../catalog/api/catalogApi';
import type { CombinationActivity, CombinationActivitySave } from '../types';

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
  const { can } = usePermission();
  if (readOnly && value) return <CombinationDetails value={value} />;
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
      <FormSection number={2} title="成团与限购规则">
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
            label="虚拟成团"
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
      </FormSection>
      <FormSection number={3} title="SKU拼团规则">
        <ProFormList
          name="products"
          label="拼团商品"
          min={1}
          copyIconProps={false}
          creatorButtonProps={{ creatorButtonText: '添加商品SKU' }}
        >
          {(field) => <CombinationProductFields key={field.key} />}
        </ProFormList>
      </FormSection>
    </>
  );
}

function CombinationProductFields() {
  const { can } = usePermission();
  const form = Form.useFormInstance<CombinationActivitySave>();
  const spuId = Form.useWatch('spuId', form);
  const skus = useQuery({
    queryKey: ['combination', 'spu', spuId],
    queryFn: () => getSpuDetail(String(spuId)),
    enabled: !!spuId && can('product:spu:query'),
  });
  return (
    <div className={formStyles.grid}>
      {!can('product:spu:query') && <Alert type="warning" title="读取商品SKU需要商品详情权限" />}
      <ProFormSelect
        name="skuId"
        label="SKU"
        disabled={!spuId || !can('product:spu:query') || skus.isFetching || skus.isError}
        options={
          skus.data?.skus.map((row) => ({
            label: `${row.name}（${row.code}，${row.price}元）`,
            value: row.id,
          })) ?? []
        }
        rules={[{ required: true }]}
      />
      <ProFormText name="combinationPrice" label="拼团价（元）" rules={[{ required: true }]} />
    </div>
  );
}

function CombinationDetails({ value }: { value: CombinationActivity }) {
  return (
    <>
      <Descriptions
        column={1}
        items={[
          { key: 'name', label: '名称', children: value.name },
          { key: 'spu', label: '商品', children: value.spuName ?? value.spuId },
          { key: 'status', label: '状态', children: value.status === 0 ? '开启' : '关闭' },
          { key: 'time', label: '活动时间', children: `${value.startTime} 至 ${value.endTime}` },
          { key: 'size', label: '成团人数', children: value.userSize },
          { key: 'virtual', label: '虚拟成团', children: value.virtualGroup ? '是' : '否' },
          { key: 'duration', label: '拼团时限', children: `${value.limitDuration} 小时` },
          {
            key: 'limit',
            label: '限购',
            children: `总 ${value.totalLimitCount}，单次 ${value.singleLimitCount}`,
          },
        ]}
      />
      <Table
        rowKey="skuId"
        pagination={false}
        dataSource={value.products}
        columns={[
          { title: 'SKU编号', dataIndex: 'skuId' },
          { title: '拼团价（元）', dataIndex: 'combinationPrice' },
        ]}
      />
    </>
  );
}

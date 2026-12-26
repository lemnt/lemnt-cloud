import { ProFormSelect, ProFormText, ProFormTextArea } from '@ant-design/pro-components';
import { Image, Space } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import type { SeckillConfig, SeckillConfigSave } from '../types';

/** 秒杀时段表单值，轮播图以每行一个地址的文本编辑。 */
export type SeckillConfigFormValues = Omit<SeckillConfigSave, 'sliderPicUrls'> & {
  sliderPicUrlsText: string;
};

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** 秒杀时段表单，只读态展示概要，时间点为每日 HH:mm:ss。 */
export function SeckillConfigForm({
  readOnly,
  value,
}: {
  readOnly: boolean;
  value?: SeckillConfig;
}) {
  if (readOnly && value) {
    return (
      <AdminDetailSection
        compact
        title="时段信息"
        items={[
          { key: 'name', label: '时段名称', children: value.name },
          { key: 'id', label: '时段编号', children: value.id },
          { key: 'start', label: '开始时间', children: value.startTime },
          { key: 'end', label: '结束时间', children: value.endTime },
          {
            key: 'status',
            label: '状态',
            children: (
              <AdminStateTag tone={value.status === 0 ? 'success' : 'default'}>
                {value.status === 0 ? '开启' : '关闭'}
              </AdminStateTag>
            ),
          },
          { key: 'count', label: '关联活动', children: value.activityCount },
          {
            key: 'pictures',
            label: '轮播图',
            span: 'filled',
            children: value.sliderPicUrls.length ? (
              <Space wrap>
                {value.sliderPicUrls.map((url, index) =>
                  /^https?:\/\/[^\s]+$/i.test(url) ? (
                    <Image key={index} width={96} src={url} alt={`轮播图 ${index + 1}`} />
                  ) : (
                    <span key={index}>{url}</span>
                  ),
                )}
              </Space>
            ) : (
              '未配置'
            ),
          },
        ]}
      />
    );
  }
  return (
    <FormSection number={1} title="时段设置">
      <div className={formStyles.grid}>
        <ProFormText name="name" label="时段名称" rules={[{ required: true }, { max: 100 }]} />
        <ProFormSelect
          name="status"
          label="状态"
          options={[
            { label: '开启', value: 0 },
            { label: '关闭', value: 1 },
          ]}
          rules={[{ required: true }]}
        />
        <ProFormText
          name="startTime"
          label="开始时间点"
          placeholder="HH:mm:ss"
          rules={[{ required: true, pattern: TIME_PATTERN }]}
        />
        <ProFormText
          name="endTime"
          label="结束时间点"
          placeholder="HH:mm:ss"
          rules={[{ required: true, pattern: TIME_PATTERN }]}
        />
        <ProFormTextArea
          name="sliderPicUrlsText"
          label="轮播图地址（每行一个）"
          formItemProps={{ className: formStyles.fullWidth }}
          fieldProps={{ rows: 3 }}
        />
      </div>
    </FormSection>
  );
}

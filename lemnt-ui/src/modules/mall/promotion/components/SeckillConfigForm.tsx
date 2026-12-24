import { ProFormSelect, ProFormText, ProFormTextArea } from '@ant-design/pro-components';
import { Descriptions } from 'antd';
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
      <Descriptions
        column={1}
        items={[
          { key: 'name', label: '名称', children: value.name },
          { key: 'time', label: '时间', children: `${value.startTime} - ${value.endTime}` },
          { key: 'status', label: '状态', children: value.status === 0 ? '开启' : '关闭' },
          { key: 'count', label: '关联活动', children: value.activityCount },
        ]}
      />
    );
  }
  return (
    <>
      <ProFormText name="name" label="时段名称" rules={[{ required: true }, { max: 100 }]} />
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
      <ProFormSelect
        name="status"
        label="状态"
        options={[
          { label: '开启', value: 0 },
          { label: '关闭', value: 1 },
        ]}
        rules={[{ required: true }]}
      />
      <ProFormTextArea name="sliderPicUrlsText" label="轮播图地址（每行一个）" />
    </>
  );
}

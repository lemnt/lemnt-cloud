import { Tag } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { PayChannelConfig } from '../api/payConfigApi';

interface PayChannelConfigDetailsProps {
  value: PayChannelConfig;
  appOptions: { value: string; label: string }[];
  channelOptions: { value: string; label: string }[];
}

export function PayChannelConfigDetails({
  value,
  appOptions,
  channelOptions,
}: PayChannelConfigDetailsProps) {
  return (
    <>
      <AdminDetailSection
        title="渠道信息"
        items={[
          {
            key: 'app',
            label: '所属应用',
            children:
              appOptions.find((option) => option.value === value.appId)?.label ?? value.appId,
          },
          {
            key: 'code',
            label: '渠道编码',
            children:
              channelOptions.find((option) => option.value === value.code)?.label ?? value.code,
          },
          {
            key: 'status',
            label: '状态',
            children: (
              <Tag color={value.status === 0 ? 'green' : undefined}>
                {value.status === 0 ? '启用' : '停用'}
              </Tag>
            ),
          },
          { key: 'fee-rate', label: '费率（%）', children: value.feeRate },
          { key: 'created', label: '创建时间', children: value.createTime },
          { key: 'remark', label: '备注', children: value.remark, span: 'filled' },
        ]}
      />
      <AdminDetailSection
        title="渠道配置"
        items={[
          {
            key: 'configured',
            label: '配置状态',
            children: (
              <Tag color={value.configConfigured ? 'green' : 'warning'}>
                {value.configConfigured ? '渠道配置已设置' : '渠道配置尚未设置'}
              </Tag>
            ),
          },
          {
            key: 'notice',
            label: '安全说明',
            children: '为保护密钥，已有配置明文不会回显。',
            span: 'filled',
          },
        ]}
      />
    </>
  );
}

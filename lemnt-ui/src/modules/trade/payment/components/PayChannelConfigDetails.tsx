import type { ChannelDefinition } from '../api/payConfigApi';
import { Tag } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { PayChannelConfig } from '../api/payConfigApi';

interface PayChannelConfigDetailsProps {
  value: PayChannelConfig;
  definition?: ChannelDefinition;
}

export function PayChannelConfigDetails({
  value,

  definition,
}: PayChannelConfigDetailsProps) {
  return (
    <>
      <AdminDetailSection
        title="渠道信息"
        items={[
          {
            key: 'icon',
            label: '渠道图标',
            children: (
              <img
                alt="渠道图标"
                width={40}
                height={40}
                src={value.iconUrl || definition?.defaultIcon}
              />
            ),
          },
          {
            key: 'alias',
            label: '渠道别名',
            children: value.alias,
          },
          {
            key: 'code',
            label: '渠道编码',
            children: definition?.name ?? value.code,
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
                {definition?.fields.length === 0 && !value.customFields.length
                  ? '无需密钥'
                  : value.configConfigured
                    ? '渠道配置已设置'
                    : '渠道配置尚未设置'}
              </Tag>
            ),
          },
          {
            key: 'orderNotifyUrl',
            label: '支付业务通知地址',
            children: value.orderNotifyUrl,
          },
          { key: 'refundNotifyUrl', label: '退款业务通知地址', children: value.refundNotifyUrl },
          ...[...(definition?.fields ?? []), ...value.customFields].map(({ key, label }) => ({
            key,
            label,
            children: value.parameters[key] ?? '未配置',
          })),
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

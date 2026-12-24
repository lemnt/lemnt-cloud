import { ProFormDigit, ProFormSelect, ProFormTextArea } from '@ant-design/pro-components';
import { Alert } from 'antd';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import type { PayChannelConfig, PayChannelValues } from '../api/payConfigApi';
import { PayChannelConfigDetails } from './PayChannelConfigDetails';

export function payChannelEditorValues(loaded?: PayChannelConfig): PayChannelValues {
  return loaded
    ? {
        appId: loaded.appId,
        code: loaded.code,
        status: loaded.status,
        feeRate: loaded.feeRate == null ? null : Number(loaded.feeRate),
        remark: loaded.remark,
        config: '',
      }
    : { appId: '', code: 'WECHAT', status: 0, feeRate: 0, remark: '', config: '' };
}

interface PayChannelConfigFormProps {
  value?: PayChannelConfig;
  appOptions: { value: string; label: string }[];
  readOnly: boolean;
}

export function PayChannelConfigForm({ value, appOptions, readOnly }: PayChannelConfigFormProps) {
  const channelOptions = [
    { value: 'WALLET', label: '钱包余额' },
    { value: 'WECHAT', label: '微信支付' },
  ];
  // 历史渠道仍可读取；不因此扩大新增配置允许选择的渠道集合。
  if (value && !channelOptions.some((option) => option.value === value.code))
    channelOptions.push({ value: value.code, label: value.code });
  const availableApps =
    value && !appOptions.some((option) => option.value === value.appId)
      ? [...appOptions, { value: value.appId, label: value.appId }]
      : appOptions;
  if (readOnly && value)
    return (
      <PayChannelConfigDetails
        value={value}
        appOptions={availableApps}
        channelOptions={channelOptions}
      />
    );
  return (
    <>
      <FormSection number={1} title="渠道信息">
        <div className={formStyles.grid}>
          <ProFormSelect
            name="appId"
            label="所属应用"
            options={availableApps}
            disabled={!!value}
            rules={[{ required: true }]}
            extra={value ? '所属应用创建后不可修改' : undefined}
          />
          <ProFormSelect
            name="code"
            label="渠道编码"
            disabled={!!value}
            options={channelOptions}
            rules={[{ required: true }]}
            extra={value ? '渠道编码创建后不可修改' : undefined}
          />
          <ProFormSelect
            name="status"
            label="状态"
            options={[
              { value: 0, label: '启用' },
              { value: 1, label: '停用' },
            ]}
            rules={[{ required: true }]}
          />
          <ProFormDigit
            name="feeRate"
            label="费率（%）"
            min={0}
            max={100}
            fieldProps={{ precision: 2 }}
          />
        </div>
        <ProFormTextArea
          name="remark"
          label="备注"
          fieldProps={{ maxLength: 255, showCount: true }}
        />
      </FormSection>
      <FormSection number={2} title="渠道配置" description="为保护密钥，已有配置明文不会回显。">
        {value && (
          <Alert
            type={value.configConfigured ? 'success' : 'warning'}
            title={value.configConfigured ? '渠道配置已设置' : '渠道配置尚未设置'}
            showIcon
          />
        )}
        {!readOnly && (
          <ProFormTextArea
            name="config"
            label="渠道配置（JSON）"
            fieldProps={{ maxLength: 4000, showCount: true, rows: 10, autoComplete: 'off' }}
            extra={value ? '留空表示保留原配置；填写则整体替换' : '可选，JSON 对象文本'}
          />
        )}
      </FormSection>
    </>
  );
}

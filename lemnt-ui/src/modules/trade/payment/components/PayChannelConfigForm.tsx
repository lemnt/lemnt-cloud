import { ProFormDigit, ProFormSelect, ProFormTextArea } from '@ant-design/pro-components';
import { ProFormDependency, ProFormText } from '@ant-design/pro-components';
import { Form } from 'antd';
import { useState } from 'react';
import { ChannelIcon, CustomFields, ParameterInput } from './ChannelFields';
import type { ChannelDefinition, ChannelField } from '../api/payConfigApi';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import type { PayChannelConfig, PayChannelValues } from '../api/payConfigApi';
import { PayChannelConfigDetails } from './PayChannelConfigDetails';

export function payChannelEditorValues(
  loaded: PayChannelConfig | undefined,
  definitions: ChannelDefinition[],
): PayChannelValues {
  return loaded
    ? {
        alias: loaded.alias,
        iconUrl: loaded.iconUrl,
        customFields: loaded.customFields,
        orderNotifyUrl: loaded.orderNotifyUrl,
        refundNotifyUrl: loaded.refundNotifyUrl,
        code: loaded.code,
        status: loaded.status,
        feeRate: loaded.feeRate == null ? null : Number(loaded.feeRate),
        remark: loaded.remark,
        parameters: Object.fromEntries(
          [
            ...(definitions.find((d) => d.code === loaded.code)?.fields ?? []),
            ...loaded.customFields,
          ]
            .filter((f) => !f.sensitive && loaded.parameters[f.key])
            .map((f) => [f.key, loaded.parameters[f.key]]),
        ),
      }
    : { alias: '', status: 0, feeRate: 0, remark: '' };
}

interface PayChannelConfigFormProps {
  value?: PayChannelConfig;
  readOnly: boolean;
  definitions: ChannelDefinition[];
  fixedCode?: string;
}

export function PayChannelConfigForm({
  value,
  readOnly,
  definitions,
  fixedCode,
}: PayChannelConfigFormProps) {
  const [uploading, setUploading] = useState(false);
  const form = Form.useFormInstance();
  const channelOptions = definitions
    .filter((d) => d.selectable || d.code === value?.code)
    .map((d) => ({ label: d.name, value: d.code }));
  if (readOnly && value)
    return (
      <PayChannelConfigDetails
        value={value}
        definition={definitions.find((d) => d.code === value.code)}
      />
    );
  return (
    <>
      <FormSection number={1} title="渠道信息">
        <div className={formStyles.grid}>
          <ProFormSelect
            name="code"
            label="支付渠道"
            disabled={!!value || !!fixedCode || uploading}
            options={channelOptions}
            fieldProps={{
              onChange: () => form.resetFields(['iconUrl', 'customFields', 'parameters']),
            }}
            rules={[{ required: true }]}
            extra={value ? '渠道编码创建后不可修改' : undefined}
          />
          <ProFormText
            name="alias"
            label="渠道别名"
            placeholder="留空使用渠道名称"
            fieldProps={{ maxLength: 64 }}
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
      <ProFormDependency name={['code', 'status', 'customFields']}>
        {({ code, status, customFields = [] }) => {
          const current = code ?? value?.code ?? fixedCode;
          const def = definitions.find((d) => d.code === current);
          const fields: ChannelField[] = [...(def?.fields ?? []), ...(customFields ?? [])];
          return def ? (
            <>
              <FormSection
                number={2}
                title="渠道图标与扩展字段"
                description="可选。图标将在保存时上传，后台和收银台同步显示。自定义参数按下方顺序展示，保存后不会自动参与支付签名。"
              >
                <Form.Item
                  name="iconUrl"
                  label="渠道图标"
                  rules={[
                    {
                      validator: async () => {
                        if (uploading) throw Error('请等待图标上传完成');
                      },
                    },
                  ]}
                >
                  <ChannelIcon defaultIcon={def.defaultIcon} onBusy={setUploading} />
                </Form.Item>
                <CustomFields value={value} />
              </FormSection>
              <FormSection
                number={3}
                title="渠道参数"
                description={
                  fields.length
                    ? '密钥留空表示保留原配置，输入新值后替换。'
                    : '当前渠道无需配置参数。'
                }
              >
                <div className={formStyles.grid}>
                  {fields.map((field) => (
                    <ParameterInput
                      key={current + field.key}
                      field={field}
                      enabled={status === 0}
                      saved={field.sensitive && !!value?.parameters[field.key]}
                    />
                  ))}
                </div>
              </FormSection>
              <FormSection
                number={4}
                title="业务通知"
                description="可选。支付或退款完成后，向业务系统发送结果。"
              >
                <div className={formStyles.grid}>
                  <ProFormText
                    name="orderNotifyUrl"
                    label="支付业务通知地址"
                    fieldProps={{ maxLength: 255 }}
                  />
                  <ProFormText
                    name="refundNotifyUrl"
                    label="退款业务通知地址"
                    fieldProps={{ maxLength: 255 }}
                  />
                </div>
              </FormSection>
            </>
          ) : null;
        }}
      </ProFormDependency>
    </>
  );
}

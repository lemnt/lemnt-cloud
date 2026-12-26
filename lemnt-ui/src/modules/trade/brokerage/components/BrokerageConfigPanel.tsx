import {
  ProForm,
  ProFormDigit,
  ProFormSelect,
  ProFormSwitch,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { Alert, App, Button, Result } from 'antd';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FormSection } from '@/shared/components/FormSection';
import { usePermission } from '@/shared/hooks/usePermission';
import { fenToYuan, yuanToFen } from '@/shared/money';
import {
  configValues,
  getTradeConfig,
  saveTradeConfig,
  type TradeConfig,
} from '@/modules/trade/config/api/tradeConfigApi';

interface BrokerageConfigValues {
  brokerageEnabled: boolean;
  brokerageEnabledCondition: number;
  brokerageBindMode: number;
  firstPercent: number;
  secondPercent: number;
  frozenDays: number;
  withdrawMin: string;
  feePercent: number;
  withdrawTypes: number[];
  posterUrls: string;
}

const keys = [
  'brokerageEnabled',
  'brokerageEnabledCondition',
  'brokerageBindMode',
  'brokerageFirstPercent',
  'brokerageSecondPercent',
  'brokerageWithdrawMinPrice',
  'brokerageWithdrawFeePercent',
  'brokerageFrozenDays',
  'brokerageWithdrawTypes',
  'brokeragePosterUrls',
] as const;

export function brokerageConfigValues(config: TradeConfig): BrokerageConfigValues {
  return {
    brokerageEnabled: config.brokerageEnabled,
    brokerageEnabledCondition: config.brokerageEnabledCondition,
    brokerageBindMode: config.brokerageBindMode,
    firstPercent: config.brokerageFirstPercent,
    secondPercent: config.brokerageSecondPercent,
    frozenDays: config.brokerageFrozenDays,
    withdrawMin: fenToYuan(config.brokerageWithdrawMinPrice),
    feePercent: config.brokerageWithdrawFeePercent,
    withdrawTypes: [...config.brokerageWithdrawTypes],
    posterUrls: config.brokeragePosterUrls.join('\n'),
  };
}

/** 保留最新的其他交易配置字段；禁止未读取配置、非法比例或新增未接入渠道。 */
export function applyBrokerageConfig(
  latest: TradeConfig,
  original: TradeConfig,
  values: BrokerageConfigValues,
): TradeConfig {
  if (keys.some((key) => JSON.stringify(latest[key]) !== JSON.stringify(original[key])))
    throw Error('分销配置已被其他操作修改，请重新读取后编辑');
  if (
    typeof values.brokerageEnabled !== 'boolean' ||
    ![1, 2].includes(values.brokerageEnabledCondition) ||
    ![1, 2, 3].includes(values.brokerageBindMode)
  )
    throw Error('分销模式不合法');
  for (const percent of [values.firstPercent, values.secondPercent, values.feePercent])
    if (!Number.isInteger(percent) || percent < 0 || percent > 100)
      throw Error('比例必须为0到100的整数');
  if (values.firstPercent + values.secondPercent > 100)
    throw Error('一级和二级总返佣比例不能超过100%');
  if (
    !Number.isInteger(values.frozenDays) ||
    values.frozenDays < 0 ||
    values.frozenDays > 2147483647
  )
    throw Error('冻结天数不合法');
  if (
    !Array.isArray(values.withdrawTypes) ||
    values.withdrawTypes.length > 20 ||
    new Set(values.withdrawTypes).size !== values.withdrawTypes.length ||
    values.withdrawTypes.some(
      (type) => ![1, 2, 3, 4].includes(type) && !original.brokerageWithdrawTypes.includes(type),
    )
  )
    throw Error('提现方式不合法或尚未接入');
  const posters = values.posterUrls
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);
  if (posters.length > 100 || posters.some((row) => row.length > 500))
    throw Error('海报地址最多100条，每条不超过500字');
  return {
    ...latest,
    brokerageEnabled: values.brokerageEnabled,
    brokerageEnabledCondition: values.brokerageEnabledCondition,
    brokerageBindMode: values.brokerageBindMode,
    brokerageFirstPercent: values.firstPercent,
    brokerageSecondPercent: values.secondPercent,
    brokerageWithdrawMinPrice: yuanToFen(values.withdrawMin),
    brokerageWithdrawFeePercent: values.feePercent,
    brokerageFrozenDays: values.frozenDays,
    brokerageWithdrawTypes: values.withdrawTypes,
    brokeragePosterUrls: posters,
  };
}

export function BrokerageConfigPanel() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const allowed = can('trade:config:query');
  const config = useQuery({
    queryKey: ['trade-config'],
    queryFn: getTradeConfig,
    enabled: allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: async (values: BrokerageConfigValues) => {
      if (!allowed || !can('trade:config:update') || !config.data)
        throw Error('没有配置修改权限或配置尚未读取');
      const latest = await getTradeConfig();
      const snapshot = applyBrokerageConfig(latest, config.data, values);
      return saveTradeConfig(snapshot, configValues(latest));
    },
  });
  if (!allowed) return <Result status="403" title="没有交易配置查询权限" />;
  if (config.isError)
    return (
      <Alert
        type="error"
        title="分销配置读取失败"
        description={String(config.error)}
        action={<Button onClick={() => void config.refetch()}>重试</Button>}
      />
    );
  if (!config.data) return <Alert type="info" title="正在读取真实交易配置..." />;
  const legacyTypes = config.data.brokerageWithdrawTypes.filter(
    (type) => ![1, 2, 3, 4].includes(type),
  );
  return (
    <ProForm<BrokerageConfigValues>
      key={config.dataUpdatedAt}
      initialValues={brokerageConfigValues(config.data)}
      disabled={!can('trade:config:update') || save.isPending}
      submitter={
        can('trade:config:update') ? { submitButtonProps: { loading: save.isPending } } : false
      }
      onFinish={async (values) => {
        if (save.isPending || !can('trade:config:update')) return false;
        try {
          await save.mutateAsync(values);
          message.success('分销配置已保存');
        } catch (error) {
          message.error(String(error));
          return false;
        }
        const result = await config.refetch();
        if (result.isError) message.warning('已保存，重新读取失败，请手动刷新');
        return true;
      }}
    >
      <FormSection number={1} title="分销与绑定">
        <ProFormSwitch name="brokerageEnabled" label="启用分销" />
        <ProFormSelect
          name="brokerageEnabledCondition"
          label="分销资格模式"
          options={[
            { value: 1, label: '人人分销（建立档案时自动开通）' },
            { value: 2, label: '指定分销（需后台开通）' },
          ]}
          rules={[{ required: true }]}
        />
        <ProFormSelect
          name="brokerageBindMode"
          label="推广关系绑定模式"
          options={[
            { value: 1, label: '模式1（已有绑定不可变更）' },
            { value: 2, label: '模式2（已有绑定不可变更）' },
            { value: 3, label: '允许换绑' },
          ]}
          extra="现有服务端模式1、2均禁止已有绑定重复变更；后台改推广员须另有分销修改权限。"
          rules={[{ required: true }]}
        />
        <ProFormTextArea
          name="posterUrls"
          label="分销海报地址"
          fieldProps={{ rows: 3 }}
          extra="每行一个，最多100个；海报生成与分享渠道由客户端实现。"
        />
      </FormSection>
      <FormSection
        number={2}
        title="返佣与冻结"
        description="一级为买家绑定的推广员，二级为该推广员的上级。开启单独分佣的商品按每件固定金额结算，不叠加全局比例。"
      >
        <ProFormDigit
          name="firstPercent"
          label="一级返佣比例（%）"
          min={0}
          max={100}
          fieldProps={{ precision: 0 }}
          rules={[{ required: true }]}
        />
        <ProFormDigit
          name="secondPercent"
          label="二级返佣比例（%）"
          min={0}
          max={100}
          fieldProps={{ precision: 0 }}
          rules={[{ required: true }]}
        />
        <ProFormDigit
          name="frozenDays"
          label="佣金冻结天数"
          min={0}
          max={2147483647}
          fieldProps={{ precision: 0 }}
          rules={[{ required: true }]}
        />
      </FormSection>
      <FormSection number={3} title="提现方式与手续费">
        <ProFormText name="withdrawMin" label="最低提现金额（元）" rules={[{ required: true }]} />
        <ProFormDigit
          name="feePercent"
          label="提现手续费比例（%）"
          min={0}
          max={100}
          fieldProps={{ precision: 0 }}
          rules={[{ required: true }]}
        />
        <ProFormSelect
          name="withdrawTypes"
          label="允许的提现方式"
          mode="multiple"
          options={[
            { value: 1, label: '钱包（审核后入账）' },
            { value: 2, label: '银行卡（线下打款核验）' },
            { value: 3, label: '微信收款码（线下打款核验）' },
            { value: 4, label: '支付宝收款码（线下打款核验）' },
            ...legacyTypes.map((value) => ({
              value,
              label: `历史编号 ${value}（未接入）`,
              disabled: true,
            })),
          ]}
        />
        <Alert
          type="warning"
          title="银行卡及收款码提现不调用外部代付接口，必须人工核实已经打款后才能登记完成。"
        />
        {!!legacyTypes.length && (
          <Alert type="info" title="原有未接入提现方式按现有配置保留，不允许新增。" />
        )}
      </FormSection>
    </ProForm>
  );
}

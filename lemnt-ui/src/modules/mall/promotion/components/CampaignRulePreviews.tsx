import { useState } from 'react';
import { Alert, Form, Input, InputNumber, Space, Typography } from 'antd';
import { bargainRuleExample, rewardExample } from '../campaignRulePreview';
import type { ActivityEditorValues, BargainActivitySave } from '../types';
import type { CombinationForm } from './CombinationActivityForm';

export function RewardRulePreview() {
  const form = Form.useFormInstance<ActivityEditorValues>();
  const condition = Form.useWatch('conditionType', { form, preserve: true });
  const rows = Form.useWatch('rules', { form, preserve: true }) ?? [];
  const [amount, setAmount] = useState('');
  const [quantity, setQuantity] = useState<number | null>(1);
  const example = rewardExample(condition, rows, amount, quantity);
  return (
    <Alert
      type="info"
      showIcon
      title="满减命中试算（示例，不是订单报价）"
      description={
        <Space orientation="vertical">
          <Typography.Text>
            仅输入适用商品在会员折扣、活动折扣后的金额，与件数条件取最高命中档，不叠加不同档位。
            优惠券、积分抵扣和实际配送仍由结算服务核验。
          </Typography.Text>
          <Space wrap>
            <Input
              aria-label="示例适用金额"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="示例适用金额（元）"
            />
            {condition === 'COUNT' && (
              <InputNumber
                aria-label="示例商品件数"
                min={1}
                max={2147483647}
                precision={0}
                value={quantity}
                onChange={setQuantity}
              />
            )}
          </Space>
          {example ? (
            <Typography.Text strong>
              {example.tier ? `命中第 ${example.tier} 档` : '未达到最低门槛'}； 减免 ¥
              {example.discount}，适用商品小计 ¥{example.remaining}
              {example.row?.freeDelivery && '；包邮'}
              {!!example.row?.point && `；配置赠 ${example.row.point} 积分`}
              {!!example.row?.couponCounts && '；配置赠券（实际发放按资格和名额）'}
            </Typography.Text>
          ) : (
            <Typography.Text type="secondary">请完善递增阶梯规则及试算金额</Typography.Text>
          )}
        </Space>
      }
    />
  );
}

export function CombinationRulePreview() {
  const form = Form.useFormInstance<CombinationForm>();
  const count = Form.useWatch('userSize', form);
  const hours = Form.useWatch('limitDuration', form);
  const virtual = Form.useWatch('virtualGroup', form);
  const valid =
    typeof count === 'number' &&
    Number.isInteger(count) &&
    count >= 2 &&
    typeof hours === 'number' &&
    Number.isInteger(hours) &&
    hours >= 1;
  return (
    <Alert
      type="info"
      showIcon
      title="成团场景"
      description={
        valid
          ? `团长发起后 ${hours} 小时内需累计 ${count} 人（团长 + ${count - 1} 人）成团。${
              virtual === 'true'
                ? '到期未满按商家规则成团，人数只显示真实参团会员。'
                : virtual === 'false'
                  ? '到期未满时，服务端过期任务将整团标记失败。'
                  : '请选择到期策略。'
            } 活动时间决定可开团时段，已开团的有效期按团记录单独核验。`
          : '完善成团人数与拼团时限后查看场景'
      }
    />
  );
}

export function BargainRulePreview() {
  const form = Form.useFormInstance<BargainActivitySave>();
  const first = Form.useWatch('bargainFirstPrice', form);
  const min = Form.useWatch('bargainMinPrice', form);
  const low = Form.useWatch('randomMinPrice', form);
  const high = Form.useWatch('randomMaxPrice', form);
  const helperCount = Form.useWatch('helpMaxCount', form);
  const perMember = Form.useWatch('bargainCount', form);
  const example = bargainRuleExample(first, min, low, high, helperCount, perMember);
  return (
    <Alert
      type="info"
      showIcon
      title="助力规则试算"
      description={
        example
          ? `首位助力后随机价格范围 ¥${example.lowest} – ¥${example.highest}；达到底价或累计 ${example.helpCount} 位不同助力人之一即成功。人数达标时未必达到底价。每位会员在本活动内最多助力 ${example.perMemberCount} 次，同一砍价记录只能助力一次。实际随机减免与资格由服务端核验。`
          : '请先完善起始价、底价、随机金额区间及帮砍次数'
      }
    />
  );
}

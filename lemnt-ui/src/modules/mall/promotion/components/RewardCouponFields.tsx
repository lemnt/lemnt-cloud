import { useState } from 'react';
import { Alert, Button, Flex, InputNumber, Select, Space, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { getCouponTemplatePage } from '@/modules/mall/checkout/api/checkoutApi';
import { checkoutKeys } from '@/modules/mall/checkout/hooks/checkoutKeys';
import { usePermission } from '@/shared/hooks/usePermission';
import { activityId } from '../api/promotionApi';

interface CouponGiftRow {
  id: string;
  count: number | null;
}

/** 仅用于编辑器；空数量保留为空，使最终提交校验能阻止不完整的草稿。 */
export function parseCouponGiftRows(text = ''): CouponGiftRow[] {
  if (!text.trim()) return [];
  const seen = new Set<string>();
  return text.split(',').map((token) => {
    const parts = token.trim().split(':');
    if (parts.length !== 2) throw Error('赠券配置格式不合法');
    const id = activityId(parts[0]);
    if (seen.has(id)) throw Error('同一阶梯中的优惠券模板不可重复');
    seen.add(id);
    const count = parts[1] === '' ? null : Number(parts[1]);
    if (count != null && (!Number.isInteger(count) || count < 1 || count > 99))
      throw Error('赠送优惠券数量须为1至99的整数');
    return { id, count };
  });
}

export function serializeCouponGiftRows(rows: CouponGiftRow[]) {
  return rows.map(({ id, count }) => id + ':' + (count ?? '')).join(',');
}

/** 选择真实优惠券模板并配置数量；没目录权限时仅显示和保留已有关联。 */
export function RewardCouponFields({
  value = '',
  onChange,
}: {
  value?: string;
  onChange?: (v: string) => void;
}) {
  const { can } = usePermission();
  // ProForm 的 disabled 在 AntD 组件上下文中生效，无需使用内部状态判断。
  const canLookup = can('mall:coupon-template:list');
  const [keyword, setKeyword] = useState('');
  const [pageNum, setPageNum] = useState(1);
  const params = {
    keyword: keyword.trim() || undefined,
    giftEligible: true,
    pageNum,
    pageSize: 20,
  };
  const templates = useQuery({
    queryKey: checkoutKeys.templatePage(params),
    queryFn: () => getCouponTemplatePage(params),
    enabled: canLookup,
  });
  let rows: CouponGiftRow[] = [];
  let invalid = false;
  try {
    rows = parseCouponGiftRows(value);
  } catch {
    invalid = true;
  }
  const available = canLookup && templates.isSuccess ? templates.data.records : [];
  const byId = new Map(available.map((row) => [row.id, row]));
  const options = available
    .filter((row) => !rows.some((item) => item.id === row.id))
    .map((row) => ({ value: row.id, label: row.name + '（' + row.code + '）' }));
  if (invalid)
    return <Alert type="error" title="已有赠券配置异常，请核对原始活动数据，不会自动覆盖。" />;
  return (
    <Space orientation="vertical" style={{ width: '100%' }}>
      {!canLookup && (
        <Alert
          type="info"
          title="缺少优惠券模板列表权限"
          description="仅显示原有模板编号，不会请求未授权目录；无法新增模板。"
        />
      )}
      {canLookup && templates.isError && (
        <Alert
          type="error"
          title="优惠券模板读取失败"
          action={<Button onClick={() => templates.refetch()}>重试</Button>}
        />
      )}
      {!rows.length && <Typography.Text type="secondary">未设置赠券</Typography.Text>}
      {rows.map((row, index) => (
        <Flex key={row.id} gap={12} wrap="wrap" align="center">
          <Typography.Text strong>{byId.get(row.id)?.name ?? '模板编号 ' + row.id}</Typography.Text>
          {byId.get(row.id)?.enabled === false && (
            <Typography.Text type="warning">已停用，请核对</Typography.Text>
          )}
          <Space>
            <InputNumber
              aria-label={`优惠券 ${row.id} 赠送数量`}
              value={row.count}
              min={1}
              max={99}
              precision={0}
              onChange={(count) =>
                onChange?.(
                  serializeCouponGiftRows(
                    rows.map((item, i) => (i === index ? { ...item, count } : item)),
                  ),
                )
              }
            />
            <Button
              type="link"
              danger
              onClick={() =>
                onChange?.(serializeCouponGiftRows(rows.filter((item) => item.id !== row.id)))
              }
            >
              移除
            </Button>
          </Space>
        </Flex>
      ))}
      <Select<string>
        aria-label="选择赠送优惠券"
        placeholder="搜索真实优惠券模板"
        value={undefined}
        showSearch={{
          filterOption: false,
          onSearch: (v) => {
            setKeyword(v);
            setPageNum(1);
          },
          searchValue: keyword,
        }}
        options={options}
        loading={canLookup && templates.isFetching}
        disabled={!canLookup ? true : undefined}
        onChange={(id) => {
          if (!available.some((row) => row.id === id) || rows.some((row) => row.id === id)) return;
          onChange?.(serializeCouponGiftRows([...rows, { id, count: 1 }]));
          setKeyword('');
          setPageNum(1);
        }}
        notFoundContent={templates.isSuccess ? '暂无可选模板或需缩小搜索范围' : '模板未读取完成'}
      />
      {canLookup && templates.isSuccess && templates.data.total > 20 && (
        <Space>
          <Button size="small" disabled={pageNum === 1} onClick={() => setPageNum(pageNum - 1)}>
            上一页
          </Button>
          <span>
            第 {pageNum} 页 · 共 {templates.data.total} 个可选模板
          </span>
          <Button
            size="small"
            disabled={pageNum * 20 >= templates.data.total}
            onClick={() => setPageNum(pageNum + 1)}
          >
            下一页
          </Button>
        </Space>
      )}
    </Space>
  );
}

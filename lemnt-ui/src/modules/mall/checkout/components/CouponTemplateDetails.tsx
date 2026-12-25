import { Tag } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { usePermission } from '@/shared/hooks/usePermission';
import { getCategoryList, getSpuList } from '../../catalog/api/catalogApi';
import { catalogKeys } from '../../catalog/hooks/catalogKeys';
import { couponKindEnum } from '../constants';
import type { CouponTemplate } from '../types';

const TAKE_TYPES = { ADMIN: '后台发放', USER: '会员领取', REGISTER: '注册赠送' };
const PRODUCT_SCOPES = { ALL: '全部商品', SPU_IDS: '指定SPU', CATEGORY_IDS: '指定分类' };

function limitLabel(count: number | undefined) {
  return count === -1 ? '不限（-1）' : count;
}

export function CouponTemplateDetails({ value }: { value: CouponTemplate }) {
  const { can } = usePermission();
  const categoryScope = value.productScope === 'CATEGORY_IDS';
  const spuScope = value.productScope === 'SPU_IDS';
  const canListCategories = categoryScope && can('product:category:list');
  const canListSpus = spuScope && can('product:spu:list');
  const categories = useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: getCategoryList,
    enabled: canListCategories,
  });
  const spuQuery = { pageNum: 1, pageSize: 100 };
  const spus = useQuery({
    queryKey: catalogKeys.spus(spuQuery),
    queryFn: () => getSpuList(spuQuery),
    enabled: canListSpus,
  });
  const labels = new Map(
    (canListCategories ? (categories.data ?? []) : canListSpus ? (spus.data?.data ?? []) : []).map(
      (row) => [row.id, row.name],
    ),
  );
  const scopeValues = (value.productScopeValues ?? []).map((id) =>
    labels.has(id) ? labels.get(id) + '（' + id + '）' : id,
  );
  return (
    <AdminDetailTabs
      defaultActiveKey="view-0"
      items={[
        {
          key: 'view-0',
          label: '基本信息与优惠',
          forceRender: true,
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="基本信息"
                items={[
                  { key: 'id', label: '编号', children: value.id },
                  { key: 'code', label: '模板编码', children: value.code },
                  { key: 'name', label: '名称', children: value.name },
                  { key: 'kind', label: '类型', children: couponKindEnum[value.kind].text },
                  { key: 'threshold', label: '商品金额门槛（元）', children: value.threshold },
                  {
                    key: 'enabled',
                    label: '状态',
                    children: (
                      <Tag color={value.enabled ? 'green' : undefined}>
                        {value.enabled ? '启用' : '停用'}
                      </Tag>
                    ),
                  },
                  {
                    key: 'description',
                    label: '使用说明',
                    children: value.description,
                    span: 'filled',
                  },
                ]}
              />
              <AdminDetailSection
                title="优惠规则"
                items={
                  value.kind === 'FIXED'
                    ? [{ key: 'fixed', label: '满减金额（元）', children: value.fixedAmount }]
                    : [
                        {
                          key: 'discount',
                          label: '支付百分比（80表示8折）',
                          children: value.discountPercent,
                        },
                        {
                          key: 'discount-limit',
                          label: '最多优惠金额（元）',
                          children: value.discountLimit,
                        },
                      ]
                }
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'view-1',
          label: '发放与适用范围',
          forceRender: true,
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="发放规则"
                items={[
                  {
                    key: 'total',
                    label: '会员自助领取总名额',
                    children:
                      value.takeType === 'USER' ? limitLabel(value.totalCount) : '不适用后台发放',
                  },
                  { key: 'issued', label: '已发放数量', children: value.issuedCount },
                  { key: 'used', label: '已使用数量', children: value.useCount },
                  {
                    key: 'take-type',
                    label: '领取方式',
                    children: TAKE_TYPES[value.takeType ?? 'ADMIN'],
                  },
                  {
                    key: 'take-limit',
                    label: '每人限领',
                    children: limitLabel(value.takeLimitCount),
                  },
                ]}
              />
              <AdminDetailSection
                title="适用范围"
                items={[
                  {
                    key: 'scope',
                    label: '适用范围',
                    children: PRODUCT_SCOPES[value.productScope ?? 'ALL'],
                  },
                  ...(categoryScope || spuScope
                    ? [
                        {
                          key: 'scope-values',
                          label: categoryScope ? '适用分类' : '适用商品',
                          children: scopeValues.join('、'),
                          span: 'filled' as const,
                        },
                      ]
                    : []),
                ]}
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'view-2',
          label: '有效期',
          forceRender: true,
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="有效期"
                items={[
                  {
                    key: 'validity',
                    label: '有效期类型',
                    children: value.validityType === 'TERM' ? '领取后生效' : '固定日期',
                  },
                  ...(value.validityType === 'TERM'
                    ? [
                        {
                          key: 'fixed-start',
                          label: '领取后生效天数',
                          children: value.fixedStartTerm,
                        },
                        { key: 'fixed-end', label: '生效后有效天数', children: value.fixedEndTerm },
                      ]
                    : [
                        {
                          key: 'valid-from',
                          label: '生效时间（数据库时区）',
                          children: value.validFrom,
                        },
                        {
                          key: 'valid-until',
                          label: '过期时间（右开边界）',
                          children: value.validUntil,
                        },
                      ]),
                ]}
              />
            </AdminDetailStack>
          ),
        },
      ]}
    />
  );
}

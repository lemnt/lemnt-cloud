import { useState } from 'react';
import { Alert, Button, Input, Pagination, Select, Space, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { getCategoryList, getSpuList } from '@/modules/mall/catalog/api/catalogApi';
import { getCouponTemplatePage } from '@/modules/mall/checkout/api/checkoutApi';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSeckillActivityPage } from '../../api/seckillApi';
import { getCombinationActivityPage } from '../../api/combinationApi';

export type DiyBusinessComponentType =
  'ProductList' | 'CategoryGrid' | 'CouponList' | 'SeckillList' | 'CombinationList';

interface DiyBusinessFieldsProps {
  type: DiyBusinessComponentType;
  value: readonly string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

interface BusinessRow {
  id: string;
  name: string;
}

interface BusinessPage {
  records: BusinessRow[];
  total: number;
}

const PAGE_SIZE = 20;
const MAX_SELECTION = 20;
const SOURCES = {
  ProductList: { label: '商品', permission: 'product:spu:list', paged: true },
  CategoryGrid: { label: '分类', permission: 'product:category:list', paged: false },
  CouponList: { label: '优惠券模板', permission: 'mall:coupon-template:list', paged: true },
  SeckillList: { label: '秒杀活动', permission: 'mall:promotion:list', paged: true },
  CombinationList: { label: '拼团活动', permission: 'mall:promotion:list', paged: true },
} as const;

export async function getBusinessPage(
  type: DiyBusinessComponentType,
  keyword: string,
  pageNum: number,
): Promise<BusinessPage> {
  const params = { name: keyword || undefined, pageNum, pageSize: PAGE_SIZE };
  switch (type) {
    case 'ProductList': {
      const result = await getSpuList({ ...params, status: 'ON_SHELF' });
      return { records: result.data, total: result.total };
    }
    case 'CategoryGrid': {
      const records = (await getCategoryList()).filter((row) => row.status === 'ENABLED');
      return { records, total: records.length };
    }
    case 'CouponList': {
      return getCouponTemplatePage({
        pageNum,
        pageSize: PAGE_SIZE,
        keyword: keyword || undefined,
        enabled: true,
        takeType: 'USER',
      });
    }
    case 'SeckillList':
      return getSeckillActivityPage({ ...params, status: 0 });
    case 'CombinationList':
      return getCombinationActivityPage({ ...params, status: 0 });
  }
}

/** 不丢弃搜索未命中的已选编号，也不会将未知编号冒充为商品或活动名称。 */
export function diyBusinessOptions(rows: BusinessRow[], selected: readonly string[]) {
  const options = new Map(
    rows.map((row) => [row.id, { value: row.id, label: row.name + '（' + row.id + '）' }]),
  );
  for (const id of selected) {
    if (!options.has(id)) options.set(id, { value: id, label: '编号 ' + id });
  }
  return [...options.values()];
}

export function DiyBusinessFields(props: DiyBusinessFieldsProps) {
  return <BusinessSelector key={props.type} {...props} />;
}

function BusinessSelector({ type, value, onChange, disabled = false }: DiyBusinessFieldsProps) {
  const { can } = usePermission();
  const source = SOURCES[type];
  const allowed = can(source.permission);
  const [keyword, setKeyword] = useState('');
  const [pageNum, setPageNum] = useState(1);
  const remoteKeyword = source.paged ? keyword : '';
  const remotePage = source.paged ? pageNum : 1;
  const query = useQuery({
    queryKey: ['diy', 'business-options', type, remoteKeyword, remotePage],
    queryFn: () => getBusinessPage(type, remoteKeyword, remotePage),
    enabled: allowed,
  });
  const available = allowed && query.isSuccess && !query.isError ? query.data.records : [];
  const filtered = source.paged
    ? available
    : available.filter((row) =>
        (row.name + ' ' + row.id).toLowerCase().includes(keyword.toLowerCase()),
      );
  const rows = source.paged
    ? filtered
    : filtered.slice((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE);
  const total = source.paged
    ? allowed && !query.isError
      ? (query.data?.total ?? 0)
      : 0
    : filtered.length;
  const options = diyBusinessOptions(rows, value);
  const isDisabled = disabled || !allowed || !query.isSuccess || query.isError;

  return (
    <Space orientation="vertical" size="small" style={{ width: '100%' }}>
      {!allowed && (
        <Alert type="warning" title={'没有' + source.label + '列表权限，保留原已选编号'} />
      )}
      {allowed && query.isError && (
        <Alert
          type="error"
          title={source.label + '读取失败，已选编号保留'}
          action={<Button onClick={() => void query.refetch()}>重试</Button>}
        />
      )}
      <Input.Search
        placeholder={'搜索' + source.label + (source.paged ? '名称' : '名称或编号')}
        allowClear
        enterButton="查询"
        disabled={disabled || !allowed}
        loading={query.isFetching}
        onSearch={(text) => {
          setKeyword(text.trim());
          setPageNum(1);
        }}
      />
      <Select<string[]>
        mode="multiple"
        showSearch={false}
        value={[...value]}
        options={options}
        placeholder={'请选择' + source.label}
        disabled={isDisabled}
        loading={query.isFetching}
        maxCount={MAX_SELECTION}
        style={{ width: '100%' }}
        onChange={(ids) => {
          if (isDisabled || (ids.length > MAX_SELECTION && ids.length >= value.length)) return;
          const selectedBefore = new Set(value);
          const availableIds = new Set(rows.map((row) => row.id));
          if (ids.every((id) => selectedBefore.has(id) || availableIds.has(id))) onChange(ids);
        }}
        notFoundContent={query.isFetching ? '读取中…' : '没有匹配数据'}
      />
      <Pagination
        size="small"
        simple
        current={pageNum}
        pageSize={PAGE_SIZE}
        total={total}
        disabled={disabled || !allowed || query.isFetching || query.isError}
        showSizeChanger={false}
        onChange={setPageNum}
      />
      <Typography.Text type="secondary">
        已选 {value.length}/{MAX_SELECTION}，已选编号不因分页或搜索变化而丢失。
      </Typography.Text>
    </Space>
  );
}

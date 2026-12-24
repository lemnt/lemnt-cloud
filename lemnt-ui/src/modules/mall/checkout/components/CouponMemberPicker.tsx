import { ProForm } from '@ant-design/pro-components';
import { positiveId } from '../checkoutDecoders';
import { useState } from 'react';
import { Alert, Button, Input, Select, Space } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { getMembers } from '@/modules/member/account/api/memberApi';
import { memberKeys } from '@/modules/member/account/types';
import { usePermission } from '@/shared/hooks/usePermission';

interface CouponMemberPickerProps {
  value?: string;
  onChange?: (id: string) => void;
}

/** 按会员真实信息搜索；仅有发券权限的操作员仍可按已知编号发放，不额外读取会员目录。 */
export function CouponMemberPicker({ value, onChange }: CouponMemberPickerProps) {
  const { can } = usePermission();
  const queryAllowed = can('member:user:query');
  const [kind, setKind] = useState<'nickname' | 'mobile'>('nickname');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState<{
    nickname?: string;
    mobile?: string;
    pageNum: number;
    pageSize: number;
  }>();
  const members = useQuery({
    queryKey: memberKeys.users(query ?? { pageNum: 1, pageSize: 20 }),
    queryFn: () => getMembers(query!),
    enabled: queryAllowed && !!query,
  });
  if (!queryAllowed)
    return (
      <Space orientation="vertical" style={{ width: '100%' }}>
        <Alert type="info" title="没有会员查询权限，仅可输入已知会员编号" />
        <Input
          aria-label="目标会员编号"
          value={value ?? ''}
          onChange={(e) => onChange?.(e.target.value.trim())}
        />
      </Space>
    );
  const options = (query && members.isSuccess ? members.data.records : []).map((member) => ({
    value: member.id,
    label: `${member.nickname || '未设置昵称'}${member.mobile ? ' · 尾号' + member.mobile.slice(-4) : ''}（${member.id}）`,
  }));
  if (value && !options.some((option) => option.value === value))
    options.unshift({ value, label: '已选会员 ' + value });
  const perform = (keyword: string) => {
    if (!keyword.trim()) return;
    setQuery({ [kind]: keyword.trim(), pageNum: 1, pageSize: 20 });
  };
  return (
    <Space orientation="vertical" style={{ width: '100%' }}>
      <Space.Compact block>
        <Select<'nickname' | 'mobile'>
          aria-label="会员搜索方式"
          style={{ width: 128 }}
          value={kind}
          onChange={(next) => {
            setKind(next);
            setSearch('');
          }}
          options={[
            { value: 'nickname', label: '昵称' },
            { value: 'mobile', label: '手机号' },
          ]}
        />
        <Input.Search
          aria-label="搜索目标会员"
          placeholder={kind === 'nickname' ? '输入会员昵称' : '输入手机号'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onSearch={perform}
          enterButton="查询"
          loading={members.isFetching}
        />
      </Space.Compact>
      {members.isError && query && (
        <Alert
          type="error"
          title="会员读取失败"
          action={<Button onClick={() => members.refetch()}>重试</Button>}
        />
      )}
      <Select<string>
        aria-label="目标会员"
        value={value}
        options={options}
        placeholder="查询后选择目标会员"
        loading={members.isFetching}
        onChange={onChange}
        notFoundContent={query ? '暂无符合条件的会员' : '请先查询会员'}
      />
      {!!query && members.isSuccess && members.data.total > members.data.records.length && (
        <Space>
          <Button
            size="small"
            disabled={query.pageNum === 1}
            onClick={() => setQuery({ ...query, pageNum: query.pageNum - 1 })}
          >
            上一页
          </Button>
          <span>
            第 {query.pageNum} 页 · 共 {members.data.total} 人
          </span>
          <Button
            size="small"
            disabled={query.pageNum * query.pageSize >= members.data.total}
            onClick={() => setQuery({ ...query, pageNum: query.pageNum + 1 })}
          >
            下一页
          </Button>
        </Space>
      )}
    </Space>
  );
}

export function CouponMemberField() {
  return (
    <ProForm.Item
      name="memberId"
      label="目标会员"
      rules={[
        { required: true },
        {
          validator: (_, v) => {
            positiveId(v);
            return Promise.resolve();
          },
        },
      ]}
    >
      <CouponMemberPicker />
    </ProForm.Item>
  );
}

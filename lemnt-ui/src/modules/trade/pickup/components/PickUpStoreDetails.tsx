import { Tag } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { PickUpStore } from '../api/pickUpApi';

export function PickUpStoreDetails({ value }: { value: PickUpStore }) {
  return (
    <>
      <AdminDetailSection
        title="门店资料"
        items={[
          { key: 'name', label: '门店名称', children: value.name },
          { key: 'phone', label: '电话', children: value.phone },
          {
            key: 'status',
            label: '状态',
            children: (
              <Tag color={value.status === 0 ? 'green' : undefined}>
                {value.status === 0 ? '开启' : '关闭'}
              </Tag>
            ),
          },
          { key: 'logo', label: 'logo 地址', children: value.logo, span: 'filled' },
          { key: 'introduction', label: '简介', children: value.introduction, span: 'filled' },
        ]}
      />
      <AdminDetailSection
        title="门店地址"
        items={[
          { key: 'area', label: '地区编号', children: value.areaId },
          { key: 'latitude', label: '纬度', children: value.latitude },
          { key: 'longitude', label: '经度', children: value.longitude },
          { key: 'address', label: '详细地址', children: value.detailAddress, span: 'filled' },
        ]}
      />
      <AdminDetailSection
        title="营业时间与核销店员"
        items={[
          { key: 'opening', label: '开门时间', children: value.openingTime },
          { key: 'closing', label: '关门时间', children: value.closingTime },
          {
            key: 'verify-users',
            label: '核销管理员编号',
            children: value.verifyUserIds.join('、'),
            span: 'filled',
          },
        ]}
      />
    </>
  );
}

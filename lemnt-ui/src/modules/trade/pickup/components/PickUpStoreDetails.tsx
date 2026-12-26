import { Image } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import type { PickUpStore } from '../api/pickUpApi';

export function PickUpStoreDetails({ value }: { value: PickUpStore }) {
  return (
    <AdminDetailTabs
      defaultActiveKey="profile"
      items={[
        {
          key: 'profile',
          label: '门店资料',
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="门店信息"
                items={[
                  { key: 'name', label: '门店名称', children: value.name },
                  { key: 'id', label: '门店编号', children: value.id },
                  { key: 'phone', label: '联系电话', children: value.phone },
                  {
                    key: 'status',
                    label: '状态',
                    children: (
                      <AdminStateTag tone={value.status === 0 ? 'success' : 'default'}>
                        {value.status === 0 ? '开启' : '关闭'}
                      </AdminStateTag>
                    ),
                  },
                  {
                    key: 'logo',
                    label: '门店标识',
                    children:
                      value.logo && /^https?:\/\/[^\s]+$/i.test(value.logo) ? (
                        <Image width={96} src={value.logo} alt={value.name} />
                      ) : (
                        value.logo
                      ),
                  },
                  {
                    key: 'introduction',
                    label: '简介',
                    children: value.introduction,
                    span: 'filled',
                  },
                ]}
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'address',
          label: '门店地址',
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="地址信息"
                items={[
                  { key: 'area', label: '地区编号', children: value.areaId },
                  { key: 'latitude', label: '纬度', children: value.latitude },
                  { key: 'longitude', label: '经度', children: value.longitude },
                  {
                    key: 'address',
                    label: '详细地址',
                    children: value.detailAddress,
                    span: 'filled',
                  },
                ]}
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'operations',
          label: '营业与核销',
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="营业时间与核销店员"
                items={[
                  { key: 'opening', label: '开门时间', children: value.openingTime },
                  { key: 'closing', label: '关门时间', children: value.closingTime },
                  { key: 'count', label: '已绑定核销店员', children: value.verifyUserIds.length },
                  {
                    key: 'verify-users',
                    label: '核销管理员编号',
                    children: value.verifyUserIds.join('、') || '未绑定',
                    span: 'filled',
                  },
                ]}
              />
            </AdminDetailStack>
          ),
        },
      ]}
    />
  );
}

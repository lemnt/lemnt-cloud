import { ProFormSelect, ProFormText, ProFormTextArea } from '@ant-design/pro-components';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import type { PickUpStore, PickUpStoreSave } from '../api/pickUpApi';

export interface StoreForm {
  name: string;
  introduction?: string | null;
  phone: string;
  areaId: string;
  detailAddress: string;
  logo?: string | null;
  openingTime: string;
  closingTime: string;
  latitude?: string | null;
  longitude?: string | null;
  verifyUserIds: string;
  status: 0 | 1;
}
export function storeFormValues(store?: PickUpStore): StoreForm {
  return store
    ? {
        name: store.name,
        introduction: store.introduction,
        phone: store.phone,
        areaId: store.areaId,
        detailAddress: store.detailAddress,
        logo: store.logo,
        openingTime: store.openingTime,
        closingTime: store.closingTime,
        latitude: store.latitude,
        longitude: store.longitude,
        verifyUserIds: store.verifyUserIds.join(','),
        status: store.status,
      }
    : {
        name: '',
        introduction: null,
        phone: '',
        areaId: '',
        detailAddress: '',
        logo: null,
        openingTime: '09:00:00',
        closingTime: '21:00:00',
        latitude: null,
        longitude: null,
        verifyUserIds: '',
        status: 0,
      };
}

export function parseClerkIds(value?: string): string[] {
  const ids = (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (ids.some((id) => !/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n)) {
    throw Error('管理员编号必须为有效的正整数');
  }
  if (ids.length > 20) throw Error('核销店员最多20人');
  if (new Set(ids).size !== ids.length) throw Error('不能重复绑定同一管理员');
  return ids;
}

export function storeFormPayload(value: StoreForm): PickUpStoreSave {
  return {
    ...value,
    verifyUserIds: parseClerkIds(value.verifyUserIds),
  };
}

export function PickUpStoreForm() {
  return (
    <>
      <FormSection number={1} title="门店资料">
        <div className={formStyles.grid}>
          <ProFormText name="name" label="门店名称" rules={[{ required: true }, { max: 100 }]} />
          <ProFormText name="phone" label="电话" rules={[{ required: true }, { max: 32 }]} />
          <ProFormText name="logo" label="logo 地址" />
          <ProFormSelect
            name="status"
            label="状态"
            options={[
              { value: 0, label: '开启' },
              { value: 1, label: '关闭' },
            ]}
          />
        </div>
        <ProFormTextArea name="introduction" label="简介" fieldProps={{ maxLength: 500 }} />
      </FormSection>
      <FormSection number={2} title="门店地址">
        <div className={formStyles.grid}>
          <ProFormText name="areaId" label="地区编号" rules={[{ required: true }]} />
          <ProFormText
            name="detailAddress"
            formItemProps={{ className: formStyles.fullWidth }}
            label="详细地址"
            rules={[{ required: true }, { max: 255 }]}
          />
          <ProFormText name="latitude" label="纬度" />
          <ProFormText name="longitude" label="经度" />
        </div>
      </FormSection>
      <FormSection number={3} title="营业时间与核销店员">
        <div className={formStyles.grid}>
          <ProFormText name="openingTime" label="开门时间 HH:mm:ss" rules={[{ required: true }]} />
          <ProFormText name="closingTime" label="关门时间 HH:mm:ss" rules={[{ required: true }]} />
        </div>
        <ProFormText name="verifyUserIds" label="核销管理员编号（逗号分隔）" />
      </FormSection>
    </>
  );
}

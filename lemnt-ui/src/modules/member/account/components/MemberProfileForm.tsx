import {
  ProFormDatePicker,
  ProFormSelect,
  ProFormText,
  ProFormTextArea,
  ProFormTreeSelect,
} from '@ant-design/pro-components';
import { Alert, Button } from 'antd';
import { areaOptions, type AreaNode } from '@/modules/system/area/api/areaApi';
import { FormSection } from '@/shared/components/FormSection';
import formStyles from '@/shared/components/formSection.module.css';
import { memberStatusOptions } from '../types';

interface MemberProfileFormProps {
  areas?: AreaNode[];
  areasLoading: boolean;
  areasError: boolean;
  onRetryAreas: () => void;
}

/** 资料维护与积分、等级等资产操作分别提交，不在本表单修改资产。 */
export function MemberProfileForm({
  areas,
  areasLoading,
  areasError,
  onRetryAreas,
}: MemberProfileFormProps) {
  return (
    <>
      <FormSection number={1} title="基本资料">
        <div className={formStyles.grid}>
          <ProFormText name="nickname" label="昵称" rules={[{ required: true }, { max: 80 }]} />
          <ProFormText name="name" label="真实姓名" rules={[{ max: 30 }]} />
          <ProFormSelect
            name="sex"
            label="性别"
            options={[
              { label: '未知', value: 0 },
              { label: '男', value: 1 },
              { label: '女', value: 2 },
            ]}
          />
          <ProFormDatePicker name="birthday" label="生日" />
          <ProFormText
            name="avatar"
            formItemProps={{ className: formStyles.fullWidth }}
            label="头像HTTPS地址"
            rules={[{ pattern: /^https:\/\// }, { max: 500 }]}
          />
        </div>
      </FormSection>
      <FormSection number={2} title="联系信息">
        <div className={formStyles.grid}>
          <ProFormText
            name="mobile"
            label="手机号"
            extra="保留掩码不修改，变更时请填写完整号码"
            rules={[
              { required: true },
              { pattern: /^(?:[+]?[0-9]{7,20}|.{2}\*{4}.{3}|\*{4})$/, message: '请输入有效手机号' },
            ]}
          />
          <ProFormText
            name="email"
            label="邮箱"
            rules={[
              { pattern: /^(?:\*{4}|[^@\s]+@[^@\s]+\.[^@\s]+)$/, message: '请输入有效邮箱' },
              { max: 254 },
            ]}
          />
          <ProFormTreeSelect
            name="areaId"
            label="地区（留空保留原值）"
            disabled={!areas || areasError}
            fieldProps={{
              treeData: areaOptions(areas ?? []),
              showSearch: true,
              treeNodeFilterProp: 'title',
              loading: areasLoading,
            }}
          />
        </div>
        {areasError && (
          <Alert
            type="error"
            title="地区加载失败，未修改原地区"
            action={<Button onClick={onRetryAreas}>重试</Button>}
          />
        )}
      </FormSection>
      <FormSection number={3} title="后台管理">
        <div className={formStyles.grid}>
          <ProFormSelect
            name="status"
            label="状态"
            options={memberStatusOptions}
            rules={[{ required: true }]}
          />
        </div>
        <ProFormTextArea name="mark" label="后台备注" rules={[{ max: 255 }]} />
      </FormSection>
    </>
  );
}

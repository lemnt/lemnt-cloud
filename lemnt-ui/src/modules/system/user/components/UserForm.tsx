import { ProFormText, ProFormSelect, ProFormTreeSelect } from '@ant-design/pro-components';
import { SystemStatus, systemStatusOptions } from '@/modules/system/constants';
import { FormSection } from '@/shared/components/FormSection';
import { passwordRules } from '../constants';
import type { UserDetailResponse } from '../types';
import type { TreeSelectProps } from 'antd';
import formStyles from '@/shared/components/formSection.module.css';

interface UserFormProps {
  isEdit: boolean;
  formData: UserDetailResponse;
  departmentFieldProps: TreeSelectProps<number>;
}

export function UserForm({ isEdit, formData, departmentFieldProps }: UserFormProps) {
  return (
    <>
      <FormSection number={1} title="账号资料">
        <div className={formStyles.grid}>
          <ProFormText
            name="userName"
            label="用户账号"
            disabled={isEdit}
            rules={[{ required: true, min: 2, max: 30 }]}
          />
          <ProFormText
            name="nickName"
            label="用户昵称"
            rules={[{ required: true, whitespace: true }]}
            fieldProps={{ maxLength: 30 }}
          />
          {!isEdit && (
            <ProFormText.Password name="password" label="用户密码" rules={passwordRules} />
          )}
          <ProFormTreeSelect name="deptId" label="所属部门" fieldProps={departmentFieldProps} />
        </div>
      </FormSection>
      <FormSection number={2} title="联系信息">
        <div className={formStyles.grid}>
          <ProFormText
            name="phonenumber"
            formItemProps={{ className: formStyles.thirdWidth }}
            label="手机号码"
            rules={[{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号码' }]}
            fieldProps={{ maxLength: 11 }}
          />
          <ProFormText
            name="email"
            formItemProps={{ className: formStyles.thirdWidth }}
            label="邮箱"
            rules={[{ type: 'email' }]}
            fieldProps={{ maxLength: 50 }}
          />
          <ProFormSelect
            name="sex"
            formItemProps={{ className: formStyles.thirdWidth }}
            label="性别"
            options={[
              { label: '男', value: '0' },
              { label: '女', value: '1' },
              { label: '未知', value: '2' },
            ]}
          />
        </div>
      </FormSection>
      <FormSection number={3} title="组织与角色">
        <div className={formStyles.grid}>
          <ProFormSelect
            name="postIds"
            label="岗位"
            mode="multiple"
            options={formData.posts.map((post) => ({
              label: post.postName,
              value: post.postId,
              disabled: post.status !== SystemStatus.Normal,
            }))}
          />
          <ProFormSelect
            name="roleIds"
            label="角色"
            mode="multiple"
            options={formData.roles.map((role) => ({
              label: role.roleName,
              value: role.roleId,
              disabled: role.status !== SystemStatus.Normal,
            }))}
          />
          <ProFormSelect
            name="status"
            label="状态"
            options={systemStatusOptions}
            rules={[{ required: true }]}
          />
        </div>
      </FormSection>
    </>
  );
}

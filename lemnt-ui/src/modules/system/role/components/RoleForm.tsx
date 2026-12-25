import { ProFormDigit, ProFormSelect, ProFormText } from '@ant-design/pro-components';
import { Form } from 'antd';
import { systemStatusOptions } from '@/modules/system/constants';
import { FormSection } from '@/shared/components/FormSection';
import { RolePermissionTree } from './RolePermissionTree';
import type { PermissionNode } from '../types';
import styles from './roleForm.module.css';

interface RoleFormProps {
  nodes: PermissionNode[];
  disabled: boolean;
}

export function RoleForm({ nodes, disabled }: RoleFormProps) {
  return (
    <div className={styles.sections}>
      <FormSection number={1} title="角色信息">
        <div className={styles.grid}>
          <ProFormText
            name="roleName"
            label="角色名称"
            rules={[{ required: true, whitespace: true }]}
            fieldProps={{ maxLength: 30 }}
          />
          <ProFormText
            name="roleKey"
            label="权限标识"
            rules={[{ required: true, whitespace: true }]}
            fieldProps={{ maxLength: 100 }}
          />
          <ProFormDigit
            name="roleSort"
            label="排序"
            min={0}
            fieldProps={{ precision: 0 }}
            rules={[{ required: true }]}
          />
          <ProFormSelect
            name="status"
            label="状态"
            options={systemStatusOptions}
            rules={[{ required: true }]}
          />
        </div>
      </FormSection>
      <FormSection number={2} title="菜单权限" description="勾选此角色可以访问的菜单与操作">
        <Form.Item name="menuIds" className={styles.permissionField}>
          <RolePermissionTree nodes={nodes} disabled={disabled} standalone />
        </Form.Item>
      </FormSection>
    </div>
  );
}

import {
  ProFormDependency,
  ProFormDigit,
  ProFormRadio,
  ProFormText,
  ProFormTreeSelect,
} from '@ant-design/pro-components';
import formStyles from '@/shared/components/formSection.module.css';
import { FormSection } from '@/shared/components/FormSection';
import { systemStatusOptions } from '@/modules/system/constants';
import type { Menu } from '../types';

export function MenuForm({ parents }: { parents: Menu[] }) {
  return (
    <>
      <FormSection number={1} title="菜单信息">
        <div className={formStyles.grid}>
          <ProFormTreeSelect
            name="parentId"
            label="上级菜单"
            rules={[{ required: true }]}
            fieldProps={{
              treeData: [{ menuId: 0, menuName: '主目录', children: parents }],
              fieldNames: { label: 'menuName', value: 'menuId', children: 'children' },
              treeDefaultExpandAll: true,
            }}
          />
          <ProFormRadio.Group
            name="menuType"
            label="菜单类型"
            rules={[{ required: true }]}
            options={[
              { label: '目录', value: 'M' },
              { label: '菜单', value: 'C' },
              { label: '按钮', value: 'F' },
            ]}
          />
          <ProFormText
            name="menuName"
            label="菜单名称"
            rules={[{ required: true, whitespace: true }]}
          />
          <ProFormDigit
            name="orderNum"
            label="显示排序"
            min={0}
            rules={[{ required: true }]}
            fieldProps={{ precision: 0 }}
          />
        </div>
      </FormSection>
      <FormSection number={2} title="路由与权限" description="配置组件注册键、路由地址与访问权限">
        <div className={formStyles.grid}>
          <ProFormDependency name={['menuType', 'isFrame']}>
            {({ menuType, isFrame }) => (
              <>
                {menuType !== 'F' && (
                  <>
                    <ProFormText name="icon" label="图标标识" />
                    <ProFormRadio.Group
                      name="isFrame"
                      label="是否外链"
                      options={[
                        { label: '是', value: '0' },
                        { label: '否', value: '1' },
                      ]}
                    />
                    <ProFormText
                      name="path"
                      label="路由地址"
                      rules={[
                        { required: true },
                        ...(isFrame === '0'
                          ? [
                              {
                                pattern: /^https?:\/\//,
                                message: '外链必须以 http:// 或 https:// 开头',
                              },
                            ]
                          : []),
                      ]}
                    />
                    <ProFormRadio.Group
                      name="visible"
                      label="显示状态"
                      options={[
                        { label: '显示', value: '0' },
                        { label: '隐藏', value: '1' },
                      ]}
                    />
                  </>
                )}
                {menuType === 'C' && (
                  <>
                    <ProFormText
                      name="component"
                      label="组件注册键"
                      placeholder="例如 system/menu/index"
                      tooltip="必须使用已注册的前端组件键，不能填写文件路径。"
                    />
                    <ProFormText name="routeName" label="路由名称" />
                    <ProFormText name="query" label="路由参数" fieldProps={{ maxLength: 255 }} />
                    <ProFormRadio.Group
                      name="isCache"
                      label="是否缓存"
                      tooltip="控制菜单页返回时是否保留页面状态；独立表单不保活。"
                      options={[
                        { label: '缓存', value: '0' },
                        { label: '不缓存', value: '1' },
                      ]}
                    />
                  </>
                )}
                {menuType !== 'M' && (
                  <ProFormText name="perms" label="权限标识" fieldProps={{ maxLength: 100 }} />
                )}
              </>
            )}
          </ProFormDependency>
          <ProFormRadio.Group name="status" label="菜单状态" options={systemStatusOptions} />
        </div>
      </FormSection>
    </>
  );
}

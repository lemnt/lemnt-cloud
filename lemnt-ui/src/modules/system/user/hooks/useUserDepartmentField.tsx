import { ApartmentOutlined } from '@ant-design/icons';
import { Typography, theme } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { getUserDepartments } from '../api/userApi';
import { userKeys } from './userKeys';
import type { CSSProperties } from 'react';
import type { TreeSelectProps } from 'antd';
import type { DepartmentOption } from '../types';
import styles from '../pages/userDepartmentSelect.module.css';

function departmentOptions(nodes: DepartmentOption[]): TreeSelectProps<number>['treeData'] {
  return nodes.map((node) => ({
    key: node.id,
    value: node.id,
    label: node.label,
    title: (
      <span className={styles.node}>
        {Boolean(node.children?.length) && <ApartmentOutlined />}
        <span className={node.children?.length ? styles.branch : undefined}>{node.label}</span>
        {Boolean(node.children?.length) && (
          <span className={styles.count}>{node.children?.length}</span>
        )}
      </span>
    ),
    children: node.children?.length ? departmentOptions(node.children) : undefined,
  }));
}

export function useUserDepartmentField(enabled = true, isEditor = false) {
  const departments = useQuery({
    queryKey: userKeys.departments,
    queryFn: getUserDepartments,
    enabled,
    ...(isEditor ? { refetchOnWindowFocus: false, refetchOnReconnect: false } : {}),
  });
  const { token } = theme.useToken();
  const departmentFieldProps: TreeSelectProps<number> = {
    treeData: departmentOptions(departments.data ?? []),
    treeNodeLabelProp: 'label',
    treeDefaultExpandedKeys: departments.data?.map((node) => node.id),
    treeLine: { showLeafIcon: false },
    loading: departments.isLoading,
    allowClear: true,
    showSearch: { treeNodeFilterProp: 'label' },
    placeholder: '搜索或选择部门',
    popupMatchSelectWidth: 340,
    listHeight: 320,
    classNames: { popup: { root: styles.popup } },
    styles: {
      popup: {
        root: {
          '--department-border': token.colorBorderSecondary,
          '--department-secondary': token.colorTextSecondary,
          '--department-primary': token.colorPrimary,
          '--department-fill': token.colorFillAlter,
        } as CSSProperties,
      },
    },
    popupRender: (menu) => (
      <div>
        <div className={styles.heading}>
          <ApartmentOutlined />
          <Typography.Text strong>组织架构</Typography.Text>
        </div>
        {menu}
        <div className={styles.hint}>支持名称搜索，可清空选择</div>
      </div>
    ),
    notFoundContent: departments.isLoading ? '部门加载中…' : '暂无匹配部门',
  };
  return { departments, departmentFieldProps };
}

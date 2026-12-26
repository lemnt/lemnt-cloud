import { useRef } from 'react';
import { App } from 'antd';
import { ModalForm } from '@ant-design/pro-components';
import type { ModalFormProps } from '@ant-design/pro-components';
import type { ReactNode } from 'react';

type AdminModalFormProps<Values> = ModalFormProps<Values> & {
  description?: ReactNode;
};

/** 统一表单弹窗的外观，业务字段、提交与关闭逻辑由调用页控制。 */
export function AdminModalForm<Values extends object>({
  title,
  description,
  width = 640,
  modalProps,
  submitter,
  ...props
}: AdminModalFormProps<Values>) {
  const { modal } = App.useApp();
  const dirty = useRef(false);
  const saving = useRef(false);
  const submitterConfig = typeof submitter === 'object' ? submitter : {};
  return (
    <ModalForm<Values>
      {...props}
      width={width}
      onValuesChange={(changed, values) => {
        dirty.current = true;
        props.onValuesChange?.(changed, values);
      }}
      onFinish={async (values) => {
        if (saving.current) return false;
        saving.current = true;
        try {
          const result = await props.onFinish?.(values);
          if (result) dirty.current = false;
          return result;
        } finally {
          saving.current = false;
        }
      }}
      onOpenChange={(open) => {
        if (!open && saving.current) return;
        if (!open && dirty.current && props.open) {
          modal.confirm({
            title: '放弃未保存的修改？',
            okText: '放弃修改',
            okButtonProps: { danger: true },
            cancelText: '继续编辑',
            onOk: () => {
              dirty.current = false;
              props.onOpenChange?.(false);
            },
          });
          return;
        }
        dirty.current = false;
        props.onOpenChange?.(open);
      }}
      title={
        <div className="admin-dialog-title">
          <div>
            <span className="admin-dialog-heading">{title}</span>
            {description && <p className="admin-dialog-description">{description}</p>}
          </div>
        </div>
      }
      scrollToFirstError={props.scrollToFirstError ?? true}
      modalProps={{
        ...modalProps,
        className: ['admin-form-modal', modalProps?.className].filter(Boolean).join(' '),
      }}
      submitter={
        submitter === false
          ? false
          : {
              ...submitterConfig,
              searchConfig: {
                submitText: '保存',
                resetText: '取消',
                ...submitterConfig.searchConfig,
              },
            }
      }
    />
  );
}

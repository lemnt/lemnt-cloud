import { cloneElement, createContext, useContext, useState } from 'react';
import { FooterToolbar, PageContainer, ProForm } from '@ant-design/pro-components';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { App, Button } from 'antd';
import type { ProFormProps } from '@ant-design/pro-components';
import type { ReactNode, MouseEvent } from 'react';
import styles from './adminEditPage.module.css';

interface AdminEditPageProps {
  title: ReactNode;
  subTitle?: ReactNode;
  onBack: () => void;
  backText?: string;
  saving?: boolean;
  wide?: boolean;
  extra?: ReactNode;
  children: ReactNode;
}

const EditPageContext = createContext<{ onBack: () => void; saving: boolean } | null>(null);

/** 独立编辑页：统一导航、表单宽度和底部操作，业务请求与权限由页面控制。 */
export function AdminEditPage({
  title,
  subTitle,
  onBack,
  backText = '返回列表',
  saving = false,
  wide = false,
  extra,
  children,
}: AdminEditPageProps) {
  return (
    <PageContainer
      className="admin-work-page admin-edit-page"
      title={
        <span className={styles.heading}>
          <Button type="text" icon={<ArrowLeftOutlined />} disabled={saving} onClick={onBack}>
            {backText}
          </Button>
          <span aria-hidden="true" className={styles.headingDivider} />
          <span className={styles.headingTitle}>{title}</span>
        </span>
      }
      subTitle={subTitle}
      breadcrumbRender={false}
      extra={extra}
    >
      <EditPageContext.Provider value={{ onBack, saving }}>
        <div className={wide ? styles.wide : styles.content}>{children}</div>
      </EditPageContext.Provider>
    </PageContainer>
  );
}

/** FooterToolbar 留在 form DOM 内，保证默认提交按钮触发 ProForm 校验而非绕过校验。 */
export function AdminEditForm<Values extends object>({
  submitter,
  scrollToFirstError = true,
  ...props
}: Omit<ProFormProps<Values>, 'children'> & { children?: ReactNode }) {
  const page = useContext(EditPageContext);
  const { modal } = App.useApp();
  const [changed, setChanged] = useState(false);
  const reset = submitter && submitter.resetButtonProps;
  return (
    <ProForm<Values>
      {...props}
      onValuesChange={(changedValues, values) => {
        setChanged(true);
        props.onValuesChange?.(changedValues, values);
      }}
      scrollToFirstError={scrollToFirstError}
      submitter={
        submitter === false || submitter?.render === false
          ? false
          : {
              ...submitter,
              searchConfig: {
                submitText: '保存',
                resetText: '恢复初始内容',
                ...submitter?.searchConfig,
              },
              render: (config, dom) => {
                // 确认后再执行 ProForm 原生重置，保留业务回调和字段转换。
                const actions =
                  reset === false || reset?.preventDefault || !dom[0]
                    ? dom
                    : [
                        cloneElement(dom[0], {
                          disabled: !changed || page?.saving || reset?.disabled,
                          onClick: (event: MouseEvent<HTMLButtonElement>) => {
                            modal.confirm({
                              title: '恢复初始内容？',
                              content: '当前表单的修改将被清除。',
                              okText: '确认恢复',
                              cancelText: '继续编辑',
                              onOk: () => {
                                dom[0].props.onClick(event);
                                setChanged(false);
                              },
                            });
                          },
                        }),
                        ...dom.slice(1),
                      ];
                const buttons =
                  typeof submitter?.render === 'function'
                    ? submitter.render(config, actions)
                    : actions;
                return (
                  <FooterToolbar portalDom={false} className={styles.footer}>
                    {page && (
                      <Button disabled={page.saving} onClick={page.onBack} htmlType="button">
                        取消
                      </Button>
                    )}
                    {buttons}
                  </FooterToolbar>
                );
              },
            }
      }
    />
  );
}

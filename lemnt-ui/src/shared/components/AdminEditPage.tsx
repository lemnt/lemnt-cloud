import { createContext, useContext } from 'react';
import { FooterToolbar, PageContainer, ProForm } from '@ant-design/pro-components';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { useAdminPageBreadcrumb } from '@/shared/hooks/useAdminPageBreadcrumb';
import type { ProFormProps } from '@ant-design/pro-components';
import type { ReactNode } from 'react';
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
  const breadcrumb = useAdminPageBreadcrumb(title);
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
      breadcrumb={breadcrumb}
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
  return (
    <ProForm<Values>
      {...props}
      scrollToFirstError={scrollToFirstError}
      submitter={
        submitter === false || submitter?.render === false
          ? false
          : {
              ...submitter,
              searchConfig: {
                submitText: '保存',
                resetText: '重置',
                ...submitter?.searchConfig,
              },
              render: (config, dom) => {
                const buttons =
                  typeof submitter?.render === 'function' ? submitter.render(config, dom) : dom;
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

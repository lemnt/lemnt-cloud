import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { App, Button, Card, Form, Steps, Typography } from 'antd';
import type { ProFormProps } from '@ant-design/pro-components';
import { AdminStateTag } from './AdminStateTag';
import styles from './adminStepForm.module.css';
import { AdminEditForm } from './AdminEditPage';

export interface AdminStep<Values extends object> {
  title: string;
  fields: (keyof Values)[];
  /** 原始表单值，日期可能为 Dayjs；最终仍由 ProForm 格式化。 */
  validate?: (values: Values) => void | Promise<void>;
}

interface StepFormProps<Values extends object> extends Omit<
  ProFormProps<Values>,
  'children' | 'form' | 'submitter' | 'onValuesChange' | 'onFinishFailed'
> {
  children: ReactNode;
  steps: readonly AdminStep<Values>[];
  saving?: boolean;
  saveDisabled?: boolean;
  onDirty?: () => void;
}

const StepContext = createContext<{
  step: number;
  onDirty?: () => void;
  initialValues?: object;
} | null>(null);

/** 保持各步字段注册，上一页/下一页不会丢掉输入；只读详情可在分步容器之外独立使用。 */
export function AdminFormStep({ index, children }: { index: number; children: ReactNode }) {
  const context = useContext(StepContext);
  return <div hidden={context !== null && context.step !== index}>{children}</div>;
}

/** 供批量选择、批量编辑等 setFieldValue 操作标记草稿，程序化写值不触发 onValuesChange。 */
export function useAdminStepDirty() {
  return useContext(StepContext)?.onDirty;
}

/** 编辑态初始值来自已授权的活动详情，不依赖首次 useWatch 注册时机。 */
export function useAdminStepInitialValues<Values extends object>() {
  return useContext(StepContext)?.initialValues as Values | undefined;
}

export function AdminStepForm<Values extends object>({
  children,
  steps,
  saving = false,
  saveDisabled = false,
  onDirty,
  onFinish,
  disabled,
  ...props
}: StepFormProps<Values>) {
  const [form] = Form.useForm<Values>();
  const { message } = App.useApp();
  const [step, setStep] = useState(0);
  const [validating, setValidating] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const submitting = useRef(false);
  const last = steps.length - 1;

  function goTo(index: number) {
    setStep(index);
    if (index !== step)
      requestAnimationFrame(() => anchor.current?.scrollIntoView({ block: 'nearest' }));
  }

  function showError(reason: unknown, fallback: number) {
    if (reason instanceof Error) {
      goTo(fallback);
      message.error(reason.message);
      return;
    }
    const failure = reason as { errorFields?: { name: (string | number)[] }[] };
    const first = failure.errorFields?.[0]?.name;
    const index = first
      ? steps.findIndex((item) => item.fields.some((field) => field === first[0]))
      : -1;
    goTo(index >= 0 ? index : fallback);
    message.warning('请检查本步骤的必填项与填写格式');
    if (first)
      setTimeout(
        () =>
          form.scrollToField(first as Parameters<typeof form.scrollToField>[0], { focus: true }),
        50,
      );
  }

  async function validate(index: number) {
    const definition = steps[index];
    try {
      if (definition.fields.length)
        await form.validateFields(definition.fields as Parameters<typeof form.scrollToField>[0][], {
          recursive: true,
        });
      await definition.validate?.(form.getFieldsValue(true) as Values);
      return true;
    } catch (reason) {
      showError(reason, index);
      return false;
    }
  }

  async function advance() {
    if (busy.current || submitting.current || disabled || saving) return;
    busy.current = true;
    setValidating(true);
    try {
      if (step < last) {
        if (await validate(step)) goTo(step + 1);
      } else if (!saveDisabled) {
        for (let index = 0; index <= last; index++) {
          if (!(await validate(index))) return;
        }
        // 最终交给 ProForm 执行完整校验和 dateFormatter，不直接提交 raw values。
        form.submit();
      }
    } finally {
      busy.current = false;
      setValidating(false);
    }
  }

  return (
    <StepContext.Provider value={{ step, onDirty, initialValues: props.initialValues }}>
      <div ref={anchor} className="admin-step-header">
        <Steps
          current={step}
          items={steps.map(({ title }, index) => ({
            title,
            disabled: saving || validating || index > step,
          }))}
          onChange={(index) => {
            if (index <= step && !saving && !validating) goTo(index);
          }}
          size="small"
        />
      </div>
      <AdminEditForm<Values>
        {...props}
        form={form}
        disabled={disabled || saving}
        onValuesChange={onDirty}
        onFinish={async (values) => {
          if (step !== last || disabled || saving || saveDisabled || submitting.current)
            return false;
          submitting.current = true;
          try {
            for (let index = 0; index <= last; index++) {
              try {
                await steps[index].validate?.(form.getFieldsValue(true) as Values);
              } catch (reason) {
                showError(reason, index);
                return false;
              }
            }
            return await onFinish?.(values);
          } finally {
            submitting.current = false;
          }
        }}
        onFinishFailed={(error) => {
          if (step === last) showError(error, step);
        }}
        submitter={{
          render: () => [
            step > 0 && (
              <Button key="prev" disabled={saving || validating} onClick={() => goTo(step - 1)}>
                上一步
              </Button>
            ),
            <Button
              key="next-save"
              type="primary"
              loading={saving || validating}
              disabled={disabled || (step === last && saveDisabled)}
              onClick={advance}
            >
              {step === last ? '保存' : '下一步'}
            </Button>,
          ],
        }}
      >
        <div className={styles.layout}>
          <div className={styles.fields}>{children}</div>
          <aside className={styles.aside}>
            <Card size="small" title="编辑概览">
              <Typography.Text strong>
                步骤 {step + 1} / {steps.length}
              </Typography.Text>
              <div className={styles.progress}>
                {steps.map((definition, index) => (
                  <div key={definition.title} className={styles.row}>
                    <span>{definition.title}</span>
                    {index === step ? (
                      <AdminStateTag tone="processing">当前</AdminStateTag>
                    ) : index < step ? (
                      <AdminStateTag tone="success">已通过</AdminStateTag>
                    ) : (
                      <AdminStateTag>待填写</AdminStateTag>
                    )}
                  </div>
                ))}
              </div>
              <Typography.Text type="secondary" className={styles.note}>
                前进时校验当前步骤，最终保存前重新校验全部内容。
              </Typography.Text>
            </Card>
          </aside>
        </div>
      </AdminEditForm>
    </StepContext.Provider>
  );
}

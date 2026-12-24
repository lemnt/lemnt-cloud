import { Button, Dropdown, Popconfirm, Popover, Space } from 'antd';
import { Children, Fragment, isValidElement, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { LIST_ACTION } from './listActions';
import styles from './adminRowActions.module.css';

type ActionProps = { children?: ReactNode; danger?: boolean; type?: string };

/** 只展开原有布局容器，不展开 Popconfirm/Dropdown 等交互组件。 */
export function flattenListActions(value: ReactNode): ReactElement<ActionProps>[] {
  return Children.toArray(value).flatMap((node) => {
    if (!isValidElement<ActionProps>(node)) return [];
    if (node.type === Fragment || node.type === Space)
      return flattenListActions(node.props.children);
    return [node];
  });
}
function actionText(node: ReactElement<ActionProps>): string {
  return Children.toArray(node.props.children)
    .map((child) =>
      typeof child === 'string'
        ? child
        : isValidElement<ActionProps>(child)
          ? actionText(child)
          : '',
    )
    .join('');
}
function dangerous(node: ReactElement<ActionProps>): boolean {
  if (node.props.danger) return true;
  return (
    (node.type === Popconfirm || node.type === Fragment) &&
    Children.toArray(node.props.children).some(
      (child) => isValidElement<ActionProps>(child) && dangerous(child),
    )
  );
}
function existingMore(node: ReactElement<ActionProps>) {
  return node.type === Dropdown && actionText(node) === LIST_ACTION.more;
}

/** 保留业务定义的主操作顺序；危险项优先放入更多，既有更多菜单不会重复显示。 */
export function partitionListActions(value: ReactNode) {
  const actions = flattenListActions(value);
  const ordinary = actions.filter((node) => !existingMore(node));
  const more = actions.filter(existingMore);
  if (ordinary.length <= 2 && more.length <= 1) {
    return { primary: ordinary, overflow: [], existing: more[0] };
  }
  const preferred = ordinary.filter((node) => !dangerous(node));
  const primary = [...preferred, ...ordinary.filter(dangerous)].slice(0, 2);
  return {
    primary,
    overflow: actions.filter((node) => !primary.includes(node)),
    existing: undefined,
  };
}

/** 原按钮、确认弹窗、禁用态与权限由业务页生成，此处仅改变展现位置。 */
export function AdminRowActions({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { primary, overflow, existing } = partitionListActions(children);
  if (!primary.length && !overflow.length && !existing) return null;
  return (
    <div className={styles.actions}>
      {primary.map((action, index) => (
        <Fragment key={`${action.key ?? ''}-${index}`}>{action}</Fragment>
      ))}
      {existing}
      {!!overflow.length && (
        <Popover
          open={open}
          onOpenChange={setOpen}
          trigger="click"
          placement="bottomRight"
          content={
            <div
              className={styles.menu}
              role="group"
              aria-label="更多操作"
              onKeyDown={(event) => {
                if (event.key === 'Escape') setOpen(false);
              }}
            >
              {overflow.map((action, index) => (
                <div
                  key={`${action.key ?? ''}-${index}`}
                  className={styles.menuItem}
                  onClick={(event) => {
                    // 普通按钮完成点击后关闭菜单。确认弹窗必须留下，待用户明确确认；
                    // 不代理 onClick/onConfirm，避免丢失权限校验或异步请求。
                    if (
                      action.type === Button &&
                      !(event.target as HTMLElement).closest(
                        'button:disabled,[aria-disabled="true"]',
                      )
                    )
                      setOpen(false);
                  }}
                >
                  {action}
                </div>
              ))}
            </div>
          }
        >
          <Button type="link" size="small" aria-label="更多操作" aria-expanded={open}>
            {LIST_ACTION.more}
          </Button>
        </Popover>
      )}
    </div>
  );
}

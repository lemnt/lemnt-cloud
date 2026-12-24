import { ProFormList, type ProFormListProps } from '@ant-design/pro-components';
import { Button } from 'antd';
import styles from './promotionRuleList.module.css';

interface PromotionRuleListProps extends Pick<
  ProFormListProps<unknown>,
  'name' | 'label' | 'children'
> {
  rowTitle: string;
  creatorText: string;
}

/** 营销活动重复条目继续使用原数组表单，统一行标题与增删入口。 */
export function PromotionRuleList({ rowTitle, creatorText, ...props }: PromotionRuleListProps) {
  return (
    <ProFormList
      {...props}
      min={1}
      copyIconProps={false}
      alwaysShowItemLabel
      creatorButtonProps={{ creatorButtonText: creatorText }}
      actionRender={(field, action, _, count) =>
        count > 1
          ? [
              <Button
                key="remove"
                size="small"
                type="link"
                danger
                aria-label={`删除${rowTitle} ${field.name + 1}`}
                onClick={() => action.remove(field.name)}
              >
                删除
              </Button>,
            ]
          : []
      }
      itemRender={({ listDom, action }, { index }) => {
        const title = `${rowTitle} ${index + 1}`;
        return (
          <div className={styles.row} role="group" aria-label={title}>
            <header className={styles.rowHeader}>
              <span>{title}</span>
              {action && <div className={styles.rowAction}>{action}</div>}
            </header>
            {listDom}
          </div>
        );
      }}
    />
  );
}

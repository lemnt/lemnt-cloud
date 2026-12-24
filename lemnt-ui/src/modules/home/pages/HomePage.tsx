import { PageContainer } from '@ant-design/pro-components';
import { UserOutlined } from '@ant-design/icons';
import { Avatar, Card, Empty, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { pages } from '@/router/routes';
import { useSession } from '@/stores/userStore';
import defaultAvatar from '@/shared/assets/default-avatar.png';
import { homeShortcuts } from '../homeNavigation';
import { HomeOperations } from './HomeOperations';
import styles from './homePage.module.css';

export default function HomePage() {
  const user = useSession((state) => state.user?.user);
  const menus = useSession((state) => state.menus);
  const preferred = [
    'mall/spu/index',
    'trade/order/index',
    'member/user/index',
    'mall/promotion/reward-activity/index',
    'mall/promotion/diy/index',
    'trade/statistics/index',
  ];
  const shortcuts = homeShortcuts(menus, Object.keys(pages));
  const priority = preferred.flatMap((key) => homeShortcuts(menus, [key]));
  const entries = [
    ...priority,
    ...shortcuts.filter((item) => !priority.some((p) => p.path === item.path)),
  ].slice(0, 6);
  return (
    <PageContainer
      className={`admin-work-page ${styles.page}`}
      title="工作台"
      content={
        <div className={styles.welcome}>
          <Avatar
            size={72}
            src={user?.avatar || defaultAvatar}
            icon={<UserOutlined />}
            className={styles.avatar}
          />
          <div>
            <Typography.Title level={4} className={styles.greeting}>
              {user?.nickName || user?.userName}，欢迎回来！
            </Typography.Title>
            <Typography.Text type="secondary">关注经营动态，处理今日待办</Typography.Text>
          </div>
        </div>
      }
    >
      <HomeOperations />
      <Card title="常用操作" className={styles.shortcutsCard}>
        {entries.length ? (
          <div className={styles.shortcuts}>
            {entries.map((item) => (
              <Link key={item.path} to={item.path}>
                {item.title}
              </Link>
            ))}
          </div>
        ) : (
          <Empty description="暂无可访问的菜单" />
        )}
      </Card>
    </PageContainer>
  );
}

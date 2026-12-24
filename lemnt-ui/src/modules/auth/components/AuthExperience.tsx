import {
  AppstoreOutlined,
  ShoppingOutlined,
  OrderedListOutlined,
  TeamOutlined,
  GiftOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import { BrandLogo } from '@/shared/components/BrandLogo';
import styles from './authExperience.module.css';

/** 品牌面板是业务入口示意，不显示未经认证的经营数据、会员或订单。 */
export function AuthExperience() {
  return (
    <aside aria-label="lemnt-cloud 平台介绍" className={styles.panel}>
      <div className={styles.brand}>
        <span>
          <BrandLogo />
        </span>{' '}
        LEMNT CLOUD
      </div>
      <div className={styles.intro}>
        <h1>
          让经营更简单。
          <br />
          让每一步更清楚。
        </h1>
        <p>商品、交易、客户与营销一站式运营工作台。</p>
        <p>统一体验，专注业务。</p>
      </div>
      <div className={styles.diagram}>
        <div className={styles.diagramTitle}>
          <AppstoreOutlined /> 运营管理中心
          <span>
            <SafetyOutlined /> 安全访问
          </span>
        </div>
        <div className={styles.diagramGrid}>
          {[
            { title: '商品与库存', icon: <ShoppingOutlined /> },
            { title: '订单与履约', icon: <OrderedListOutlined /> },
            { title: '会员与服务', icon: <TeamOutlined /> },
            { title: '活动与优惠', icon: <GiftOutlined /> },
          ].map(({ title, icon }) => (
            <div key={title}>
              {icon}
              <strong>{title}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className={styles.caption}>统一设计 · 高效操作 · 清晰安全</div>
    </aside>
  );
}

import { lazy, type ComponentType } from 'react';

/** 后端 component 仅作为注册键使用，不执行任意路径导入。 */
export const pages: Record<string, ComponentType> = {
  'mall/spu/detail': lazy(() => import('../modules/mall/catalog/pages/SpuDetailPage')),
  'trade/brokerage/config': lazy(() =>
    import('../modules/trade/brokerage/pages/BrokerageConfigPage').then((m) => ({
      default: m.BrokerageConfigPage,
    })),
  ),
  'trade/order/detail': lazy(() => import('../modules/trade/fulfillment/pages/OrderDetailPage')),
  'trade/refund/detail': lazy(
    () => import('../modules/trade/fulfillment/pages/AfterSaleDetailPage'),
  ),
  'trade/payment/detail': lazy(() =>
    import('../modules/trade/payment/pages/PaymentDetailPage').then((m) => ({
      default: m.PaymentDetailPage,
    })),
  ),
  'trade/payment-refund/detail': lazy(() =>
    import('../modules/trade/payment/pages/PaymentDetailPage').then((m) => ({
      default: m.PaymentRefundDetailPage,
    })),
  ),
  'trade/wallet-recharge/detail': lazy(
    () => import('../modules/trade/payment/pages/WalletRechargeDetailPage'),
  ),
  'trade/wallet/detail': lazy(() => import('../modules/trade/payment/pages/WalletDetailPage')),
  'member/user/detail': lazy(() => import('../modules/member/account/pages/MemberUserDetailPage')),
  'system/cache/index': lazy(() => import('../modules/system/cache/pages/CachePage')),
  'trade/delivery/areas/index': lazy(
    () => import('../modules/trade/delivery/pages/DeliveryAreaPage'),
  ),
  'system/menu/edit': lazy(() => import('../modules/system/menu/pages/MenuEditPage')),
  'trade/pay-channel/edit': lazy(
    () => import('../modules/trade/payment/pages/PayChannelConfigEditPage'),
  ),
  'mall/promotion/point-activity/edit': lazy(
    () => import('../modules/mall/promotion/pages/PointActivityEditPage'),
  ),
  'mall/promotion/combination-activity/edit': lazy(
    () => import('../modules/mall/promotion/pages/CombinationActivityEditPage'),
  ),
  'system/user/edit': lazy(() => import('../modules/system/user/pages/UserEditPage')),
  'system/role/edit': lazy(() => import('../modules/system/role/pages/RoleEditPage')),
  'member/user/edit': lazy(() => import('../modules/member/account/pages/MemberUserEditPage')),
  'trade/pick-up-store/edit': lazy(
    () => import('../modules/trade/pickup/pages/PickUpStoreEditPage'),
  ),
  'mall/promotion/article/edit': lazy(
    () => import('../modules/mall/promotion/pages/ArticleEditPage'),
  ),
  'mall/spec/index': lazy(() => import('../modules/mall/catalog/pages/SpecPage')),
  'mall/spec-value/index': lazy(() =>
    import('../modules/mall/catalog/pages/SpecPage').then((m) => ({ default: m.SpecValuePage })),
  ),
  'trade/delivery/express/index': lazy(() =>
    import('../modules/trade/delivery/pages/DeliveryPage').then((m) => ({
      default: m.ExpressPage,
    })),
  ),
  'trade/delivery/express-template/index': lazy(() =>
    import('../modules/trade/delivery/pages/DeliveryPage').then((m) => ({
      default: m.ExpressTemplatePage,
    })),
  ),
  'trade/config/index': lazy(() => import('../modules/trade/config/pages/TradeConfigPage')),
  'trade/pick-up-store/index': lazy(() =>
    import('../modules/trade/pickup/pages/PickUpStorePage').then((m) => ({
      default: m.PickUpStorePage,
    })),
  ),
  'trade/pick-up-verify/index': lazy(() =>
    import('../modules/trade/pickup/pages/PickUpVerifyPage').then((m) => ({
      default: m.PickUpVerifyPage,
    })),
  ),
  'trade/statistics/index': lazy(
    () => import('../modules/trade/statistics/pages/TradeStatisticsPage'),
  ),
  'trade/statistics/product/index': lazy(
    () => import('../modules/trade/statistics/pages/ProductSalesPage'),
  ),
  'trade/statistics/pay/index': lazy(
    () => import('../modules/trade/statistics/pages/PayStatisticsPage'),
  ),
  'trade/brokerage/index': lazy(() =>
    import('../modules/trade/brokerage/pages/BrokeragePage').then((m) => ({
      default: m.BrokeragePage,
    })),
  ),
  'trade/brokerage/records': lazy(() =>
    import('../modules/trade/brokerage/pages/BrokeragePage').then((m) => ({
      default: m.BrokerageRecordsPage,
    })),
  ),
  'trade/brokerage/withdraws': lazy(() =>
    import('../modules/trade/brokerage/pages/BrokeragePage').then((m) => ({
      default: m.BrokerageWithdrawsPage,
    })),
  ),
  'trade/payment/index': lazy(() =>
    import('../modules/trade/payment/pages/PaymentPage').then((m) => ({ default: m.PaymentPage })),
  ),
  'trade/payment-refund/index': lazy(() =>
    import('../modules/trade/payment/pages/PaymentPage').then((m) => ({
      default: m.PaymentRefundPage,
    })),
  ),
  'trade/payment-channel/index': lazy(() =>
    import('../modules/trade/payment/pages/PaymentPage').then((m) => ({
      default: m.PaymentChannelPage,
    })),
  ),
  'trade/pay-app/index': lazy(() =>
    import('../modules/trade/payment/pages/PayConfigPage').then((m) => ({ default: m.PayAppPage })),
  ),
  'trade/pay-channel/index': lazy(() =>
    import('../modules/trade/payment/pages/PayConfigPage').then((m) => ({
      default: m.PayChannelConfigPage,
    })),
  ),
  'trade/pay-notify/index': lazy(() =>
    import('../modules/trade/payment/pages/PayNotifyTaskPage').then((m) => ({
      default: m.PayNotifyTaskPage,
    })),
  ),
  'trade/wallet/index': lazy(() =>
    import('../modules/trade/payment/pages/WalletPage').then((m) => ({ default: m.WalletPage })),
  ),
  'trade/recharge-package/index': lazy(() =>
    import('../modules/trade/payment/pages/RechargePage').then((m) => ({
      default: m.RechargePackagePage,
    })),
  ),
  'trade/wallet-recharge/index': lazy(() =>
    import('../modules/trade/payment/pages/RechargePage').then((m) => ({
      default: m.WalletRechargePage,
    })),
  ),
  'trade/wallet-transfer/index': lazy(() =>
    import('../modules/trade/payment/pages/WalletPage').then((m) => ({
      default: m.WalletTransferPage,
    })),
  ),
  'mall/promotion/reward-activity/index': lazy(() =>
    import('../modules/mall/promotion/pages/ActivityPage').then((m) => ({
      default: m.RewardActivityPage,
    })),
  ),
  'mall/promotion/discount-activity/index': lazy(() =>
    import('../modules/mall/promotion/pages/ActivityPage').then((m) => ({
      default: m.DiscountActivityPage,
    })),
  ),
  'mall/promotion/seckill-config/index': lazy(() =>
    import('../modules/mall/promotion/pages/SeckillPage').then((m) => ({
      default: m.SeckillConfigPage,
    })),
  ),
  'mall/promotion/seckill-activity/index': lazy(() =>
    import('../modules/mall/promotion/pages/SeckillPage').then((m) => ({
      default: m.SeckillActivityPage,
    })),
  ),
  'mall/promotion/reward-activity/edit': lazy(() =>
    import('../modules/mall/promotion/pages/ActivityEditPage').then((m) => ({
      default: m.RewardActivityEditPage,
    })),
  ),
  'mall/promotion/discount-activity/edit': lazy(() =>
    import('../modules/mall/promotion/pages/ActivityEditPage').then((m) => ({
      default: m.DiscountActivityEditPage,
    })),
  ),
  'mall/promotion/seckill-activity/edit': lazy(
    () => import('../modules/mall/promotion/pages/SeckillActivityEditPage'),
  ),
  'mall/promotion/combination-activity/index': lazy(() =>
    import('../modules/mall/promotion/pages/CombinationPage').then((m) => ({
      default: m.CombinationActivityPage,
    })),
  ),
  'mall/promotion/combination-record/index': lazy(() =>
    import('../modules/mall/promotion/pages/CombinationPage').then((m) => ({
      default: m.CombinationRecordPage,
    })),
  ),
  'mall/promotion/bargain-activity/edit': lazy(
    () => import('../modules/mall/promotion/pages/BargainActivityEditPage'),
  ),
  'mall/promotion/bargain-activity/index': lazy(() =>
    import('../modules/mall/promotion/pages/BargainPage').then((m) => ({
      default: m.BargainActivityPage,
    })),
  ),
  'mall/promotion/bargain-record/index': lazy(() =>
    import('../modules/mall/promotion/pages/BargainPage').then((m) => ({
      default: m.BargainRecordPage,
    })),
  ),
  'mall/promotion/point-activity/index': lazy(() =>
    import('../modules/mall/promotion/pages/PointPage').then((m) => ({
      default: m.PointActivityPage,
    })),
  ),
  'mall/promotion/article/index': lazy(() =>
    import('../modules/mall/promotion/pages/ArticlePage').then((m) => ({ default: m.ArticlePage })),
  ),
  'mall/promotion/article-category/index': lazy(() =>
    import('../modules/mall/promotion/pages/ArticlePage').then((m) => ({
      default: m.ArticleCategoryPage,
    })),
  ),
  'mall/promotion/banner/index': lazy(() =>
    import('../modules/mall/promotion/pages/BannerPage').then((m) => ({
      default: m.BannerPage,
    })),
  ),
  'mall/promotion/kefu/index': lazy(() =>
    import('../modules/mall/promotion/pages/KefuPage').then((m) => ({
      default: m.KefuPage,
    })),
  ),
  'mall/promotion/diy/index': lazy(() =>
    import('../modules/mall/promotion/pages/DiyPage').then((m) => ({
      default: m.DiyPageView,
    })),
  ),
  'mall/promotion/diy/edit': lazy(() => import('../modules/mall/promotion/pages/DiyDesignerPage')),
  'mall/comment/index': lazy(() => import('../modules/mall/catalog/pages/CommentPage')),
  'member/user/index': lazy(() => import('../modules/member/account/pages/MemberUserPage')),
  'member/level/index': lazy(() =>
    import('../modules/member/account/pages/MemberMetadataPage').then((m) => ({
      default: m.MemberLevelPage,
    })),
  ),
  'member/group/index': lazy(() =>
    import('../modules/member/account/pages/MemberMetadataPage').then((m) => ({
      default: m.MemberGroupPage,
    })),
  ),
  'member/tag/index': lazy(() =>
    import('../modules/member/account/pages/MemberMetadataPage').then((m) => ({
      default: m.MemberTagPage,
    })),
  ),
  'member/record/index': lazy(() => import('../modules/member/account/pages/MemberRecordPage')),
  'member/config/index': lazy(() => import('../modules/member/account/pages/MemberConfigPage')),
  'mall/category/index': lazy(() => import('../modules/mall/catalog/pages/CategoryPage')),
  'mall/brand/index': lazy(() => import('../modules/mall/catalog/pages/BrandPage')),
  'mall/spu/edit': lazy(() => import('../modules/mall/catalog/pages/SpuEditPage')),
  'mall/spu/index': lazy(() => import('../modules/mall/catalog/pages/SpuPage')),
  'mall/coupon/records': lazy(() => import('../modules/mall/checkout/pages/CouponRecordPage')),
  'mall/coupon/index': lazy(() => import('../modules/mall/checkout/pages/CouponTemplatePage')),
  'mall/coupon/edit': lazy(() => import('../modules/mall/checkout/pages/CouponTemplateEditPage')),
  'trade/delivery/template/edit': lazy(
    () => import('../modules/trade/delivery/pages/DeliveryTemplateEditPage'),
  ),
  'trade/order/index': lazy(
    () => import('../modules/trade/fulfillment/pages/OrderFulfillmentPage'),
  ),
  'trade/refund/index': lazy(() => import('../modules/trade/fulfillment/pages/RefundRequestPage')),
  'home/index': lazy(() => import('../modules/home/pages/HomePage')),
  'system/operlog/index': lazy(() => import('../modules/system/log/pages/OperationLogPage')),
  'system/logininfor/index': lazy(() => import('../modules/system/log/pages/LoginLogPage')),
  'system/user/profile/index': lazy(() => import('../modules/system/profile/pages/ProfilePage')),
  'system/dict/index': lazy(() => import('../modules/system/dict/pages/DictPage')),
  'system/notice/index': lazy(() => import('../modules/system/notice/pages/NoticePage')),
  'system/user/index': lazy(() => import('../modules/system/user/pages/UserPage')),
  'system/role/index': lazy(() => import('../modules/system/role/pages/RolePage')),
  'system/menu/index': lazy(() => import('../modules/system/menu/pages/MenuPage')),
  'system/dept/index': lazy(() => import('../modules/system/dept/pages/DeptPage')),
  'system/post/index': lazy(() => import('../modules/system/post/pages/PostPage')),
  'system/config/index': lazy(() => import('../modules/system/config/pages/ConfigPage')),
};

/** 表单独立页不占菜单，按固定路径解析，权限仍由页面内的 can 校验。 */
export const standalonePages: Record<string, string> = {
  '/mall/promotion/diy/edit': 'mall/promotion/diy/edit',
  '/mall/spu/edit': 'mall/spu/edit',
  '/system/menu/edit': 'system/menu/edit',
  '/trade/pay-channel/edit': 'trade/pay-channel/edit',
  '/mall/promotion/point-activity/edit': 'mall/promotion/point-activity/edit',
  '/mall/promotion/bargain-activity/edit': 'mall/promotion/bargain-activity/edit',
  '/mall/promotion/combination-activity/edit': 'mall/promotion/combination-activity/edit',
  '/system/user/edit': 'system/user/edit',
  '/system/role/edit': 'system/role/edit',
  '/member/user/edit': 'member/user/edit',
  '/trade/pick-up-store/edit': 'trade/pick-up-store/edit',
  '/mall/promotion/article/edit': 'mall/promotion/article/edit',
  '/mall/promotion/reward-activity/edit': 'mall/promotion/reward-activity/edit',
  '/mall/promotion/discount-activity/edit': 'mall/promotion/discount-activity/edit',
  '/mall/promotion/seckill-activity/edit': 'mall/promotion/seckill-activity/edit',
  '/mall/coupon/edit': 'mall/coupon/edit',
  '/trade/delivery-templates/edit': 'trade/delivery/template/edit',
  '/mall/spu/detail': 'mall/spu/detail',
  '/trade/order/detail': 'trade/order/detail',
  '/trade/refund/detail': 'trade/refund/detail',
  '/trade/payment/detail': 'trade/payment/detail',
  '/trade/payment-refund/detail': 'trade/payment-refund/detail',
  '/trade/wallet-recharge/detail': 'trade/wallet-recharge/detail',
  '/trade/wallet/detail': 'trade/wallet/detail',
  '/member/user/detail': 'member/user/detail',
};

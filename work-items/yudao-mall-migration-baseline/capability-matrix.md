# 全量源码入口能力映射（首轮盘点）

> 2026-11-06。按本地源码Controller能力族完整枚举；不是所有业务已经逐方法验收。机械清单见[evidence/capability-inventory.json](evidence/capability-inventory.json)。
> 入口存在不代表业务等价。状态分开记录：入口盘点、语义设计、实施、自动化、本地实际验收。尚未核实不得标记已迁移完成。
> **2026-11-27 状态列已按代码实况整体回刷**，11-06 那版一律标注的“未在本工作项实施”已不成立；依据与限制见文末[回刷记录](#2026-11-27-回刷记录)。

| ID | 源上下文/能力族 | 源入口数 | 目标承接候选 | 语义核对/设计状态 | 实施及真实验收 |
|---|---|---:|---|---|---|
| C001 | member/address | 2 | lemnt-member / auth适配 | 有 member_address 表与地址 Controller/Service；未逐方法核对语义等价 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C002 | member/auth | 1 | lemnt-member / auth适配 | 会员会话在 lemnt-member，网关/交易经 MemberSessionClient 取身份；lemnt-auth-client 提供契约 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C003 | member/config | 1 | lemnt-member / auth适配 | 会员积分配置按 2026-11-27 确认**存 system 的 sys_config**（key `member.point.config`，经 RemoteConfigService 整组读写），不建 member_config 表；会员账户业务表（member_user/address/level/point 等）均在 member 库，system 库只有 sys_* 表 | 实施：已落地（配置存系统参数表属期望设计）；真实验收：未执行 |
| C004 | member/group | 1 | lemnt-member / auth适配 | 有 member_group 表与分组管理 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C005 | member/level | 5 | lemnt-member / auth适配 | 有 member_level / member_level_record / member_experience_record 三表与等级链路 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C006 | member/point | 2 | lemnt-member / auth适配 | 有 member_point_record 与积分配置；积分抵扣/赠送是否进入订单计价需逐链核对 | 实施：部分落地；真实验收：未执行 |
| C007 | member/signin | 4 | lemnt-member / auth适配 | 有 member_sign_in_config / member_sign_in_record 与签到链路 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C008 | member/social | 1 | lemnt-member / auth适配 | **2026-11-27 已补齐 app 侧社交能力**：`member_social_user`（联合主键 member_id+social_type，唯一键 social_type+open_id）替换原 `member_wechat`；`AppSocialUserController` 提供 bind/unbind/get/wxa-qrcode/get-subscribe-template-list 五个端点，对齐源侧。绑定复用既有 `exchangeOpenId`，小程序码与订阅模板经 `WechatSocialGatewayImpl` 调微信接口（access_token 每次现取，会员侧无 Redis 依赖）。`wechat_mp` 因无公众号授权换取通道，bind 明确拒绝而非静默落库。源侧 system 的 `SocialUserController` 按决策不迁移 | 实施：代码已落地（编译与门禁通过）；真实验收：未执行（微信两个接口需真实小程序凭证） |
| C009 | member/tag | 1 | lemnt-member / auth适配 | 有 member_tag / member_tag_link | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C010 | member/user | 2 | lemnt-member / auth适配 | 有 member_user 表与 MemberUserClient 跨服务契约 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C011 | pay/app | 1 | lemnt-pay | 有 pay_app 表与应用配置管理 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C012 | pay/channel | 2 | lemnt-pay | 有 pay_channel 表与 PayChannelConfig/Resolver；渠道适配器为 WechatChannelAdapter 与 SandboxChannelAdapter。**支付宝经用户 2026-11-27 明确为不迁移范围**，不视为缺口。遗留问题：PaymentChannelRes:12、PaymentPageReq:18、WalletRechargeConfirmReq:14 的 @Schema 仍写“ALIPAY、WECHAT”，对前端构成误导 | 实施：微信+沙箱已落地（支付宝按决策不做）；真实验收：未执行 |
| C013 | pay/demo | 2 | lemnt-pay | 源侧 PayDemoOrderController / PayDemoWithdrawController 与 pay_demo_order / pay_demo_withdraw 表未迁移；本项目以 AppSandboxPaymentController 沙箱支付替代 | 实施：未迁移；真实验收：不适用 |
| C014 | pay/notify | 1 | lemnt-pay | 有 pay_notify_task / pay_notify_log 表与 PaymentNotifyController、PayNotifyTaskController | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C015 | pay/order | 2 | lemnt-pay | 有 pay_payment / pay_payment_order 两级单；源侧 pay_order_extension 无对应表 | 实施：部分落地；真实验收：未执行 |
| C016 | pay/refund | 1 | lemnt-pay | 有 pay_payment_refund 表与 PaymentRefundController、原路退款链路 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C017 | pay/transfer | 2 | lemnt-pay | **2026-11-28 决策：渠道“转账到零钱”不迁移**，与支付宝同类按范围排除，不计缺口。现有 `pay_wallet_transfer` 是钱包↔钱包内部划转（from_wallet_id/to_wallet_id，status 恒为 SUCCESS），与源侧 `pay_transfer`（商家转账到零钱、待用户确认、需对账）不是同一能力；`AbstractChannelAdapter` 只有 payment/paymentCallback/paymentQuery/refund/refundQuery/close，无 transfer。源侧 `PayTransferSyncJob` 因此也无对应物。分销提现走 `WalletClient.creditBrokerageWithdrawal` 余额入账，不出渠道 | 实施：钱包内划转已落地；渠道转账按决策不做 |
| C018 | pay/wallet | 8 | lemnt-pay | 有 pay_wallet / pay_wallet_recharge / pay_wallet_transaction / pay_recharge_package 四表与充值-退款链路 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C019 | product/brand | 1 | lemnt-product | 有 product_brand 表与 ProductBrandController | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C020 | product/category | 2 | lemnt-product | 有 product_category 表与分类树/前台分类接口 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C021 | product/comment | 2 | lemnt-product | 有 product_comment 表与评价增删改查；虚拟评价、图片上传、统计导出待逐项核对 | 实施：部分落地；真实验收：未执行 |
| C022 | product/favorite | 2 | lemnt-product | 有 product_favorite 表与收藏 admin/app 接口 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C023 | product/history | 2 | lemnt-product | 有 product_browse_history 表与浏览历史接口 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C024 | product/property | 2 | lemnt-product | 源侧 product_property / product_property_value 在本项目改名落地为 product_spec / product_spec_value | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C025 | product/spu | 2 | lemnt-product | 有 product_spu / product_sku 表，另增 product_stock_reservation 预占表并改为本地事务 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C026 | promotion/activity | 1 | lemnt-promotion | 源侧 AppActivityController（活动专区聚合）在本项目无同名控制器；活动分区能力由 Seckill/Combination/Bargain/Point/Discount/Reward 各自 Controller 与 promotion-hub 展示分区分担。语义等价性未逐方法核对 | 实施：能力分散承接，无对应聚合入口；真实验收：未执行 |
| C027 | promotion/article | 4 | lemnt-promotion | 有 promotion_article / promotion_article_category 表与文章及分类管理 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C028 | promotion/banner | 2 | lemnt-promotion | 有 promotion_banner 表与轮播管理 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C029 | promotion/bargain | 6 | lemnt-promotion | 有 promotion_bargain_activity / _record / _help 三表，BargainActivityController、BargainRecordController、AppBargainController；ActivityOrderPricingService:121 存在 BARGAIN 计价分支 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C030 | promotion/combination | 4 | lemnt-promotion | 有 promotion_combination_activity / _product / _record 与 admin/app Controller；ActivityOrderPricingService:109 存在 COMBINATION 计价分支 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C031 | promotion/coupon | 4 | lemnt-promotion | 有 promotion_coupon_template / promotion_coupon（含 member_id 与状态即领取记录）。**相对有效期已实现且与源侧逐行等价**：模板列 `validity_type`(DATE/TERM)+`fixed_start_term`(领取后延迟生效天数)+`fixed_end_term`(生效后有效天数)，`CouponRules.snapshot` 取 `now.plusDays(fixedStartTerm)` 为起点、再 `plusDays(fixedEndTerm)` 为终点，与源侧 `CouponConvert` 一致，且额外校验 TERM 的 start>=0/end>0、DATE 的 until>from。退款退回有 `order_promotion_refund` 表；叠加无显式开关，靠 `order_item_promotion.order_promotion_id` 行级多行承载，与源侧同构，但叠加行为是否等价未运行时核对 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C032 | promotion/discount | 1 | lemnt-promotion | 有 promotion_discount_activity 与 SKU 级折扣接入报价 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C033 | promotion/diy | 4 | lemnt-promotion | 有 promotion_diy_template / promotion_diy_page 表与模板页面管理（实现体量大于源侧） | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C034 | promotion/kefu | 3 | lemnt-promotion | 有 promotion_kefu_conversation / promotion_kefu_message 表与会话/消息接口 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C035 | promotion/point | 2 | lemnt-promotion | 有 promotion_point_activity / promotion_point_product 与 App 侧下单入口；ActivityOrderPricingService:130 存在 POINT 计价分支 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C036 | promotion/reward | 2 | lemnt-promotion | 有 promotion_reward_activity 表与满减送计价 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C037 | promotion/seckill | 4 | lemnt-promotion | 有 promotion_seckill_activity / _config / _product 三表，SeckillActivityController、SeckillConfigController、AppSeckillController；ActivityOrderPricingService:102 存在 SECKILL 计价分支 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C038 | statistics/member | 7 | lemnt-member | **2026-11-28 补齐**：既有 `/member-users/statistics` 返回注册趋势、性别分布、地区分布（覆盖源侧 register-count-list、sex-list、area-list，源侧 sex 与 area 是独立端点，本项目合并为一次查询）；新增 `/member-users/statistics/growth` 合并源侧 summary 与 user-count-comparison，复用 MemberPageFilter 的创建与登录时间区间计数，未新增聚合 SQL。**terminal-statistics-list 无法实现**：member_user 无终端字段且 member_login_* 表已按认证决议删除。 | 实施：代码已落地（静态核对与编译通过）；真实验收：未执行（无库无服务） |
| C039 | statistics/pay | 1 | lemnt-pay | **2026-11-28 补齐**：新增 `/trade/admin/payments/summary`，返回区间支付成功笔数与金额、退款成功笔数与金额，以及钱包余额、累计充值、累计支出全量快照；实时聚合在 PaymentStatisticsMapper.xml，状态取 CHECK 约束允许的 SUCCESS。既有 `/trade/admin/payments/trend` 保留。 | 实施：代码已落地（静态核对与编译通过）；真实验收：未执行（无库无服务） |
| C040 | statistics/product | 4 | **lemnt-order（归属调整）** | **2026-11-28 补齐，按决策落在交易上下文**：销售事实（件数、实付金额、退货）在 order_item 与 order_after_sale，商品服务不能跨库查交易表，故新增 `/trade/admin/statistics/products/analyse`、`/list`、`/rank-page` 而非源侧 `/statistics/product/*`。排行用计数加 LIMIT-OFFSET（MyBatis-Plus 的 Page 在 GROUP BY 下 count 不可靠），排序走 ProductSalesSort 枚举白名单，不拼接入参。**源侧 export-excel 未实现。** | 实施：代码已落地（静态核对与编译通过）；真实验收：未执行（无库无服务） |
| C041 | statistics/trade | 7 | lemnt-order | **2026-11-28 补齐**：新增 `/trade/admin/statistics/summary`、`/list`、`/order-comparison`，实时聚合 order_info 与 order_after_sale；已支付口径含 REFUNDED 表示曾支付成功，退款按 refund_time 单独统计不做净额抵扣。既有 `/trade/admin/orders/summary` 单号四项与 workload 待办保留。**源侧 export-excel 未实现**；物化表 trade_statistics 与统计 Job 按实时聚合方案不引入。 | 实施：代码已落地（静态核对与编译通过）；真实验收：未执行（无库无服务） |
| C042 | trade/aftersale | 3 | lemnt-order | 有 order_after_sale / order_after_sale_log / order_promotion_refund 表与售后链路（含按数量部分退款） | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C043 | trade/brokerage | 6 | lemnt-order | 有 order_brokerage_user / _record / _line / _withdraw 四表、BrokerageWithdrawService 与 AppBrokerageController；订单行独立佣金与佣金预估已落地 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C044 | trade/cart | 1 | lemnt-order | **2026-11-27 已从促销域迁至订单域**：domain/application/infrastructure/adapter 四层 cart 包全部移入 lemnt-order，表 `promotion_cart` 更名为 `order_cart`（DDL 从 lemnt-server/lemnt-promotion/sql/lemnt_promotion.sql 移入 lemnt-server/lemnt-order/sql/lemnt_order.sql，促销 25→24 张、订单 24→25 张）；促销侧 `CartClient`/`CartConsumeBo`/`CartSnapshotDTO`/`CartClientImpl` 已删除，order 的 `CartSnapshotGateway` 接口与两个调用方保持不变、实现改为本地 `CartGateway`（按 `memberId+cartId+cartVersion` 删除，重复消费命中零行，业务表本身即幂等；2026-11-30 去掉 inbox 消费凭证）；网关 5 条 cart 路由已从 commerce-promotion-* 块移入 commerce-order-* 块 | 实施：已迁域，编译通过；真实验收：未执行 |
| C045 | trade/config | 2 | lemnt-order | 交易配置同样按 key 存 system 的 sys_config（`trade.config`），无 trade_config 表；与会员配置同类，2026-11-27 确认**属期望设计**，不是待解耦项 | 实施：已落地；真实验收：未执行 |
| C046 | trade/delivery | 5 | lemnt-order | 有 order_delivery_express / _template / _template_charge / _template_free / _pick_up_store 与自提订单接口（源侧 PickUp 命名一致，此前检索因大小写漏判） | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |
| C047 | trade/order | 2 | lemnt-order | 有 order_info / order_item / order_item_promotion / order_promotion / order_activity / order_log / order_shipment / order_inventory_confirmation（outbox 与 inbox 幂等台账均已于 2026-11-30 移除，支付状态改由 `order_info.payment_prepared_amount`/`confirmed_payment_no` 承担）；结算→下单→支付回调→发货→收货→关单→售后主链齐备 | 实施：代码已落地（静态核对，未逐方法验收）；真实验收：未执行 |

## 可追溯的源入口

下列每个入口带源码文件、类级路径行号和能力族。方法级参数、响应及规则需与Service/Mapper联合核对，不能直接由注解生成“业务已完成”结论。

- `product/brand admin`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/admin/brand/ProductBrandController.java:L26`；类级路径 `/product/brand`。
- `product/category admin`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/admin/category/ProductCategoryController.java:L26`；类级路径 `/product/category`。
- `product/comment admin`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/admin/comment/ProductCommentController.java:L24`；类级路径 `/product/comment`。
- `product/favorite admin`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/admin/favorite/ProductFavoriteController.java:L30`；类级路径 `/product/favorite`。
- `product/history admin`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/admin/history/ProductBrowseHistoryController.java:L31`；类级路径 `/product/browse-history`。
- `product/property admin`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/admin/property/ProductPropertyController.java:L27`；类级路径 `/product/property`。
- `product/property admin`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/admin/property/ProductPropertyValueController.java:L28`；类级路径 `/product/property/value`。
- `product/spu admin`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/admin/spu/ProductSpuController.java:L37`；类级路径 `/product/spu`。
- `product/category app`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/app/category/AppCategoryController.java:L28`；类级路径 `/product/category`。
- `product/comment app`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/app/comment/AppProductCommentController.java:L26`；类级路径 `/product/comment`。
- `product/favorite app`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/app/favorite/AppFavoriteController.java:L28`；类级路径 `/product/favorite`。
- `product/history app`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/app/history/AppProductBrowseHistoryController.java:L32`；类级路径 `/product/browse-history`。
- `product/spu app`：`yudao-module-mall/yudao-module-product-server/src/main/java/cn/iocoder/yudao/module/product/controller/app/spu/AppProductSpuController.java:L40`；类级路径 `/product/spu`。
- `promotion/article admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/article/ArticleCategoryController.java:L26`；类级路径 `/promotion/article-category`。
- `promotion/article admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/article/ArticleController.java:L26`；类级路径 `/promotion/article`。
- `promotion/banner admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/banner/BannerController.java:L26`；类级路径 `/promotion/banner`。
- `promotion/bargain admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/bargain/BargainActivityController.java:L33`；类级路径 `/promotion/bargain-activity`。
- `promotion/bargain admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/bargain/BargainHelpController.java:L30`；类级路径 `/promotion/bargain-help`。
- `promotion/bargain admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/bargain/BargainRecordController.java:L34`；类级路径 `/promotion/bargain-record`。
- `promotion/combination admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/combination/CombinationActivityController.java:L38`；类级路径 `/promotion/combination-activity`。
- `promotion/combination admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/combination/CombinationRecordController.java:L34`；类级路径 `/promotion/combination-record`。
- `promotion/coupon admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/coupon/CouponController.java:L33`；类级路径 `/promotion/coupon`。
- `promotion/coupon admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/coupon/CouponTemplateController.java:L25`；类级路径 `/promotion/coupon-template`。
- `promotion/discount admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/discount/DiscountActivityController.java:L30`；类级路径 `/promotion/discount-activity`。
- `promotion/diy admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/diy/DiyPageController.java:L25`；类级路径 `/promotion/diy-page`。
- `promotion/diy admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/diy/DiyTemplateController.java:L26`；类级路径 `/promotion/diy-template`。
- `promotion/kefu admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/kefu/KeFuConversationController.java:L29`；类级路径 `/promotion/kefu-conversation`。
- `promotion/kefu admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/kefu/KeFuMessageController.java:L33`；类级路径 `/promotion/kefu-message`。
- `promotion/point admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/point/PointActivityController.java:L36`；类级路径 `/promotion/point-activity`。
- `promotion/reward admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/reward/RewardActivityController.java:L26`；类级路径 `/promotion/reward-activity`。
- `promotion/seckill admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/seckill/SeckillActivityController.java:L32`；类级路径 `/promotion/seckill-activity`。
- `promotion/seckill admin`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/admin/seckill/SeckillConfigController.java:L25`；类级路径 `/promotion/seckill-config`。
- `promotion/activity app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/activity/AppActivityController.java:L30`；类级路径 `/promotion/activity`。
- `promotion/article app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/article/AppArticleCategoryController.java:L23`；类级路径 `/promotion/article-category`。
- `promotion/article app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/article/AppArticleController.java:L29`；类级路径 `/promotion/article`。
- `promotion/banner app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/banner/AppBannerController.java:L21`；类级路径 `/promotion/banner`。
- `promotion/bargain app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/bargain/AppBargainActivityController.java:L39`；类级路径 `/promotion/bargain-activity`。
- `promotion/bargain app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/bargain/AppBargainHelpController.java:L29`；类级路径 `/promotion/bargain-help`。
- `promotion/bargain app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/bargain/AppBargainRecordController.java:L44`；类级路径 `/promotion/bargain-record`。
- `promotion/combination app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/combination/AppCombinationActivityController.java:L36`；类级路径 `/promotion/combination-activity`。
- `promotion/combination app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/combination/AppCombinationRecordController.java:L37`；类级路径 `/promotion/combination-record`。
- `promotion/coupon app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/coupon/AppCouponController.java:L31`；类级路径 `/promotion/coupon`。
- `promotion/coupon app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/coupon/AppCouponTemplateController.java:L37`；类级路径 `/promotion/coupon-template`。
- `promotion/diy app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/diy/AppDiyPageController.java:L24`；类级路径 `/promotion/diy-page`。
- `promotion/diy app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/diy/AppDiyTemplateController.java:L29`；类级路径 `/promotion/diy-template`。
- `promotion/kefu app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/kefu/AppKeFuMessageController.java:L32`；类级路径 `/promotion/kefu-message`。
- `promotion/point app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/point/AppPointActivityController.java:L39`；类级路径 `/promotion/point-activity`。
- `promotion/reward app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/reward/AppRewardActivityController.java:L24`；类级路径 `/promotion/reward-activity`。
- `promotion/seckill app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/seckill/AppSeckillActivityController.java:L50`；类级路径 `/promotion/seckill-activity`。
- `promotion/seckill app`：`yudao-module-mall/yudao-module-promotion-server/src/main/java/cn/iocoder/yudao/module/promotion/controller/app/seckill/AppSeckillConfigController.java:L24`；类级路径 `/promotion/seckill-config`。
- `trade/aftersale admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/aftersale/AfterSaleController.java:L41`；类级路径 `/trade/after-sale`。
- `trade/brokerage admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/brokerage/BrokerageRecordController.java:L33`；类级路径 `/trade/brokerage-record`。
- `trade/brokerage admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/brokerage/BrokerageUserController.java:L37`；类级路径 `/trade/brokerage-user`。
- `trade/brokerage admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/brokerage/BrokerageWithdrawController.java:L34`；类级路径 `/trade/brokerage-withdraw`。
- `trade/config admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/config/TradeConfigController.java:L23`；类级路径 `/trade/config`。
- `trade/delivery admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/delivery/DeliveryExpressController.java:L30`；类级路径 `/trade/delivery/express`。
- `trade/delivery admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/delivery/DeliveryExpressTemplateController.java:L25`；类级路径 `/trade/delivery/express-template`。
- `trade/delivery admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/delivery/DeliveryPickUpStoreController.java:L31`；类级路径 `/trade/delivery/pick-up-store`。
- `trade/order admin`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/admin/order/TradeOrderController.java:L37`；类级路径 `/trade/order`。
- `trade/aftersale app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/aftersale/AppAfterSaleController.java:L27`；类级路径 `/trade/after-sale`。
- `trade/aftersale app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/aftersale/AppAfterSaleLogController.java:L30`；类级路径 `/trade/after-sale-log`。
- `trade/brokerage app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/brokerage/AppBrokerageRecordController.java:L31`；类级路径 `/trade/brokerage-record`。
- `trade/brokerage app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/brokerage/AppBrokerageUserController.java:L42`；类级路径 `/trade/brokerage-user`。
- `trade/brokerage app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/brokerage/AppBrokerageWithdrawController.java:L35`；类级路径 `/trade/brokerage-withdraw`。
- `trade/cart app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/cart/AppCartController.java:L23`；类级路径 `/trade/cart`。
- `trade/config app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/config/AppTradeConfigController.java:L26`；类级路径 `/trade/config`。
- `trade/delivery app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/delivery/AppDeliverExpressController.java:L25`；类级路径 `/trade/delivery/express`。
- `trade/delivery app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/delivery/AppDeliverPickUpStoreController.java:L27`；类级路径 `/trade/delivery/pick-up-store`。
- `trade/order app`：`yudao-module-mall/yudao-module-trade-server/src/main/java/cn/iocoder/yudao/module/trade/controller/app/order/AppTradeOrderController.java:L41`；类级路径 `/trade/order`。
- `statistics/member admin`：`yudao-module-mall/yudao-module-statistics-server/src/main/java/cn/iocoder/yudao/module/statistics/controller/admin/member/MemberStatisticsController.java:L30`；类级路径 `/statistics/member`。
- `statistics/pay admin`：`yudao-module-mall/yudao-module-statistics-server/src/main/java/cn/iocoder/yudao/module/statistics/controller/admin/pay/PayStatisticsController.java:L21`；类级路径 `/statistics/pay`。
- `statistics/product admin`：`yudao-module-mall/yudao-module-statistics-server/src/main/java/cn/iocoder/yudao/module/statistics/controller/admin/product/ProductStatisticsController.java:L38`；类级路径 `/statistics/product`。
- `statistics/trade admin`：`yudao-module-mall/yudao-module-statistics-server/src/main/java/cn/iocoder/yudao/module/statistics/controller/admin/trade/TradeStatisticsController.java:L38`；类级路径 `/statistics/trade`。
- `member/address admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/address/AddressController.java:L25`；类级路径 `/member/address`。
- `member/config admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/config/MemberConfigController.java:L22`；类级路径 `/member/config`。
- `member/group admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/group/MemberGroupController.java:L25`；类级路径 `/member/group`。
- `member/level admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/level/MemberExperienceRecordController.java:L27`；类级路径 `/member/experience-record`。
- `member/level admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/level/MemberLevelController.java:L23`；类级路径 `/member/level`。
- `member/level admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/level/MemberLevelRecordController.java:L27`；类级路径 `/member/level-record`。
- `member/point admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/point/MemberPointRecordController.java:L30`；类级路径 `/member/point/record`。
- `member/signin admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/signin/MemberSignInConfigController.java:L26`；类级路径 `/member/sign-in/config`。
- `member/signin admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/signin/MemberSignInRecordController.java:L30`；类级路径 `/member/sign-in/record`。
- `member/tag admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/tag/MemberTagController.java:L28`；类级路径 `/member/tag`。
- `member/user admin`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/admin/user/MemberUserController.java:L39`；类级路径 `/member/user`。
- `member/address app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/address/AppAddressController.java:L25`；类级路径 `/member/address`。
- `member/auth app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/auth/AppAuthController.java:L31`；类级路径 `/member/auth`。
- `member/level app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/level/AppMemberExperienceRecordController.java:L25`；类级路径 `/member/experience-record`。
- `member/level app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/level/AppMemberLevelController.java:L23`；类级路径 `/member/level`。
- `member/point app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/point/AppMemberPointRecordController.java:L27`；类级路径 `/member/point/record`。
- `member/signin app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/signin/AppMemberSignInConfigController.java:L24`；类级路径 `/member/sign-in/config`。
- `member/signin app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/signin/AppMemberSignInRecordController.java:L26`；类级路径 `/member/sign-in/record`。
- `member/social app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/social/AppSocialUserController.java:L27`；类级路径 `/member/social-user`。
- `member/user app`：`yudao-module-member/yudao-module-member-server/src/main/java/cn/iocoder/yudao/module/member/controller/app/user/AppMemberUserController.java:L25`；类级路径 `/member/user`。
- `pay/app admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/app/PayAppController.java:L31`；类级路径 `/pay/app`。
- `pay/channel admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/channel/PayChannelController.java:L27`；类级路径 `/pay/channel`。
- `pay/demo admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/demo/PayDemoOrderController.java:L29`；类级路径 `/pay/demo-order`。
- `pay/demo admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/demo/PayDemoWithdrawController.java:L27`；类级路径 `/pay/demo-withdraw`。
- `pay/notify admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/notify/PayNotifyController.java:L45`；类级路径 `/pay/notify`。
- `pay/order admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/order/PayOrderController.java:L48`；类级路径 `/pay/order`。
- `pay/refund admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/refund/PayRefundController.java:L37`；类级路径 `/pay/refund`。
- `pay/transfer admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/transfer/PayTransferController.java:L36`；类级路径 `/pay/transfer`。
- `pay/wallet admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/wallet/PayWalletController.java:L30`；类级路径 `/pay/wallet`。
- `pay/wallet admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/wallet/PayWalletRechargeController.java:L23`；类级路径 `/pay/wallet-recharge`。
- `pay/wallet admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/wallet/PayWalletRechargePackageController.java:L27`；类级路径 `/pay/wallet-recharge-package`。
- `pay/wallet admin`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/admin/wallet/PayWalletTransactionController.java:L26`；类级路径 `/pay/wallet-transaction`。
- `pay/channel app`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/app/channel/AppPayChannelController.java:L24`；类级路径 `/pay/channel`。
- `pay/order app`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/app/order/AppPayOrderController.java:L39`；类级路径 `/pay/order`。
- `pay/transfer app`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/app/transfer/AppPayTransferController.java:L21`；类级路径 `/pay/transfer`。
- `pay/wallet app`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/app/wallet/AppPayWalletController.java:L24`；类级路径 `/pay/wallet`。
- `pay/wallet app`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/app/wallet/AppPayWalletRechargeController.java:L39`；类级路径 `/pay/wallet-recharge`。
- `pay/wallet app`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/app/wallet/AppPayWalletRechargePackageController.java:L25`；类级路径 `/pay/wallet-recharge-package`。
- `pay/wallet app`：`yudao-module-pay/yudao-module-pay-server/src/main/java/cn/iocoder/yudao/module/pay/controller/app/wallet/AppPayWalletTransactionController.java:L34`；类级路径 `/pay/wallet-transaction`。

## 进度口径

- 控制器入口盘点：已执行本次机械扫描，所有记录带SHA-256。
- 全业务语义覆盖：尚未完成；代表链证据来自已确认源码分析。
- 测试/本地运行：本次设计阶段未执行。
- 判断“全量迁移完成”时，此表每个能力族及其方法必须落到可核验结果；不能以原313端点契约代替本清单。

## 2026-11-27 回刷记录

- 依据：对照本机 `/Users/wangxx/demo/yudao-cloud` 源码与该分支 `lemnt-server` 实际代码（Controller 类、`sql/*.sql`
  建表、`ActivityOrderPricingService` 计价分支）。抽样核验 11 张表名全部命中。
- 版本口径：本机芋道为 pom `2026.09-jdk8-SNAPSHOT` 且是含 hrm/fms/oa/mes/wms 的定制分支，**非**
  `docs/mall-trade-member-yudao-comparison.md` 锚定的 commit `8db9153`，也无 `.git` 可追溯。本表结论是能力对齐级，
  不是逐 commit diff。
- 变化：47 行状态列全部重写。11-06 版统一标注的“未在本工作项实施/未本地验收”与代码不符，尤其 C029 秒杀、
  C030 拼团、C037 砍价、C035 积分商城——`ActivityOrderPricingService` 第 102/109/121/130 行存在真实计价分支，
  此前 `docs/promotion/design.md` “计价不支持”的记载已过时。
- 范围决策（用户 2026-11-27 明确）：
  - **支付宝不迁移**，微信 + 沙箱为承接范围；C012 不按缺口计。
  - **会员社交已按源侧补齐（2026-11-27 执行完毕）**：`member_social_user` 替换 `member_wechat`，`AppSocialUserController` 提供 bind/unbind/get/wxa-qrcode/get-subscribe-template-list；源侧 `yudao-module-system` 的 `SocialUserController` 按决策不迁移。
- 仍存在的实际缺口（2026-11-28 更新）：统计域**已补齐**（见 C038–C041），剩余为 C038 的终端统计（无数据来源）、
  C040/C041 的 Excel 导出端点（源侧各 1 个，属另一类能力未纳入）、支付 demo C013（沙箱替代）、
  `pay_order_extension` 表、会员公众号 `wechat_mp` 绑定无授权换取通道，以及 `PaymentChannel` 枚举与
  三处 `@Schema` 仍宣称支持 ALIPAY 的误导描述（见 C012）。
  **渠道转账与支付宝均按决策不迁移**，见 C017、C012。
- **跨域副作用改为同步远程调用（2026-11-30 执行完毕）**：新增 `OrderEffectGateway.paid/closed/afterSaleCompleted`，
  在订单本地事务内依次调用营销、商品、会员；删除 `order_message_outbox`、`OutboxRelayScheduler`、
  五个服务的 `application/event` 处理器与 13 个 MQ 消费者、共享事件契约、`commerce-mq.yaml` 与 MQ 依赖。
  此前这些副作用因 MQ 默认关闭而从不发生。`lemnt-system` 的 `OperLogConsumer` 属框架操作日志管道，保留。
  接受的代价：事务内远程调用在本地回滚时不会撤销远端；重复保护由被调方业务键承担，不会双计。
- **五个服务的 `*_message_inbox` 已删除（2026-11-30 执行完毕）**：37 个文件（表 + Gateway/GatewayImpl/DO/Mapper/XML × 5）
  连同 4 个 `InboundEventFacts`、3 个 `OutboxMessage`、`OrderEventFactsGateway(+Impl)`、5 个 `client/event` 事件类一并移除。
  幂等事实改由业务表推导：支付准备 = `order_info.payment_prepared_amount`；支付确认 = `order_info.confirmed_payment_no`
  （缺失时不再回退查凭证，直接判为待对账）；销量 = 预占行 `sales_recorded`；购物车消费 = 按版本删除本身；
  支付单业务关闭 = `pay_payment.status='CLOSED'`（`TradePaymentGateway.lockPaymentOrder` 取代原 `pay.order.fence.v1` 锚点）。
  无法推导的两处补领域流水表：`promotion_resource_action`（秒杀/积分库存的动作与快照围栏）与
  `member_benefit_action`（零资产订单的支付发放、售后冲减）。限时折扣原按 SKU 的互斥凭证随表移除，
  与源侧一致只保留查询校验——并发编辑同一 SKU 的两个活动可能同时通过，属已接受风险。
  表数变化：product 11→10、order 24→23、pay 13→12、promotion 24→24（−inbox +resource_action）、member 14→13（−inbox +benefit_action）。
- **验收限制（务必连同本表阅读）**：本次回刷只做了静态代码核对。“实施：代码已落地”不等于行为等价或可用。
  `真实验收` 列全为未执行：本轮已删除 248 个 JUnit 测试类（见 `lemnt-server/AGENTS.md` 测试约定），当时仓库
  **零自动化验证**。**2026-12-02 已按测试约定补做一轮接口链路测试**（本地起网关与九个服务、临时脚本直调对外接口
  并断言落库与跨服务副作用），结论登记在 [interface-defects-20261202.md](interface-defects-20261202.md)：
  订单主链（下单→支付→库存确认→发货→收货）、优惠券全链、鉴权与越权、幂等与并发、system/member/open 域
  均已实测可用，同时登记 15 项缺陷（含 1 项高危：网关 `XssFilter` 在 JSON 请求体为空时静默丢弃请求，导致该类登出请求不生效）
  **本表逐行的 `真实验收` 列尚未按该轮结果更新**，仍不得据此判定单行为 `local_runtime_passed`。
### 2026-11-27 追加的范围与架构决策

- **口径澄清（2026-11-27，纠正本文件先前记法）：会员体系可以调用 system，配置类数据就应存 system 的 sys_config；
  约束是「会员账户相关的表不能建在 system 库」。** 实测 system 库只有 16 张 `sys_*` 表，无任何 member 业务表，
  会员账户表全部在 member 库，因此**该项已满足，无需改造**。曾按误解新建 `member_config` 表与对应 DO/Mapper，
  已完整回滚。地区名称经 `RemoteAreaService` 读取 `system_area` 同理保留。见 C003、C045。
- **购物车已从促销域迁回订单域（2026-11-27 执行完毕）**：cart 的 domain/application/infrastructure/adapter 四层代码移入
  lemnt-order，表 `promotion_cart` 更名 `order_cart` 并移入 `lemnt-order/sql/lemnt_order.sql`（促销 25→24 张、订单 24→25 张；outbox 表移除后订单 24 张、inbox 移除后 23 张）；
  促销侧 `CartClient`/`CartConsumeBo`/`CartSnapshotDTO`/`CartClientImpl` 已删除；order 的 `CartSnapshotGateway` 接口与两个调用方
  保持不变，实现改为本地 `CartGateway`（按版本删除天然幂等，2026-11-30 去掉 inbox 消费凭证）；
  网关 5 条 cart 路由从 commerce-promotion-* 块移入 commerce-order-* 块。URL 未变，前端与小程序无需改动。
  `docs/mall-trade-boundary.md` 仍按已删除的「商城/交易」两服务描述边界（写明购物车属商城），属历史记录；2026-11-30 只更正了其中的 MQ 与测试描述，未改写服务边界。见 C044。
- 交易配置 `TradeConfig` 与会员配置同类，按 key 存 system 的 `sys_config`（`trade.config`），2026-11-27 确认**属期望设计**。见 C045。
- 除 member 与 order 外，`lemnt-product`、`lemnt-promotion`、`lemnt-pay` 对 lemnt-system **无接口引用**。
- 本表口径未变：判断“全量迁移完成”仍需每个能力族及其方法落到可核验结果，不能以 313 端点契约代替。

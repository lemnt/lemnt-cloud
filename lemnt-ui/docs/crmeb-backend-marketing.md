# 营销后端：CRMEB 对照与代码决策

范围：券、满减/赠送、折扣、秒杀、积分兑换、拼团、砍价及订单营销资源。不含页面排版、真实支付、生产数据或会员积分账本的实现。对照对象是 [CRMEB Java 3.1 单一修订](https://github.com/crmeb/crmeb_java/tree/31bb30dd240dc1168c7eeef065edf36b9700022e/backend)，不是从 CRMEB v8 演示版页面推断的 DDL。Lemnt 以 `cf4b25fc` 为基线。

## 数据设计逐域对照

CRMEB 表号为该修订 `backend/sql/Crmeb_v3.1.sql` 行号；Lemnt 正式建库在 `lemnt-server/lemnt-promotion/sql/lemnt_promotion.sql`。下列 `promotion_*` 均在营销库。跨服务商品、会员、订单 ID 不加跨库外键，单库的明细/主表关系使用外键或业务唯一键，领取与结算仍重新验证，不以 App 传参作事实。

| 业务 | CRMEB 数据/服务事实 | Lemnt 落点、取舍 |
|---|---|---|
| 优惠券模板与领取 | `eb_store_coupon`(6067) 的 `money/min_price/total/last_total/use_type/primary_key` 定义面额、门槛、库存与适用范围；`eb_store_coupon_user`(6098) 将名称、金额、有效期、适用范围、使用状态与 `uid/order_id` 落成实例。见 `StoreCouponUserServiceImpl.receive/receiveCoupon/getListByPreOrderNo`。 | 保留 `promotion_coupon_template → promotion_coupon`：`kind/threshold/fixed_amount/discount_percent/discount_limit/product_scope/valid_from/valid_until` 在实例冻结；模板名额与实例状态是不同事实，不从当前模板重算历史成交。模板 `code` 唯一，券实例 `order_no` 唯一；会员状态、到期状态索引分别服务查询与过期任务。保留比参考更丰富的金额和比例券，不复制两套余量或每商品一份券定义。 |
| 配券、赠券与批次 | `eb_store_product_coupon`(7044) 是商品与券关联，不是某张已发券；参考中的 `eb_store_coupon_user` 是已领取实例。 | `promotion_reward_activity.rules_json` 描述门槛、赠券等阶梯；订单冻结赠券模板及张数，`RewardGiftService → CouponIssuanceService` 按 (`source_order_no,template_id,member_id,gift_sequence`) 防重复。管理员批量发放单列 `promotion_coupon_admin_issue`，以 (`operator_id,request_no`) 保护原目标及各人结果。不能用 UI 活动名称代替来源，也不能把原始发放请求表合并到已发实例。 |
| 满额权益与 SKU 折扣 | 在该版 CREATE TABLE 清单中未找到与 Lemnt 的「多阶满减/包邮/赠积分/赠券策略」或「独立 SKU 限时折扣」一一相同的表；`eb_store_coupon` 的抵扣不是所有营销权益的替代。 | 保留 `promotion_reward_activity` 的商品/分类范围和 `rules_json`（同一规则版本整体读取/写入），保留 `promotion_discount_activity → promotion_discount_product` 的活动 SKU 唯一约束与外键。`RewardActivityController/DiscountActivityController → ActivityManagementService` 写配置，`ActivityOrderPricingService/ActivityPricingService` 结合商品行报价；订单保留成交结果。不为追求表数一致引入通用 EAV，不从当前商品售价、活动 JSON 重建历史账单。未来若需要按单个阶梯检索、追溯多版本，先明确审计需求再拆规则版本。 |
| 秒杀活动、时段、配额 | `eb_store_seckill_manger`(7259) 为时段；`eb_store_seckill`(7209) 含 `product_id/time_id/num/stock/quota/quota_show`；`eb_store_product_attr_value`(6616) 复用规格并通过 `type/quota/version` 区分上下文。`StoreSeckillServiceImpl.operationStock` 和后台改活动分别有独立处理。 | `promotion_seckill_config/activity/product` 分离时段、活动与 SKU 可售份数，`(activity_id,sku_id)` 唯一；`config_ids` 引用时段而非复制商品规格。`promotion_seckill_quota(order_no PK,activity_id,member_id,quantity,released)` + `quota_ready` 保证取消原单才返资格，历史未对账不假设零占用。保留 `SeckillStockService.reserve/release`、活动锁与库存乐观快照，不让营销改商品仓库存，也不把活动展示额度当余量。功能上保留多时段，未硬改成单个 time_id。 |
| 积分兑换 | `eb_user_integral_record`(12799) 记录 `uid/link_id/integral/balance/status/frozen_time` 等会员权益流水；它不是积分商品 SKU 库存。 | `promotion_point_activity → promotion_point_product` 按 `activity_id,sku_id` 唯一，分别保存每份件数、所需积分、现金价与活动库存。`PointActivityManagementService` 的快照只管理活动配额；会员积分扣减/返还仍由会员账本处理，订单保留积分+现金快照。**不合并活动库存与钱包流水**，也不复制 CRMEB 单体内部 UID JOIN。 |
| 拼团、订单与席位 | `eb_store_combination`(6019) 含 `product_id/people/effective_time/once_num/virtual_ration`；`eb_store_pink`(6268) 的 `uid/k_id/cid/order_id/order_id_key/people/status/is_virtual/is_refund` 关联团员、团长和订单。`StorePinkServiceImpl.detectionStatus` 按到期人数判断成功或申请退款；其成员分支使用团长订单 ID，不能直接照抄。 | `promotion_combination_activity/product/record` 中 `record.order_id` 唯一，`head_id=0` 表示团长；按 `user_id,activity_id` 与 `head_id,status,expire_time` 查询。待付冻结(3)≠已付进行(0)≠成团(1)≠失败/已退(2)。原活动、SKU、成交价、成团人数和到期冻结到席位；存在待付/进行团时后台不能改成团方式等规则。`CombinationRecordService` 串行冻结、确认、退团、递补团长、到期；不把用户支付成功当已成团。本批增加履约凭据，并消除生成假人席位的写操作（下节）。 |
| 砍价与助力 | `eb_store_bargain`(5901) 的原价、底价、库存、助力人数/随机区间/每人次数；`eb_store_bargain_user`(5949) 为发起人与冻结价格；`eb_store_bargain_user_help`(5970) 为某会员对某记录实际减免额。`StoreBargainServiceImpl.start` 检查活动、配额、历史参与，落本人记录。 | `promotion_bargain_activity → record → help` 保留 SKU、原价、冻结底价、实时价格、`order_id` 和每次助力；`uk_bargain_help_record_user(record_id,user_id)` 与 `idx_bargain_help_user_activity(user_id,activity_id)` 约束不同。一行活动仅绑定一 SKU，**不再拆通用 SKU 子表**。原代码「同商品一个启用活动」只扫描内存，后台改标题可写回已消耗库存，助力跨记录可突破每人次数；本次改为数据库唯一键、行锁和条件更新（下节）。 |
| 交易资源与重复回调 | `eb_store_order/order_info/order_status`(6131/6216/6251) 与券、团单是同体系统的关联；营销活动表的 status 不代表原订单付款、发货或退款结果。 | 保留 `promotion_resource_action` 唯一 `(order_no,action,biz_key)`，`snapshot_hash` 比对同单原始资源：LOCK → PAID/ROLLBACK；售后按单独 `afterSaleNo` 回补指定 SKU 与数量。`PromotionResourceService.lock/confirm/rollback/refund` 与订单、会员、支付由各自服务落账；`ROLLBACK` 不得释放后来的砍价订单绑定。拒绝复制 CRMEB 订单为营销的另一张权威表，也不让营销直接写支付/钱包表。 |

## 本次已实现，不是界面建议

1. **砍价库存与总盘**：后台 `PUT /mall/promotion/bargain-activities/{id}` 请求可带 `expectedStock`。后台沿用已有 `mall:promotion:update`，从详情读取并原样提交快照。仅改配置时不复写实际库存；明确调量要求快照与数据库一致；总盘以 `原总盘 − 原可用 + 新可用` 计算，检查整型溢出。旧客户端未传快照仅在请求量等于实时值时接受，不能用旧画面把卖完的货加回来。售罄可以正常改配置。扣减带启用状态与服务器业务时刻条件；回补不能超过现有占用、也不能无声写零行。
2. **活动约束与参与身份**：`active_spu_id` 是只对启用活动产生值的生成列；唯一索引 `uk_bargain_active_spu` 拦并发创建，同商品可以保留多条关闭历史。开砍与助力使用同一个活动行锁，`READ_COMMITTED` 下重新判断会员的累计次数；单次助力的金额写入和记录 CAS 同一营销库事务，当 SQL 失败整次回滚。关闭/过期后不等定时任务也不能助力；结束态不能被旧价格写回进行态，未成功记录不能挂单。已有参与记录时禁止换 SPU/SKU 或改未冻结的助力次数/随机区间；已经冻结的底价不随新配置漂移。历史存在时禁止删活动，而不是让数据库外键报错。活动锁粒度以正确性优先，高热活动后续按实际冲突/锁等待再评估会员配额行。
3. **砍价读取最小化**：公开活动动态永不回传订单号；我的记录按登录会员筛选，分享详情中的 `owned` 和可选 `orderId` 由服务端按发起人校验。好友仍可看金额、助力；不能看原订单编号，也不再展示「立即购买」。接口路径、管理员权限与原数据列保留。
4. **真实团、政策成团和失败团分开**：自然满团时使用真实支付团员数；商家明确开启「到期自动成团」且无待决席位时，只更新真实团员状态，保留真实人数与 `virtual_group` 政策标志，不再插入 `user_id=0`。例如目标 3 人、真实 1 人到期政策成功，显示 **1/3 人 · 到期自动成团**，不是 3 个真人。旧占位行不物理删除：用户列表/详情排除它们，历史政策成功按当前页团长批量从真实、成功、有关联订单的会员去重还原可证实人数；没有证据不补造。失败团保留失败；有未决支付席位的团继续等待支付/关单判定。
5. **履约只读合同**：`PromotionLockClient.combinationFulfillable(memberId,activityId,orderId,recordId)` 由 `CombinationRecordMapper.xml` 单条 SQL 验证四个原编号、正数真实会员/订单、该行和同活动团长均已成功。待付、进行、失败、伪席位、错归属或历史缺凭据不允许履约。读取原订单事实，不把当前活动下架当履约失败，不把政策成功当「有假订单」。此值**只证明成团**，不证明未退款；订单侧仍须执行原支付、取消、售后、重复发货规则。订单侧具体接入和验证由交易专项记录。无新对外 HTTP 接口、无新系统权限。本合同不是发起自动退款的授权。原订单资格查询复用唯一 order_id 并核对会员、活动，去掉先加载会员所有参团历史再内存过滤；App 砍价列表改为有总数的数据库分页，不再加载所有启用活动后切片。

## 不宜机械补齐 / 待决

- **失败团的已付订单退款（跨域高优先）**：CRMEB 到期检测有退款申请队列；Lemnt 仅靠营销失败状态不能证明退款已申请或已到帐。应从每个真实失败成员的原 orderId 发出稳定幂等的「团失败」事实，由订单验证原款/发货/已售后及可退数量，启动现有售后，支付按原渠道确认，然后按原售后单回补；还要能重试、对账、人工处置历史团。不能传团长订单替代团员、更不能在本服务直接打款。本营销提交提供履约阻断所需事实，不宣称已有自动退款。线上消息、真实款项未验证。
- **赠券承诺与补偿**：目前冻结活动赠券张数但不提前占模板名额，`RewardGiftService.issuePaid` 捕获业务拒绝并发出告警；原订单付款成功并不保证模板下架/名额耗尽后补券成功。是下单保份额，还是支付成功尽力赠送，必须明示业务口径；若承诺必得，需要发行预留/释放或可重试的欠发凭据与人工处理，不能编造成功券或无限阻塞支付。管理批量发券幂等与此缺口不同。
- **历史版本与生产容量**：本轮未添通用活动版本表、未把所有规则 JSON 重构成几十张明细表。只有稳定出现的检索/追责需求才值得额外写模型；保留订单、券实例、团席位与砍价底价已冻结的事实，未知历史不回填。真实线上数据库版本、隔离级别、数据规模、锁等待、跨服务 MQ/Dubbo、支付、微信真机均未以此测试证明。

## 升级与验收

1. 营销库 MySQL 8/InnoDB：先核对开启活动重号 `SELECT spu_id,COUNT(*) FROM promotion_bargain_activity WHERE status=0 GROUP BY spu_id HAVING COUNT(*)>1`、同名列/索引、备份及 DDL 窗口。重复时**停止**，让运营确认真实状态。本批 `lemnt-server/sql/upgrade/migrate_bargain_active_spu.sql` 为一次性增量；空库使用 `lemnt_promotion.sql`，不要重复执行。DDL 无历史业务行更新/删除，不在生产执行。
2. 升级营销提供方再部署消费新版 RPC 的订单服务、后台和小程序。混部期尚无该方法的旧提供方不得使发货放行，应识别为暂不可核验再重试。前端无明确 owned 时关闭购买入口。回退 App/服务无需删历史事实，勿为暂时回退而删除唯一保护。
3. **PASS，隔离合成数据**：Java 17 营销 Maven reactor 14 模块；MySQL 8.0.46 共 27 组断言（新库和旧库升级），真实 Controller/Executor/Service、Spring 事务 + MyBatis 和本进程 RPC provider，覆盖并发改库存/发起/助力、唯一约束冲突与干净迁移、旧表单、归属、售罄与失败状态、自然/政策/异常团及历史占位不改库投影。商品只读查询使用固定测试商品，不代表真实 product RPC。后台营销 Vitest 122/122、TypeScript 构建通过，小程序 Node 测试 226/226，均为本地；未通过真实网关、支付渠道或线上 MySQL 升级验收。

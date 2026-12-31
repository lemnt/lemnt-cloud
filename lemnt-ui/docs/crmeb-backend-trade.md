# 交易后端对标：订单、履约、售后与资金

**范围与证据。** 参照 [CRMEB Java 3.1 源码，固定版本](https://github.com/crmeb/crmeb_java/tree/31bb30dd240dc1168c7eeef065edf36b9700022e/backend)，不是把 v8 演示界面当作数据库证据。Lemnt 基线 `cf4b25fc`，包括已完成的订单联系人检索、退款检索和收款主单核对。对比的是可观察的服务行为、模型和不变量，不是表名个数或视觉相似度。系统管理、权限分配、支付渠道配置与真实数据均未变动。

## 对照结论

| 业务 | CRMEB：表 / 实现入口 | Lemnt：表、接口和判断 |
|---|---|---|
| 订单、商品与原优惠 | `Crmeb_v3.1.sql:6131,6216,6251` 的 `eb_store_order`（订单号和会员复合唯一；应付/已付/运费/抵扣/团购等）、`eb_store_order_info` 商品快照、`eb_store_order_status`；后台 `StoreOrderController.getList/info/updatePrice` | `order_info.order_no` 为业务身份；`order_item.order_id` 连原 SKU、成交价、数量和规格快照。`order_promotion(order_id,promotion_key)`、`order_item_promotion(order_promotion_id,order_item_id)` 唯一；退款分摊唯一到售后和原分摊行。`pricing_snapshot_status/version` 区分完整/历史；`payment_prepared_amount` 冻结发起支付前的应付。**保留**原始分摊，不用今日活动/商品重算旧单；订单总额不是净到账额。 |
| 实付渠道与时间 | `eb_store_order.pay_type/pay_time/paid`；`StoreOrderServiceImpl.updatePaid` 在未支付条件下置已付并写时间；`OrderPayServiceImpl.payment/paySuccess` 属支付业务 | 原来订单只有 `confirmed_payment_no`，同单可有多渠道尝试。`pay_payment_order.paid_payment_no` 是胜出的尝试，`pay_payment.paid_time` 来自 `TradePaymentMapper.markSuccess` 的数据库时间。**已补**确定来源的订单快照和双端详情，见下。 |
| 配送、门店核销 | `eb_express`、`eb_shipping_templates(_region/_free)`、`eb_system_store(_staff)` 与订单的 `delivery_*/shipping_type/store_id/verify_code`；`StoreOrderServiceImpl.send/updateTrackingNumber` | `order_delivery_express[_template/_template_charge/_template_free]`、`order_delivery_pick_up_store` 分开配置；订单冻结收件/运费，快递号与发货时间和状态同写。快递原请求重复返回原回执且不可改写；自提门店店员校验与售后互斥继续有效。**新增成团门槛**；不把包裹追踪、电子面单、同城运力伪装成已接入。 |
| 拼团履约/失败退款 | `eb_store_pink` 与 `StorePinkServiceImpl` 的过期处理区分成功、虚拟成团、失败；失败进入退款申请任务，不等于银行已退款。参考版部分代码对成员重复用了团长订单标识，不能照搬。 | `order_activity` 的 order_no 唯一，`(member_id,request_no)` 唯一。旧的 `OrderPaidCompletionService.finish` 只证明参与结果已绑定，不证明团已成功。**已修**订单→营销只读核验，禁止未成团发货/核销；**未完成**失败团按本人原单触发可恢复的自动售后，见后文。 |
| 部分退、退货及折扣权益 | `eb_store_order.refund_status/refund_price/refund_reason_*`、状态表；`StoreOrderController.refund` → `StoreOrderRefundServiceImpl.refund` | 保留独立 `order_after_sale`（申请/审核/寄回/签收/资金状态，不等于原订单状态），`(order_no,request_no)` 防重复，生成列的唯一键保证同单同时仅一个在途售后。`AfterSaleService.create` 以原行、数量、分摊及累计已退核算，不采信客户端退款额；`AfterSalePromotionService.freeze`、`order_promotion_refund`、`order_activity_refund` 保留原权益和恢复回执。历史已退数量未知时拦截，不凑零。退货可追溯承运商/单号及收货时间。 |
| 支付、退款、通知 | `eb_wechat_pay_info`、`eb_ali_pay_info/callback` 及原订单字段；支付成功/退款操作分别在 `OrderPayServiceImpl`、`StoreOrderRefundServiceImpl` | `pay_payment_order` 选胜出资金；`pay_payment` 的 `(order_no,channel,attempt_no)`、`notify_id` 唯一，保留尝试及原渠道流水。`PaymentNotificationService.execute` 校验原单并持锁确认，业务通知任务 `(type,biz_no)` 唯一、有租约和尝试日志；`PaySuccessEventHandler` 再核资金事实，不把 HTTP 200 等同到账。`pay_payment_refund` 用 refund_no 标识原尝试，after_sale_no 只允许一笔当前尝试；`PaymentRefundService.prepare/complete` 校验原支付、金额及状态，`PayRefundSuccessEventHandler.confirm` 回查成功的真实退款，保留失败历史。**不要**把售后金额和支付退款金额合并成重复可写的累计值。 |
| 钱包、充值、转账 | `eb_user_bill(uid,category,type,link_id,pm,...)` 和 `eb_user_recharge`；`UserRechargeServiceImpl.refund` | `pay_wallet(member_id UNIQUE)` 与 `pay_wallet_transaction(wallet_id,biz_type,biz_no UNIQUE)` 保存余额及事实流水（带变更后余额），冻结/解冻有余额约束；`pay_wallet_recharge` 保留支付价/赠送价/总额关系，`pay_wallet_transfer` 双向流水与两钱包加锁排序，`pay_recharge_package` 是规则而非流水。**保留**这些差别，不把充值算成商品收入。当前充值/转账的 request_no 全局唯一，不等同会员内唯一；若要接受不同会员的短业务键，需同时重设流水幂等身份、处理混部和旧回执，不能只删一个唯一索引。 |
| 分佣、提现与总账 | `eb_user_brokerage_record` 使用 uid、link_type、link_id，`eb_user_extract` 保存提现；`UserBrokerageRecordServiceImpl.getAdminList`、`UserExtractServiceImpl.updateExtract` | `order_brokerage_user/record/withdraw` 归推广订单，佣金原记录唯一键 `(user_id,biz_type,biz_id)`，提现回执 `(user_id,request_no)`；`BrokerageSettlementService.unfreeze`、`BrokerageWithdrawService.create/audit` 与分阶段打款处理不等于钱包充值。提现到钱包复用幂等交易；线下凭证不当作真实银行确认。**保留**冻结/回退流水与审计。全局总账、发票、银行对账、第三方清算时间需合同/科目/对账协议，不从现有分页表捏造。 |

**字段与索引取舍。** 订单有按会员/状态+创建时间、收件人+创建时间的索引；支付和退款已有按状态/时间、退款原业务号、原支付编号等索引。此次两个订单快照只在精确订单详情和既有回执路径使用，**未**为低选择性渠道盲加索引、搜索或报表；将来做资金按日统计仍应使用支付库记账日期，不用订单快照替代资金账。

## 已实现的接口与状态

1. **支付确认快照**：`pay_payment` 的真实 member_id 和 paid_time 经现有只读 `PaymentQueryClient.findByOrderNo/find` 附加返回（旧构造仍可用）。订单侧仍要求唯一成功尝试、订单号、应付金额、渠道流水、主单选中该尝试；若资金已记录会员但不符，拒绝推进。通过后 **一次条件 UPDATE** 设置 PAID、原支付号、胜出渠道、资金库成功记账时间。金额或状态冲突、对账中、其他成功尝试不补写。相同回调及补偿复用原幂等边界；不在订单库查支付表，不新增回调中的远程调用。旧付款时间未知则为 NULL，不使用当前时间、订单时间或最后一次尝试。零元确认沿用无资金路径。
2. **详情与隔离**：`GET /trade/admin/orders/{orderNo}`（`trade:fulfillment:query`）与 `GET /trade/app/orders/{orderNo}`（仅本人）补 `confirmedPaymentChannel`、`paymentBookedAt`；不返回外部原始回调或渠道流水。未改系统权限，不增加管理端接口到小程序。统一了保存、新查询、加锁、按核销码及超时扫描中五份重复的订单表头映射，避免不同读路径遗漏快照。
3. **成团再履约**：`ShipmentController.ship` 与 `PickUpOrderController.verify` 在真正变更物流或核销前走 `CombinationFulfillmentGuard`。订单库先查本单 `order_activity`；非拼团不调用营销，拼团须本地付款参与已绑定、原会员一致，再以 memberId/activityId/orderId/recordId 将原始事实交给营销只读 RPC `PromotionLockClient.combinationFulfillable`。营销用真人原参与行与同活动团长成功状态的单条存在查询，不看当前活动开关。进行中、失败、冻结、未知、虚拟占位和 RPC 异常均不写入。已发货的同参数回执在该检查之前返回，不因营销离线而重复发货。成团状态不替代订单已付、原配送方式、店员与售后校验。详情和待办列表仍是订单状态视图，并非批量远端查询成团结果。

## PR #21 时的剩余 P0：失败团的自动售后（历史设计）

> 后续已实现，实际接口、状态和部署约束以 [失败团售后升级说明](../../lemnt-server/sql/upgrade/README-failed-group-refund.md) 为准，不将下面旧提案当作实际契约。

营销 `CombinationRecordService.expire` 对真实未成团的成员落失败结论；本轮新增保护只避免误发货，不会给买家退钱。现有 `AfterSaleService.create` 要求明确 orderItemId/quantity、完整原价分摊、非冲突的处理中售后。**不能直接让营销调原渠道退款**：同单可以有已退行、在途售后、非现金优惠和多 SKU，不可把团长单号、商品现价或“订单总额”当作每一位成员的可退现金。

可落地的下一阶段：营销与失败终态同事务持久化每个真实参团订单的退款意向（唯一：原活动/本人原订单及意向类型），未付/虚拟席位不入队；投递重试只传稳定标识。订单核验失败团、原会员、已付未履约和原快照，对剩余原商品行逐行幂等创建售后；已有在途售后等待或复用，缺历史依据转对账。资金必须走既有订单/售后退款协调器，重复与乱序通知不得重复退现金/积分/券/库存；有已履约的异常旧单单列人工处置。先测过期/成团竞争、部分已退、两名会员、零现金、多行、跨服务重启与回调丢失，再考虑启用。**未添加“自动退款成功”状态或按钮。**

**建议的任务协议（尚不存在，不能当成现有接口调用）：**

- 营销一张 *拟建* 表 `promotion_failed_group_refund_task`：每个真实原订单一行，唯一 `(activity_id, record_id, order_id)`，含 head_id、member_id、order_no/原业务定位、状态、租约/版本、下次尝试时间、错误分类。不存联系方式、支付凭证和自算金额。只写营销事实，绝不在过期事务中跨服务打款。
- 订单*拟新增内部* `submitFailedGroupRefund(intentId, activityId, recordId, orderId, memberId)`：验证调用身份、四元组及**确切失败**（不能将 fulfillable=false 当失败，进行中/未知也返回 false）；以 order_id 取真实 order_no，拒绝不匹配。拟建意向消费/进度表以 `intentId` 去重，按 `(intentId, orderItemId)` 固定售后 requestNo。已有关联的售后优先查询，不重开；售后单号写回进度。不能后台直接 impersonate 会员，也不要为此新增公开免鉴权入口。
- **复用点**：现有业务入口分别为 `POST /trade/admin/orders/{orderNo}/after-sales`、`POST /trade/admin/after-sales/{no}/agree`、`POST /trade/admin/after-sales/{no}/refund`。内部工作者要走同一 `AfterSaleService.create/agree`、`AfterSaleRefundCoordinator.prepare` 和 `PaymentRefundCreateCmdExe.execute`，不是用管理令牌回调网页。失败团仅退款且未履约才可按明确商户策略自动审核；若没有该授权/策略，创建申请到 REQUESTED 后交人工，不宣称退款已完成。
- **重试/终态**：意向 `PENDING → LEASED → WAIT_AFTER_SALE / WAIT_CASH → DONE`；等待态按下次时间推进，租约超时可抢回；认证异常、不明历史、已发货、对账差异入 `NEEDS_REVIEW`。超时先按稳定 requestNo/售后号查询，不自动另建资金退款号；同单有在途售后串行；行均完成、应退现金和权益均有可核事实才可结束。资金结论来自 pay 的回执，库存/券/积分由原事件补偿。会员端先显示真实售后申请，到账成功后再发送一次结果，以售后号+事件类型去重；没有订阅/发送凭证时只做站内查询，不声称已通知。
- **历史切换**：默认只消费上线切点后的失败终态；上线前对失败团按原成员/原单/原资金+售后状态做只读清单，人工核对后分批补发同一幂等键。缺成员单映射、历史已发货、已退金额不明的记录隔离，不全量自动追溯。关闭开关只停止新投递，已执行资金和待对账记录保留。

## 迁移与运行边界

- 仅修改订单库。已有 `confirmed_payment_no` 的库先查 `information_schema.columns` 和 `table_constraints`；快照两列和同名约束均不存在才执行一次 `lemnt-server/sql/upgrade/migrate_order_payment_snapshot.sql`（MySQL 8.0.16+）。新库直接使用 `lemnt-server/lemnt-order/sql/lemnt_order.sql`。两列可空，无历史 UPDATE/DROP；孤立渠道或孤立记账时间受 CHECK 拦截。SQL 不代替生产备份与变更审查。
- 顺序：订单库 DDL → 全部 pay 提供方与 promotion 提供方 → order 消费方。老订单服务仍可写没有两项快照的数据；回滚应用先撤 order，再回退提供方，保留可空列。不要为混部时的拼团调用失败配置“默认允许”。涉及支付记账日期的部署应保持 pay/order 对业务时区的约定。

## 本次验收

- **PASS**：Java 17，正式营销接口 `8ecfc4be` 与 order/pay 合计 25 个依赖模块离线编译及打包。订单域提交依赖该营销提供方提交，需一起集成。
- **PASS**：仅本机临时 MySQL **8.0.46**，合成数据；order / pay / promotion 各自 schema。订单数据库从基线原表执行新增迁移、新建库执行初始化 SQL：两列类型/可空性和 CHECK 一致；已有 confirmed_payment_no 不变、历史新字段 NULL；两种无来源快照都被数据库拒绝。
- **PASS，41 项入口/边界断言**：实际订单/小程序 Controller、订单与支付/营销 RPC Java 实现、MyBatis/数据库，直接在 JVM 中串起边界；订单状态、资金、参与关系与日志使用真实表，使用 Spring 事务。两个并发同笔确认仅一次状态/事件派发调用/日志，最后一次失败渠道不覆盖胜出渠道；异会员/金额不符/主单不选/多笔成功/已关闭拦截，事件异常事务回滚；原回调与恢复共用时间语义；零元及历史未知；本人和非本人详情隔离。快递和自提分别覆盖普通单、真实团长与团员、进行中、失败、团长未成功、缺绑定、虚拟占位、RPC 异常、在途售后和成功转态；另测店员资格、已发货重放、只读核验不会造记录。
- **NOT RUN**：真实 HTTP 网关鉴权、跨进程 Dubbo/Nacos 与 MQ 投递/重启、支付机构回调/提现/退款、物流/微信设备、生产库数据/锁等待/DDL 时长。测试事件收集、承运商/店员/在途售后等外围输入采用固定替身，不是全环境联调。本轮没有重跑所有历史钱包/佣金/退款流程，也没有执行失败团自动退款、生产账务更改或部署。

# 商城一致性修复：存量升级顺序与验收

本次修复涵盖商品、会员权益、营销活动、订单及支付。**不要把整个 upgrade 目录按文件名顺序批量执行，也不要在存量库执行初始化 SQL。** 先核对当前代码版本、数据库结构、实际生效的迁移记录和在途业务；这里仅说明本次修复新增的迁移及此前单商城变更的交接条件。

## 1. 发布前检查

- 停止旧版商品、会员、订单、营销和支付相关写入、调度及消息消费，备份涉及的数据库；先在备份克隆中演练。MySQL DDL 不是一整份脚本可回滚的事务，执行失败立即停止、核对阶段。禁止使用 `mysql --force` 跳过错误。
- 如果数据库早于当前基线，先确认是否已应用既有库存、订单履约和退款迁移。旧履约拆分、下单扣库存、退货回补的依赖顺序为 `migrate_order_fulfillment_split.sql` → `migrate_checkout_stock_deduction.sql` → `migrate_refund_restock.sql`（仅对尚未完成的对应旧结构，不能重跑或盲用）。
- 先收敛旧版在途活动订单、未完成支付权益及补偿；不能安全核对则暂停升级。旧回执可能早于会员实际事务提交，不能假定已执行，更不能批量删除或直接改余额。详见[会员专项核查](../../lemnt-member/docs/member-operation-receipt-upgrade.md)与[营销升级条件](../../lemnt-promotion/README.md)。

## 2. 本次新增脚本

执行前选择正确数据库并核对 `SHOW CREATE TABLE` 和已有索引/列；每个迁移仅执行一次。

| 数据库 | 脚本 | 条件和结果 |
| --- | --- | --- |
| `lemnt_product` | [migrate_product_edit_version.sql](migrate_product_edit_version.sql)；[migrate_product_create_receipt.sql](migrate_product_create_receipt.sql) | 商品编辑版本和创建幂等回执。商品服务、新后台同步发布；旧编辑请求缺少版本/移除 SKU 清单时应拒绝。 |
| `lemnt_member` | [migrate_member_level_receipt_and_avatar.sql](migrate_member_level_receipt_and_avatar.sql) | 等级无变更回执、头像列扩展；保留旧权益流水。头像列若已有自定义更大容量，先核对，不缩小。 |
| `lemnt_promotion` | [migrate_promotion_activity_reservations.sql](migrate_promotion_activity_reservations.sql) | 组合待付款席位、订单唯一约束和秒杀额度账本。重复订单号先核查，**既有秒杀活动未审核回填和准入时拒绝新单**，不靠现有库存猜历史。 |
| `lemnt_pay` | **二选一**：[migrate_single_store_payment.sql](migrate_single_store_payment.sql)（仍是旧多应用结构、且已完成更早支付迁移）或 [migrate_pay_refund_notify_snapshot.sql](migrate_pay_refund_notify_snapshot.sql)（已经完成单商城结构升级） | 不合并或猜测重复渠道、未知历史商户；保留历史支付和退款通知目标。 |
| `lemnt_pay` | [migrate_recharge_refund_retry.sql](migrate_recharge_refund_retry.sql) | 在上述支付结构升级完成后执行；保留历史退款行及渠道流水，仅允许一个当前尝试。 |

新空库直接使用各服务最新初始化 SQL，不叠加上述存量迁移。若现有库已部分应用过脚本，或不同于脚本预期的结构，须先制定针对实际版本的迁移，不盲目补列。

## 3. 发布与恢复

- 完成审核和全部必要 DDL 后，统一升级商品、会员、订单、营销、支付及相关网关、后台、小程序，保持订单 RPC 的原交易价格快照及新营销席位协议一致；禁止旧写入者与新版混跑。历史秒杀按真实原始订单/营销回执逐活动回填额度并标记 ready，不自动标记所有旧活动。
- 支付渠道停用仅禁止接新单；存量回调、查单、关闭和退款继续使用保留的配置。正式切流前核对旧微信商户配置、原签名回调请求以及新的支付/退款回调路径。对已发起交易的商户身份或密钥不可直接覆盖/删除，正式在线密钥轮换需另行设计。确认原通知地址与内部业务通知目的不同，保留历史目标。
- 配置旧回调的明确映射及新路径（详见[支付说明](../../lemnt-pay/README.md)）；确认网关白名单、签名验证和真实测试渠道后再恢复收款。恢复订单补偿、支付补查、营销过期任务和消息消费，再恢复活动入口。按 `lemnt-server/README.md` 配置对账账号，包含 `lemnt_product.product_stock_reservation` 只读权限。

## 4. 发布验收（必须使用隔离真实服务/测试支付环境）

- 会员支付/退款：故障注入时回执跟随资产事务回滚，恢复后重放只执行一次；核查旧异常回执及等级无操作重放；真机会员资料及等级/头像表单。
- 商品：两个编辑会话并发更新、明确移除 SKU、独立库存增减；空编码创建已提交但响应丢失的同草稿重试；停用品牌/分类后的浏览与禁购，收藏/足迹价格。
- 营销：最后一件拼团正常激活、关单/迟到支付竞态、已付团长退款；秒杀累计限购、额度回滚和恢复；仅改活动描述不回补已售库存；砍价关单后原资格可重用。
- 交易：旧单停用渠道后真实签名通知及查单；支付失败与退款失败的未知结果不得另开新号，微信明确 CLOSED 后才安全重试；重复退款通知不重复扣减；合法零现金后端订单可以售后且不发零元渠道退款，小程序现有零元下单限制不变。
- 对账：核对支付/退款主键、金额、历史通知地址及库存流水，区分退出码 0（本次无查询差异）、1（查询失败）和 2（检测到差异）。检查真实微信测试渠道、Nacos、Redis、Dubbo、MQ/定时任务和真机；数据库合成夹具与单元/构建测试不等同于生产验收。

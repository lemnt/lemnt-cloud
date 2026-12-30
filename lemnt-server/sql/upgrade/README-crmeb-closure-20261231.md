# CRMEB 剩余业务闭环升级（2026-12-31）

本轮基于已合并 PR #21 的 master `4e9a5e11658e143980bf2f2162a918c896f9bc8e`。如果现有库仍处在 PR #20 或更早基线，先按 [PR #21 累计升级手册](README-crmeb-backend-20261231.md) 核对并执行实际缺少的七个脚本；新库仅用各服务最终初始化 SQL，不重复跑迁移。以下均为 MySQL 8.0.16+。先备份、评估锁耗时、隔离旧写入、清点在途支付、售后、客服、上传和活动任务。生产环境未执行。

| 库 | 本轮实际新增脚本 | 预检和目的 |
| --- | --- | --- |
| order | `migrate_order_failed_group_refund.sql` | `order_failed_group_refund_line` 不存在；原行和售后编号唯一关联，不复制现金状态。 |
| promotion | `migrate_promotion_failed_group_refund.sql` | `promotion_failed_group_refund_task` 不存在；真实失败团记录、原单和租约。 |
| promotion | `migrate_reward_gift_receipt.sql` | 新表 `promotion_gift_receipt` 不存在；原持券唯一索引 `uk_mall_coupon_gift` 必须为 `source_order_no,template_id,member_id,gift_sequence`，且 `promotion_resource_action` 已升级。 |
| promotion | `migrate_kefu_message_request_id.sql` | `promotion_kefu_message.request_id` 及 `uk_kefu_message_receipt` 均不存在；旧消息保留 NULL。 |
| system | `migrate_shared_commerce_images.sql` | `sys_commerce_image` 不存在；明确登记的公共商城图片目录，不导入任意历史 URL 或删除文件。 |

若查到已有同名项，先核对 `SHOW CREATE TABLE`、迁移记录和实际约束，不能盲目重复。脚本预检是诊断不是自动修复；不使用 `--force`。空表不回填历史失败团、赠券或旧消息发送动作。保留旧媒体文件及历史引用。

## 停写期间的部署顺序

1. 停旧促销过期、支付/售后补偿与发券任务和所有旧写入；等待在途事务稳定，保证不能由旧版本继续写新队列相关数据。先完成五脚本 DDL。
2. 一次性构建 dependencies、common、所有服务。先部署 member（窄投影）、pay、system（共享图片 API）、product；订单与营销存在双向 RPC：新订单快照提供方须具备 `giftCounts`，营销也必须具备失败证明和权益契约。在**流量暂停**时部署所有订单实例，再部署所有营销实例，确认各提供者完整注册且契约兼容后才恢复写入；不能带流量混跑旧、新提供方。若从更早基线升级，同样在冻结期补齐 PR #21 的全部 pay/promotion provider，不放行未核实的拼团履约。
3. 部署网关及后台、微信小程序。系统既有菜单、角色、操作权限保留；新增业务只用既有真实授权；在预发验证权限、客户端、网关和 Dubbo 路由，素材使用已配置的可信 HTTPS 公开对象地址且不得设置自动过期。
4. 保持 `lemnt.trade.failed-group.auto-refund: false`；恢复过期团和原回调/补偿任务，注册 **`promotionFailedGroupRefund`** 及 **`promotionReconcileRewardGifts`**（建议每分钟一次），核对待处理和人工核实状态。默认失败团自动生成真实待审售后，不自动打款；仅经商家明确批准且完成真实资金预发/对账验收才可由授权运维开启自动审核原路退。不要在未核验的环境直接打开开关。新业务赠券按冻结张数建义务而非预占额度，缺配额待核实；不整单重放或历史扫库补发。
5. 停用新版任务、回滚应用时保留新增表、发送号/资金/权益事实与对象。停止自动任务不等于撤销已受理的退款；保持原支付、售后及权益回执联调，隔离异常，不能直接标为完成。

详见 [失败团售后](README-failed-group-refund.md)、[赠券补偿](../../../lemnt-ui/docs/crmeb-closure-gift.md)、[共享素材](../../../lemnt-ui/docs/crmeb-closure-shared-images.md)、[客服](../../../lemnt-ui/docs/crmeb-closure-kefu.md)。

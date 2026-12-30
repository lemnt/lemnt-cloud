# 失败团售后：切换与人工核对

只面向已持久化、真实会员本人的逾期失败参团行。不会因团未满、退团、旧记录 status=2、待付、自动成团、当前商品价格等直接发钱。CRMEB Java 的过期团触发退款申请可作为业务参照，但不能用团长的订单号退款给全团。

## 先部署数据和服务，最后启用调度

1. 暂停 XXL-JOB 的 `promotionExpireCombinations`，等待旧任务退出，确认没有双写、旧客户端直接改参与/退款状态的流程；记录切换点。备份订单/营销库，确认是 MySQL 8.0.16+。分别用 `SHOW TABLES LIKE 'promotion_failed_group_refund_task'`、`SHOW TABLES LIKE 'order_failed_group_refund_line'` 检查目标库。已有表先核对 `SHOW CREATE TABLE`，不要覆盖。
2. **现有库**：在营销库执行 `migrate_promotion_failed_group_refund.sql`，订单库执行 `migrate_order_failed_group_refund.sql`。**新空库**直接初始化，不再运行升级脚本。无历史 DML；不为旧失败团构造意向。没有失败状态和原单独立证据的旧单仅人工核对。
3. 部署所有营销和订单实例，包括两端内部 Dubbo 接口。只允许私有服务网络与授权对端调用，生产启用传输保护；禁止日志、追踪、SQL bind 日志记录租约和资金数据。`FailedGroupOrderClient.advance` 只接受参团记录 ID、随机短租约，不接受金额、收款人、支付号或会员身份。订单反查营销凭据和原失败事实；没有公开写 API。
4. 保持订单服务配置 `lemnt.trade.failed-group.auto-refund: false`（默认）。恢复 `promotionExpireCombinations` 记录真实意向；为营销执行器配置新的 XXL-JOB handler **`promotionFailedGroupRefund`**（建议每分钟一次）；确认原有支付结果通知、`orderRecovery` 与 `orderEffectRecovery` 正常。没有配置新任务时，仅排队，不会声称已退款。
5. 先验证单店合成/预发闭环并对账。默认会创建真实 **REQUESTED** 原单售后；商家使用已有权限 `trade:after-sale:agree` / `trade:after-sale:refund` 审核、原路退款。**只有商家明确批准单店“失败团自动审核并原路退款”后**，由有配置发布权限的运维在订单服务配置 `lemnt.trade.failed-group.auto-refund: true` 并按服务约定重启/滚动生效；该开关不是前端请求参数。开启会推进已排队且经重新校验的申请。真实资金仍由原支付服务执行，不更换渠道。未获该批准时不可开启。
6. 停止新投递：停 `promotionFailedGroupRefund`；停止系统自动审核并非撤回已受理资金，需保留原退款/权益通知和对账。回滚应用不删表/任务/旧回执；旧版过期处理不会产出意向，回滚区间需另做人工核对。

## 资金与权益状态不能混为一谈

* `PENDING` / `LEASED`：每个团独立提交；营销与失败终态在同事务写入本人意向；单批最多 32 条，按数据库时间领取 90 秒租约。RPC 不在营销事务内。任务中无现金金额、订单联系人或支付凭证。
* `WAIT_APPROVAL`：默认仅创建售后。每个人根据自己的原单和原支付，每行固定 `FG:<参团记录>:<订单行>`；申请和本地关联同事务。当用户预占相同编号或原单有其他独立处理中/成功售后时转人工，不能把已有用户申请偷偷升格为自动授权。
* `WAIT_FUNDS`：不是到账。显式自动模式只向同一售后投递一次，超时后查原售后/原支付回执，不为未知结果生成新编号。自动审批后、进入现有资金协调器前发生崩溃且提交结果不明时转人工。原订单恢复任务仍按同一售后/资金记录执行原来的重试协议。
* `WAIT_EFFECTS`：本行资金条件已满足，但库存、优惠券、积分等回执仍不齐。任务提交后按原售后号和冻结明细重建原事件，检查订单已提交，再幂等重放权益；不会再发起资金退款。多行同一时间只推进一行。零现金单走原协调器完成退款事件，不虚构资金流水。
* `DONE`：只能在原订单全退、每个原行全量退款、正现金有对应资金成功回执、每一笔售后有库存/营销/会员权益回执时写入。后台拼团记录分页和小程序本人记录显示真实进度；其他成员查询不能看到别人的单号/退款进度。
* `REVIEW`：身份、原单或金额缺失/矛盾、已履约、历史部分退、已有其他售后、拒绝/取消、资金结论异常、12 次技术投递未确认。不要改订单状态、凭据或资金记录来“修好”任务。

## 只读排查

```sql
-- 营销库：不选 lease_token，不导出敏感字段
SELECT record_id, head_id, activity_id, order_id, state, last_result, failure_count, updated_at
FROM promotion_failed_group_refund_task
WHERE state='REVIEW' ORDER BY updated_at, record_id LIMIT 100;
-- 订单库：用上一条查得且已授权的参团记录号定位原售后
SELECT record_id, order_id, order_item_id, after_sale_no, dispatch_at
FROM order_failed_group_refund_line WHERE record_id = ? ORDER BY order_item_id;
```

只在对应库、授权范围内用上述结果对照真实参团、原支付、在途和已完成售后。没有来源的历史单不补造回执。对技术故障，由有数据库变更权限的运营/运维确认无额外退款、恢复对端/网络/回执后，仅按**精确 record_id、当前 REVIEW 及已核对的 last_result** 将同一任务恢复为 PENDING，清空连续失败次数、设置 next_attempt_at=数据库当前时间；勿批量重置、勿改业务键或 dispatch_at。存在拒绝、部分退款、错配或已发货时直接走既有人工售后，不自动重算或越权补退。任务的 DONE 绝不能手工填写。

## 隔离回归

见 `lemnt-server/qa/failed-group-refund/run.sh`。使用 Java 17 构建订单和营销 start 后从仓库根执行 `bash lemnt-server/qa/failed-group-refund/run.sh`，仅使用本机已存在的 mysql:8.0 镜像、临时容器、随机 loopback 端口、固定合成数据；不读取真实凭证，不访问真实资金渠道。执行需 Docker 与 Java 17。未验证 Nacos/Dubbo 跨进程网络、XXL-JOB 实际注册、真实支付/微信通知及生产迁移。

# 会员权益回执与等级幂等升级

## 上线顺序

1. 暂停旧版会员服务实例写入与相关订单权益重试任务；备份会员库及相关订单/售后事实。不能混用旧版（回执单独提交）和新版写入者。
2. 在会员库核对 `SHOW CREATE TABLE member_user`、`SHOW CREATE TABLE member_benefit_action` 以及现有唯一键、字符集、列默认值；如果存量结构和仓库一致，执行一次 [会员库迁移](../../sql/upgrade/migrate_member_level_receipt_and_avatar.sql)。若头像列已扩容或存在自定义定义，先核对并保留原定义，不缩小容量。禁止用初始化 SQL 覆盖存量库。
3. 在独立测试环境验证：订单支付/售后会员权益处理事务失败，则成功回执、积分、经验、等级流水均无新增；相同请求修复前置条件后重试成功且只记录一次；相同业务键不同摘要拒绝；成功回执的并发探针在提交前不应读取到。执行等级无变更请求 A、等级变更 B 后重放 A，等级、经验与流水均保持 B 的结果。同号不同等级或理由拒绝，旧 `ADMIN_LEVEL` 经验流水仍承担旧命令幂等。头像 255、256、500 字符有效 URL 均可保存超过 500 拒绝。
4. 升级全部会员服务实例，再恢复业务流量。小程序使用现有接口的 `id`，不需要服务端新增虚构会员号。前后端 RPC/HTTP 地址和业务字段保持原样。

## 已存在回执的核查（只读为先）

旧版曾在会员资产事务之前提交 `member_benefit_action`，因此升级**不会自动证明旧回执已经执行、更不会自动删除、补写或重放历史权益**。上线时应确定故障可能影响的旧版部署窗口，并以真实订单冻结事实、售后冻结方案及对应的原始请求内容逐笔比对。只读账号导出所需字段，避免查询密码、登录凭据和无关个人信息。

例如按已确定的故障窗口、业务号查询：

```sql
SELECT id, order_no, biz_key, action, snapshot_hash, create_time
FROM member_benefit_action
WHERE create_time >= :old_release_start AND create_time < :old_release_end
ORDER BY id;

SELECT id, user_id, biz_id, biz_code, point, total_point, reason, create_time
FROM member_point_record
WHERE user_id = :member_id
  AND (biz_id = :order_no OR biz_id = :legacy_return_key
       OR biz_id IN (:point_use_return_key, :point_give_return_key));

SELECT id, user_id, biz_id, biz_code, experience, total_experience, reason, create_time
FROM member_experience_record
WHERE user_id = :member_id
  AND (biz_id = :order_no OR biz_id = :legacy_return_key
       OR biz_id = :experience_return_key);
```

占位符由操作者按已核对的单据绑定，不能从回执业务号推算会员 ID。回执支付业务号对应订单，售后业务号对应售后单号；从订单服务的真实支付及售后冻结记录取得会员 ID、消耗积分、赠送积分、支付分值、单次退款分值和售后冻结积分数量等原始事实。原请求必须保留其传入值/旧协议版本，按相同 `JsonUtils.toJsonStr(MemberTradeAssetBo)` 格式验证回执摘要；未知的旧协议/摘要不一致不得臆造。

- 支付：使用积分的订单应有对应 `TRADE_USE`，正数赠送应有对应 `TRADE_GIVE`，正数支付分值对应 `TRADE_EXPERIENCE`（赠送经验）。逐笔比对带符号的变更量、业务码和原因；不能以当前总余额假定原操作成功。
- 售后：原始业务流水按订单号查找，再根据原流水主键和售后单号构造短业务键 `@L<原流水id>:<售后单号>`（按积分/经验各自原流水查询）；兼容旧键 `<订单号>:<售后单号>`。比对 `TRADE_USE_RETURN`、`TRADE_GIVE_RETURN`、`TRADE_EXPERIENCE_RETURN`，核对原赠送与各次退款累计上限，不能只按售后单号查找。零原始积分/经验、零元订单或历史已使用权益可能合理地产生零变更或无对应流水；经验扣减按当时余额截断，不能按当前余额回算实际扣减。
- 不匹配记录先隔离、登记并保留原回执与资产流水快照；核实该笔交易使用的新/旧协议、支付是否真实成功、会员当前及历次资产变化、所有售后和资金处理结果。无法确认时不得直接调整余额或重复发放。

### 仅对确认未处理的历史异常逐笔修复

由业务和数据库负责人审批修复单，以测试库副本演练后执行：暂停该订单/售后相关并发处理，重新验证原回执唯一键与摘要且确认原动作没有发生（部分发生或原事实不完整必须人工制定对账方案）；归档回执与异常证据。不要直接在生产库删除、重置或批量重试成功回执。确认为整笔未处理时，可另行评审一次性受控会员补偿命令：在同一会员事务中锁定会员及该笔回执并核验预期摘要，保留审计归档，仅清除经确认的错误占位，使用原始冻结请求经过新版会员权益编排重做本笔操作；任一步失败则连同回执状态一起回滚。此专项命令本次未实现、未执行，需要单独授权和测试。如业务仍不满足（例如赠送积分不足回收），保留待补偿，不得伪造余额或伪造成功回执。成功后复核会员流水、回执和订单侧探针；已经终态的支付/退款资金不得重复提交，也不能靠重放整条支付接口“修复”。需要再推进订单后续状态时使用正常订单补偿/恢复流程。旧版无变更等级命令从未记录请求号，无法可靠回填；应停止重发升级前未确认结果的旧命令，先查询会员现状，再由管理员明确新操作。

以上不是生产数据核查结论；本次修改不会执行任何历史回执清理或真实资金操作。

# 接口链路缺陷登记（2026-12-02）

本文件是接口链路测试的**缺陷与证据登记**，不是修复计划。所有条目都在当次真实调用中复现过；
标注「未定位」的只记录现象，不推断原因。修复后请在本表更新状态而不是删除条目。

## 测试环境与范围

- 运行环境：本机 Nacos 3.2.1（`dev` 命名空间）、MySQL 8（容器 `mysql8`）、Redis 7（容器 `redis7`）；
  九个服务全部本地启动：gateway 8080、auth 9200、system 9100、member 9110、product 9140、
  promotion 9150、order 9160、pay 9170、open 9300。
- 数据库：新建 `lemnt_product`/`lemnt_promotion`/`lemnt_order`/`lemnt_pay` 并导入各服务
  `sql/lemnt_{服务}.sql`；`lemnt_member` 已存在，补导入 `member_benefit_action`、`member_social_user`。
- 调用方式：一次性脚本直调对外接口（`/tmp` 下，**不入库**），断言响应体、落库结果与跨服务副作用。
- 端点覆盖：契约 `gateway-endpoint-contract.json` 共 341 个方法/路径 —— GET/HEAD 184 个全跑；
  POST/PUT 127 个试跑（其中 45 个由脚本自动构造出请求体）；DELETE 30 个全部走「新建→（必要时
  关闭/回收）→删除→复核」闭环。另按控制器源码枚举并手写流程覆盖 system 域 96 次调用、
  member 域 67 次调用、auth 令牌生命周期、open 签名矩阵 8 例。
- 身份：管理端令牌（验证码 + Redis 读取服务端自存答案）、会员令牌（本轮新建的测试账号）。

## 缺陷清单

| # | 级别 | 现象 | 证据 | 定位 |
|---|---|---|---|---|
| 1 | **高**（已修复，2026-12-02 复验通过） | JSON 请求体为空时网关静默丢弃请求 | `POST /member/app/auth/logout` 带 `Content-Type: application/json` 且**无 body** → HTTP 200、`content-length: 0`，Redis `lemnt:global:login_tokens:<user_key>` 仍存在（登出未生效）；同一请求**不带 Content-Type** → `{"code":200,"data":true}` 且会话键被删除；带 `-d '{}'` 也正常。绕过网关直连 `:9200` 始终正常 | `lemnt-gateway/.../filter/XssFilter.java`：`DataBufferUtils.join(request.getBody()).flatMap(...)` —— 空 body 时 `join` 返回空 Mono，`flatMap` 不执行，**`chain.filter()` 从未被调用**，请求既不转发也不报错。`CaptchaFilter.readBody`、`OpenApiAuthFilter.readBody` 有同一份拷贝的同一问题（后者会让开放平台所有非 GET 无体请求被吞，且 nonce 已被消费导致重试撞「重复请求」）。XssFilter 顺序 -300 早于 AccessLogFilter(-2)，故网关访问日志无该请求记录 |

| 2 | 中（已修复） | 未匹配路径不返回 404 | 网关：未知路径 → 503「服务暂不可用，请稍后重试」（`GatewayExceptionHandler` 把 `NotFoundException` 映射为 503）；服务内：`NoResourceFoundException` → 500「系统异常」 | `lemnt-gateway/.../GatewayExceptionHandler.java:42`、`lemnt-common-security/.../GlobalExceptionHandler.java:159` |
| 3 | 中（已修复） | 业务前置拒绝返回 500 | `DELETE /mall/promotion/{六类活动}/{id}` 未关闭 → 500「请先关闭活动」；`DELETE /spus/{id}` 未回收 → 500「只能删除回收站商品」；`DELETE /member/tags/1` → **409**、`POST /member/app/growths/signin` → **409** | 同一类语义在不同域状态码不一致；`IllegalStateException` 统一被映射为 500，而部分端点已正确使用 400/409 |
| 4 | 中（已修复） | 请求体问题返回 500 而非 400 | `POST /trade/admin/delivery/pick-up-stores`（`status` 传布尔）→ 500；`DELETE /app/browse-historys`（无 body）→ 500 | `HttpMessageNotReadableException` 在 `GlobalExceptionHandler` 中未单独映射 |
| 5 | ~~中~~ **撤回（测试方法错误）** | 顶级分类无法创建 | 复核 `ProductCategorySaveReq`：字段注释即为「父分类编号，根分类为null」，`@Positive` 只拒绝 0 与负数、允许不传（`parentId` 非 `@NotNull`）。登记时我传了 `parentId: 0` 才得到 422，属测试方法错误。**不传 `parentId` 能否建根分类尚未实测** | 无需修改 |
| 6 | 中（已修复） | 会员等级列表 NPE | `GET /member/growth/levels` 不带 `status` → 500，栈为 `Cannot invoke "Integer.intValue()" because ... LevelListQry.s…` | `MemberLevelListQueryExe` 对可空 `Boolean enabledOnly` 直接三目拆箱；改为 `Boolean.TRUE.equals(enabledOnly) ? 1 : status` |
| 7 | **高**（已修复） | 角色批量授权写反字段且不幂等 | `PUT /system/roles/auth-user/select-all` → 500 `BatchExecutorException: UserRoleMapper.insert (batch index #1) failed`。复核发现 `RoleAuthBatchCmdExe` 调用的是 `insertUserRoles(cmd.roleId(), cmd.userIds())`，而该方法签名是 `(userId, roleIds)` —— **角色 id 被写进 user_id、用户 id 被写进 role_id**；此前没留下脏数据只是因为主键冲突让事务整体回滚。同时批量插入无去重，重复授权整批失败 | 新增 `UserRoleGateway.insertRoleUsers(roleId, userIds)` 并让 `RoleAuthBatchCmdExe` 改用；`insertUserRoles`/`insertRoleUsers` 都先查已绑定再跳过，空集合不触发插入 |
| 8 | ~~中~~ **撤回（误判）** | 等级删除不校验引用 | 复核 `MemberGrowthService.deleteLevel`：`MemberLevelMapper.xml` 的删除语句带 `AND NOT EXISTS(SELECT 1 FROM member_user WHERE level_id=#{id})`，不满足时抛 `ServiceException("等级下有会员，无法删除", 409)`。此前我一次删除成功是因为当时确实没有会员引用它 | 无需修改 |
| 9 | 低 | 422 错误不带字段指针 | `POST /spus` → `{"detail":"不能为null"}`，无 `errors[].pointer`；而 `GET /app/comments` → 带 `errors:[{pointer:"/..."}]` | 校验失败响应封装不统一，客户端无法定位字段 |
| 10 | 低 | 跨 Dubbo 丢失业务码 | 会员域抛 `ServiceException("会员积分配置未设置", 409)`，订单侧收到的是 `java.lang.RuntimeException` 包装，对外 `INTERNAL_ERROR`「系统繁忙」 | `OrderEffectGateway`/调用方未还原被调方的业务码 |
| 11 | 低 | 赠送积分多 10 | 实付 213.00 → `give_point=223`；实付 193.00 → `203`；旧验收数据 9.00 元订单 → `10` | **未定位**，仅记录恒差 10 的现象 |
| 12 | 低 | 开放平台凭据无持久化来源 | 应用凭据只存在 Redis 列表 `lemnt:global:client_account`（字段 `clientId/appSecret/interimSecret`），无库表、无管理端维护入口；Redis 清空即全部接入方失效 | `OpenApiServiceImpl.getByClientId` |
| 13 | 低 | 错误响应封装三套并存 | 网关 `{"code":401,"msg":"..."}`；服务 RFC-7807 problem+json（`type/title/status/code:"VALIDATION_ERROR"`）；部分端点用 `R` 带数字码 | 跨层没有统一的错误契约 |
| 14 | 环境 | 微信类端点不可用 | `POST /member/app/wechat/login`、`/member/app/social/bind`、`/wxa-qrcode`、`/get-subscribe-template-list` → 500「微信接口未配置小程序凭证」 | `member.wechat.app-id/secret` 未在 Nacos `lemnt-member.yaml` 配置（本地 yaml 中该段已按决策移除，改由 Nacos 下发） |
| 15 | 环境 | 物流轨迹不可用 | `GET /trade/app/orders/{orderNo}/tracks` → 500「物流轨迹渠道未接入或配置重复」 | 未接入快递查询渠道配置 |

## 已验证正常（抽样列举，非全部）

- **订单主链**：下单 → 钱包支付 → 支付通知重试至成功 → `PAID` 并写 `order_inventory_confirmation` →
  发货 `SHIPPED` → 收货 `COMPLETED`；`confirmed_payment_no` 与支付单号一致。
- **跨域副作用**：`promotion_resource_action` 出现 `LOCK,PAID`、`LOCK,ROLLBACK`、`AFTER_SALE`；
  `member_benefit_action` 出现 `PAID`、`AFTER_SALE`；预占行 `CONFIRMED` 且 `sales_recorded=1`，
  取消后 `RELEASED_RESERVED`；SKU/SPU 销量支付累加、售后回补不冲减；库存回补正确。
- **优惠券**：领取（`takeLimitCount` 生效，超限拒绝）→ 下单 `LOCKED` → 支付 `USED`；券与满减叠加
  金额正确（198.00 − 20.00 + 15.00 = 193.00）；`takeType=ADMIN` 的管理端赠送与撤回可用。
- **运费模板**：按件计费 `首件10 + 续件5`，两件订单 `198 + 15 = 213` 与端点返回一致。
- **鉴权与越权**：契约内可静态探测的 164 个端点中 155 个无令牌即 401；7 个为公开目录类只读端点、
  2 个进到参数校验，均符合白名单预期；会员令牌访问管理端被拒；越权读取他人订单被拒且不泄露存在性。
- **幂等**：同 `requestNo` 重复提单返回原单；重复创建支付单返回同一 `paymentNo` 且不二次扣款；
  并发取消同一订单三请求全部被拒、状态无错乱。
- **开放平台**：HMAC-SHA256 签名校验、5 分钟时间窗、nonce 防重放、未知应用与错误签名拒绝，全部正确。
- **system 域**：部门/岗位/菜单/角色/用户/字典/参数/公告/日志/地区各聚合的增改查授权与删除闭环可用；
  软删 `del_flag` 生效；「部门存在用户不允许删除」等规则正确拦截。

## 未覆盖

- 契约内约 80 个 POST/PUT 端点：脚本未能自动构造出合法请求体（受 #9 缺字段指针影响），未判定可用性。
- 售后的管理员拒绝/退货物流回填/拒绝收货分支；超时与长耗时链路。
- `open` 服务仅有 1 个端点，其余开放接口尚未实现。
- 支付宝渠道与渠道转账按决策不迁移，不在扫描范围。

## 本轮修复（已入库）

| 提交 | 内容 |
|---|---|
| `0ef64749` | `PromotionResourceService.confirm`/`rollback` 去掉状态白名单 —— 同步跨库调用下，被调方读不到调用方未提交的事务写入 |
| `996d8955` | `PaySuccessEventHandler.markPaid` 接回支付完成度触发 —— MQ 链删除后 `CheckoutLifecycleClient` 失连，导致普通订单永不写库存确认、发货/售后/分佣被卡 |
| `4acab964` | `lemnt-open` 补 `scanBasePackages` 并去掉控制器重复的 `/open` 前缀 —— 该服务唯一端点此前经网关必然失败 |
| （本次提交） | 网关 `XssFilter`/`CaptchaFilter`/`OpenApiAuthFilter` 的 `DataBufferUtils.join(body).flatMap(...)`：请求体为空时 `join` 返回空 Mono，`chain.filter` 从不执行，导致 JSON 空体 POST/PUT 被静默丢弃成 200 空响应。改为先取字节并补零长度哨兵，空体按原请求放行。16:47 重启网关后复验：无 body 的 logout 能撤销会话，`/open` 与管理端登录无 body 均进入各自校验分支 |
| （本次提交） | 会员等级列表 `enabledOnly` 拆箱 NPE → 改判空安全；角色批量授权写反字段 → 新增 `insertRoleUsers(roleId, userIds)` 并改调用点，两个方向都做已绑定过滤保证幂等（待环境重启后复验）。同时撤回两条误判登记：顶级分类应传 `parentId=null` 而非 0；等级删除本身有 `NOT EXISTS` 引用校验 |
| （本次提交） | 错误契约三条：`GlobalExceptionHandler` 新增 `IllegalStateException`（仅当抛出点在 `com.lemnt.*` 时按 **409 CONFLICT** 返回并透出业务消息，框架抛出的仍按 500，避免把 Dubbo 无提供者之类误判为业务冲突）、`HttpMessageNotReadableException` → **400**、`NoResourceFoundException` → **404**；`GatewayExceptionHandler` 的路由未匹配由 503「服务暂不可用」改为 **404「请求的接口不存在」**，并停止透传框架的英文 reason。17:45 重启服务后实测：`GET /system/zzz` → 404 NOT_FOUND、坏 JSON 与 `status` 传布尔 → 400 BAD_REQUEST、未回收删 SPU → 409 CONFLICT（消息「只能删除回收站商品」保留）、业务拒绝由 `log.error` 降为 `log.warn`；对照项 NPE 仍为 500，确认未一刀切。网关消息文案在 17:46 之后又有改动，需再重启一次网关复验 |

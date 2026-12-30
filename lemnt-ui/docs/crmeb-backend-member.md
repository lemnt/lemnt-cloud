# 会员后端：CRMEB Java 单商户与 LEMNT 的数据和接口对照

**审计基线**：LEMNT `cf4b25fc8bd49c6fb8a8dd8b599a9c42d4fedd71`；参考 [CRMEB Java 固定源码](https://github.com/crmeb/crmeb_java/tree/31bb30dd240dc1168c7eeef065edf36b9700022e)，对应 [Crmeb_v3.1.sql](https://github.com/crmeb/crmeb_java/blob/31bb30dd240dc1168c7eeef065edf36b9700022e/sql/Crmeb_v3.1.sql)。这里不以 CRMEB v8 的菜单反推 Java 版表结构，也不以名字相似就判定需增表。LEMNT 的 [会员库最终 DDL](../../lemnt-server/lemnt-member/sql/lemnt_member.sql) 与新旧库的升级脚本分开。

**此次结论**：补足本人默认收货地址的窄写接口和库约束；防止同一会员订单被支付和未付关闭重复处理；让普通等级的支付比例从管理表单到数据库都接受 1–100%。没有改支付钱包、购买会员规则、订单原始收件快照，也没有搬运 CRMEB 的单库用户宽表。

## 逐表证据与取舍

下列 LEMNT 表名省略共同的 `member_` 前缀；服务均在 `lemnt-server/lemnt-member` 下。**唯一约束**表示由数据库拒绝重复，而非仅查询去重。

| 数据对象 | CRMEB：字段 / 行为 | LEMNT：事实、关系与读写入口 | 结论 |
|---|---|---|---|
| 用户主档 `user` | `eb_user.uid/account/phone/real_name/nickname/status/last_login_time`；还含 `now_money/integral/experience/brokerage_price/spread_uid/group_id/tag_id`。后台 `UserServiceImpl.getList`。 | BIGINT ID；非空手机号、邮箱分别唯一（允许 NULL）；`status` 索引；`group_id/level_id` 有域内外键；`points/experience` 是账本当前投影。后台 `MemberUserController` 分列表/详情/编辑；会员端 `AppMemberUserController` 取会话，不从昵称查身份。 | 保留会员主档，不复制余额、佣金、购买次数及关系字符串。业务编号与会员 ID 不混用。 |
| 分组 `group` | `eb_user_group.id/group_name`，`eb_user.group_id`；`UserGroupServiceImpl.create/edit`。 | 组名唯一、状态校验；一个用户至多一组。批量改组持会员锁，对比各人的原组，任一冲突全批回滚。 | 不加第二份关系；分组不是权限或折扣。 |
| 标签目录与关系 `tag/tag_link` | `eb_user_tag.id/name`，主档 `tag_id` 为字符串，`UserServiceImpl.tag`。 | 标签名唯一；`tag_link(member_id,tag_id)` 联合主键及两个外键。批量追加与单人替换分开，单人替换校验旧集合，避免覆盖别人的追加。 | 不加 CSV 或缓存到用户主档。 |
| 地址 `address` | `eb_user_address.uid/real_name/phone/province/city/city_id/district/detail/is_default/is_del`，也有邮编和坐标；`UserAddressController`、`UserAddressServiceImpl.def/getDetail` 分别表达改默认、读详情。 | `user_id` 外键及所有者索引，`area_id` 指向 system 区划字典的业务编号，名称读时批量解析；默认值允许空缺。新增函数唯一索引只约束默认项；单独的默认切换只改标志及更新审计。远程下单 `MemberAddressClientImpl.get(memberId,addressId)` 同时过滤归属，再由订单保存快照。 | **已补**。不复制省市区字符串、经纬度、历史订单地址，不强制第一条或删除后自动指定默认。 |
| 等级目录 `level` | `eb_system_user_level.grade/experience/discount/is_show`；`SystemUserLevelServiceImpl` 维护规则。 | `name/level` 分别唯一；数据库原有 CHECK 1–100%。此前 UI 与应用允许 0，实际入库失败；已统一 UI 下限、创建/更新 DTO 及服务验证。写入校验序号与经验门槛递增，配置变更带配置锁。 | **已校正**支付百分比，不等于付费会员商品售价；未改历史折扣。DDL 中门槛注释对同门槛的描述比应用实际允许范围更宽，不据此放开应用规则。 |
| 等级变更与分配回执 `level_record/level_assign_receipt` | `eb_user_level.uid/level_id/grade/status/discount/expired_time`；`UserLevelServiceImpl.upLevel/downLevel`。 | 主档保留当前等级；变更流水留会员、等级级数/折扣/经验快照；`(user_id,request_no)` 唯一回执独立记录命令，无变化也可幂等回放。 | 历史流水与“命令收到”不是两份重复历史；保留二者，不用普通等级的有效期字段模拟付费权益。 |
| 签到配置与历史 `sign_in_config/sign_in_record` | `UserSignServiceImpl.getSignConfig/sign`，`eb_user_sign.uid/title/number/balance/type/create_day`，`eb_user.sign_num`。 | 规则天数唯一；同会员同业务日期唯一。签到取数据库日期、锁会员，写入签到日/奖励快照，再写积分及经验流水；整个操作同事务。同日再签到返回 409，而不是再奖励一次。 | 保留可审计的两种资产，不把连续天数再写一遍到主档；断签到第 1 天。 |
| 积分 `point_record` | `eb_user_integral_record.uid/link_id/link_type/type/integral/balance/status/frozen_time/thaw_time`；`UserIntegralRecordServiceImpl.findListByOrderIdAndUid/getFrozenIntegralByUid/integralThaw`。 | `(user_id,biz_code,biz_id)` 唯一，按 `(user_id,id)` 查历史；积分带符号、变更后余额、原因，管理调整、签到和交易各自有业务键。支付赠送、创建抵扣、未付归还、售后归还/回收不混用。 | 不把现金钱包并入积分，不凭时间戳假造冻结积分；“售后冻结分摊”不是“用户积分冻结账户”。 |
| 经验 `experience_record` | `eb_user_experience_record.uid/link_id/link_type/type/experience/balance`，`UserExperienceRecordServiceImpl.getByOrderNoAndUid`。 | 经验流水同样有业务唯一键和用户历史索引，独立于积分，有经验变更后的余额；扣减最低到零并按既有规则匹配启用等级。 | 不新增无类型区分的通用余额表。历史流水的经验请求量与最终余额需分别解读。 |
| 渠道标识 `social_user` | `eb_user_token.uid/type/token` 的表名易误读；`UserTokenServiceImpl.getByOpenidAndType/bind` 将该标识用作渠道映射，不据表名认定它就是站内会话。 | `(member_id,social_type)` 主键，`(social_type,open_id)` 唯一；`SocialBindCmdExe` 用当前会员+渠道 code，服务端换标识。当前绑定只允许已接入的 `wechat_mini`，不因枚举有 `wechat_mp` 就宣称可用。 | 登录、刷新、注销交给 auth/Redis；不创建第二张会话表或将 openId 当 bearer token。 |
| 交易权益回执 `benefit_action` | CRMEB 的订单号关联积分、经验流水可追溯业务；单库服务并非 LEMNT 的跨库投递模型。 | `(order_no,biz_key,action)` 唯一，存成功请求摘要；有零奖励时仍须留下 PAID/AFTER_SALE 成功回执，不能用余额变化代替。新增 `(biz_key,action)` 索引与 `paidApplied/refundApplied` 查询条件相符；订单号原索引保留。 | **已补**互斥与探针索引。历史或双终态异常需要人工核对，不自动删单或改账。 |

参考实现：[会员服务类目录](https://github.com/crmeb/crmeb_java/tree/31bb30dd240dc1168c7eeef065edf36b9700022e/crmeb-service/src/main/java/com/zbkj/service/service/impl)、[地址 Controller](https://github.com/crmeb/crmeb_java/blob/31bb30dd240dc1168c7eeef065edf36b9700022e/crmeb-front/src/main/java/com/zbkj/front/controller/UserAddressController.java)、[地址 DTO](https://github.com/crmeb/crmeb_java/blob/31bb30dd240dc1168c7eeef065edf36b9700022e/crmeb-common/src/main/java/com/zbkj/common/request/UserAddressRequest.java)。仅对照业务，不复制实现、渠道凭证或样例用户数据。

## 接口与跨服务状态：谁写哪一笔

- **身份**：`/member/app/auth/{login,refresh-token,logout}` 经 `MemberAuthRouteConfiguration` 进 auth；`MemberAuthenticationService` 校验账户启用、登录重试及令牌。会员端地址/签到/个人资料取登录上下文。管理员查地址另需 `member:address:query`，操作积分需 `member:user:update-point`，查积分需 `member:point-record:query`；没有为便捷入口开放管理员替会员改默认的新权限。
- **地址**：新增 `PUT /member/app/addresses/{id}/default`，无需请求体，成功为 `R<Boolean>`。本人+启用 → 锁会员 → 按会员和地址 ID 查目标 → 若已经默认直接成功，否则先清其他默认、再只改目标标志，失败全回滚。他人地址与不存在地址同为 404。已有地址编辑/删除、`GET /member/app/addresses/default` 契约不变；旧客户端完整编辑仍是完整编辑，不承诺对任意旧表单覆盖做版本控制。
- **订单**：`OrderBenefitsService.verify` 触发 CREATE 抵扣；`OrderEventService` 对照订单状态投递权益；`MemberGrowthClientImpl` 将 RPC 请求（金额为分）交给 `MemberGrowthService.tradeAsset`，在同一会员行锁内更新账本、余额和回执。已存在的 PAID/AFTER_SALE 回执先核对原摘要；相同请求重放不再发放，内容变化不覆盖原凭证。
- **不同终态**：未付 CLOSED 记录零变动终态并按真实原抵扣额归还；此后迟到 PAID 抛 409，同事务新增支付回执回滚。已成功 PAID 后禁止新增未付 CLOSED；原成功关单重放仍核对原账。**已付订单退款仍走 REFUND**，按售后编号及冻结方案分别处理归还抵扣、回收赠分/经验，无需也不允许伪造 CLOSED。订单与会员没有跨库 XA，消费者仍须依赖原有重试及权益进度探针。
- **资产与等级**：`PUT /member-users/{id}/points` 只调积分并写明 requestNo/原因，不能借更新用户资料改账。支付比例限定 1–100%，98 表示支付原价的 98%；本变更不是向结算新增定价功能。上轮的批量标签/分组事务和等级无变化回执保留。

## 不该照搬、需要先定规则的差异

| 差异 | 下一步数据/接口设计前提 |
|---|---|
| 付费会籍、批次卡、购买与权益核销 | 必须明确套餐周期、支付成功生效时点、重复购买叠加、部分退款与撤销。若开通，独立套餐版本、购买单、权益有效期、核销流水；绑定支付/退款业务号且幂等。不能直接将普通 `level_id` 标成“已付费”。 |
| 冻结积分与积分到期 | 需约定发放即用还是 N 天后可用、售后及过期扣回顺序。若需要，记录发放批次、可用/冻结数、解冻/到期作业幂等号，明确购物可抵扣读哪一部分；不把现有净余额任意拆成两份。 |
| 地址区划有效性、坐标和邮编 | 现在写接口只校验 areaId 为正；system 仅承诺批量取地区名称，未提供“当前可配送末级区划”强校验；名称查不到不能误作网络失败或拒绝编辑所有历史地址。若需强校验，先定失效区域/迁址策略并扩展系统权威查询，地图坐标还需配送范围业务使用。无消费者的邮编/经纬度不加。 |
| 注销、访问轨迹、推广、余额/佣金 | CRMEB `eb_user.is_logoff`、`eb_user_visit_record`、`eb_user_bill/eb_user_brokerage_record/eb_user_recharge` 各有独立用途；不把“停用”等同法定注销，不追踪未约定的访问行为。注销需定义订单和财务保留、解绑及匿名化；余额/退款仍由 pay 域，佣金依它自己的账本。 |

## 发布、验证与边界

1. 已有会员库先检查旧版等级回执及 avatar 扩容版本（上轮升级独立）；本轮使用 [migrate_member_default_address_and_benefit_probe.sql](../../lemnt-server/sql/upgrade/migrate_member_default_address_and_benefit_probe.sql)。只执行缺失的定义，地址两个约束属同一个 ALTER，不要带 `--force`。MySQL 8.0.16+；备份并评估大表索引与元数据锁。多默认或非布尔标志时停止，核实会员意愿再处理；不保留默认也是合法。无需回填账号、账本或新回执。
2. 部署会员服务后再发支持快捷默认的小程序，旧调用继续工作。若回滚客户端，可保留兼容的索引；回滚服务会失去权益互斥保护，不要清理已记录的账本/回执。若旧库分别已有某些索引/约束，核对真实定义，不能按名称盲目重建。
3. **PASS**：Java 17 离线构建会员依赖链 14 模块。独立 MySQL 8.0.46 合成新库/基线升级库：两表 SHOW CREATE TABLE 一致，已有多个默认时 ALTER 失败且两条地址完整保留。实际 Spring 事务、Controller/Executor、Dubbo 实现、MyBatis 和 InnoDB 跑过 21 项断言：19 位 ID/归属/停用/重复与并发设默认、不覆盖新地址内容、直接重复默认及非法标志、有效与无效等级比例、支付和关闭并发互斥、迟到支付回执回滚、已付冻结退款与重复投递、同号异参拒绝。最后两项通过实际本机 HTTP PUT/GET、Tomcat 和 Spring MVC 设置并回读默认地址；会员上下文由测试注入，没有模拟成真实网关鉴权。
4. **PASS**：会员管理端 66 项与小程序全量 227 项 Node 测试；新调用不发送个人资料或会员号；相关前端文件 Prettier 通过。**NOT RUN**：真实 Nacos/网关、auth/Redis 会话与权限切面、跨进程 Dubbo/MQ、生产库升级、微信渠道/真机与真实支付退款。数据库并发合成测试不等于线上事故或吞吐证明。

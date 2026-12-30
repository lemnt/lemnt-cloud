# CRMEB 对标：数据库归属、跨服务契约与运营后端

对比基线：LEMNT `cf4b25fc`（本地 12 月 30 日对标集成，不等同于当时远程 master）；参照 [CRMEB Java 源码](https://github.com/crmeb/crmeb_java/tree/31bb30dd240dc1168c7eeef065edf36b9700022e) 的 `sql/Crmeb_v3.1.sql`、`crmeb-admin`、`crmeb-front`、`crmeb-service`。参考的是这一份可读的 Java 工程，不把 v8 演示菜单当作 v3.1 的表或 API，也不假定商用插件存在。

**结论：保留五个商城服务的数据所有权，不合库。** CRMEB 的管理端、前端与共享 service 对同一业务库操作，操作员视角可以借鉴；支付到账、会员权益和商品可售量是不同的事实。LEMNT 更需要补的是可验证的写入约束、清晰的公共/内部契约，而非按参考表名建一套平行数据。此次运营侧实改文章查询与客服收发两条链。未把不存在的素材台账、商业客服或外部渠道包装成已完成能力。

## 1. 谁可以写哪些数据

源表口径：LEMNT 以下统计为 **本轮改动前** 各业务 `lemnt_*.sql` 中的 CREATE TABLE，不含增量脚本或其他分支后续新增表；参照 SQL 有 107 个建表定义，含调度表，**不以表数衡量完整性**。以下路径以 `lemnt-server/` 为根。

| 数据所有者（基线表数）                                     | 实际写模型 / CRMEB 参考                                                                                                                                                                   | 边界与跨服务读取                                                                                                                                                                                                                                  |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| product（12），`lemnt-product/sql/lemnt_product.sql`       | SPU、SKU、规格值、类目、评价、`product_stock_reservation` / `product_stock_adjustment`；对照 `eb_store_product`、`eb_store_product_attr_result`、`eb_store_product_reply`                 | 订单通过 `ProductCatalogClient.reserveStock / cancelReservation / confirmSales / returnStock` 请求物理库存变动；后台库存调整台账是操作员来源，不拿营销活动额度当商品库存。历史订单不得重新读取现价作为历史成交价。                                |
| order（20），`lemnt-order/sql/lemnt_order.sql`             | 订单、行、购物车、配送、售后、分佣；`order_promotion`、`order_item_promotion`、`order_promotion_refund` 是冻结事实；对照 `eb_store_order`、`eb_store_order_info`、`eb_store_order_status` | 订单拥有业务单号、接单/履约/售后状态和定价快照，不拥有支付渠道资金事实。`OrderSnapshotClient.preparePayment / prepareRefund / refundPlan` 给需要冻结事实的下游，不把订单表暴露为跨库 DAO。                                                        |
| pay（11），`lemnt-pay/sql/lemnt_pay.sql`                   | 主单 `pay_payment_order`、交易 `pay_payment`、原路退款、钱包/余额流水、充值、通知任务与尝试；对照 `eb_user_bill`、`eb_user_recharge` 及订单支付字段                                       | 钱包余额归 pay，不再在 member 加一份可改余额。`PaymentClient.prepay / refund` 与 `OrderPaymentResultClient.paid / refunded` 分别表达受理及结果；任务与尝试日志分别服务重试调度和审计，不是两套支付流水。                                          |
| promotion（30），`lemnt-promotion/sql/lemnt_promotion.sql` | 领券、优惠计算、限额、活动记录，另含内容、Banner、装修、客服；对照 `eb_store_coupon[_user]`、`eb_store_seckill`、`eb_page_diy`、`eb_article` 等                                           | 规则/额度和实际发放由 promotion 写。`PromotionCalcClient.calculate / priceActivity` 是报价，不代表已经占用；`PromotionLockClient` 管理资源变更；`promotion_resource_action` 与原单/售后号关联。运营模块留在原服务，此次的两个问题均可在单库解决。 |
| member（14），`lemnt-member/sql/lemnt_member.sql`          | 会员、标签关系、成长/积分记录、收货地址、等级调整回执、`member_benefit_action`；对照 `eb_user`、`eb_user_tag`、`eb_user_integral_record`、`eb_user_experience_record`                     | 会员资料写一次；需要昵称/头像走 `MemberUserClient.getByMemberId`，积分/成长走相应 client。订单收货地址是下单时快照而不是会员地址的同一条可变记录；普通成长等级不等于已购买的会员权益。                                                            |
| system（17），`sql/lemnt_system.sql`；auth、gateway、open  | 字典/菜单/角色/用户/审计归 system；参照 `eb_system_admin`、`eb_system_menu`、`eb_system_role_menu`。上述 6 份初始化脚本中没有“运营素材资产库”表                                           | auth 处理登录/会话，gateway 路由、清理外部身份头并校验登录域；`RemoteUserService/RemoteConfigService` 是内部能力。open、SDK 不另造商品/资金/会员主表。未修改系统操作、RBAC、角色、菜单或网关白名单。                                              |

**看起来重复，实际不要删：** 订单金额/优惠快照与当前 SKU 价/营销规则；商品实存与活动可用配额；`order_after_sale` 的售后状态与 `pay_payment_refund` 的退款执行状态；`member_benefit_action` 和 `promotion_resource_action` 分别承担本域重放检测。这些数据的所有者、时间点或幂等键不同。把它们并成一张通用流水表，会丢掉各域唯一约束和补偿依据。

**仍有风险：** RPC 超时不能推断交易失败；单个服务的 Spring 事务不会原子提交多个库。退款、支付回调和优惠返还应用原单号/售后号重试、查询真实结果。保留 `pay_notify_task`、`pay_notify_log` 及 `CheckoutLifecycleClient`；旧实现遇到不支持的冻结退款协议明确失败，不能改写成“成功”。本次没有声称已在真实跨服务部署中验证重试或资金到账。

## 2. 运营能力：表、接口和实际缺口

| 场景       | CRMEB Java 依据                                                                                                                                                              | LEMNT 数据、入口与适用边界                                                                                                                                                                                                                                                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 装修       | `eb_page_diy`；`PageDiyServiceImpl.editPageDiy / setDiyPageHome / getDiyPageByPageIdForFront`                                                                                | `promotion_diy_template/page` 是草稿；`promotion_diy_release/release_page` 是不可变发布快照；`promotion_diy_state.release_id` 是生效指针。`DiyDecorationService.useTemplate / rollback` 同事务锁单例，再写快照/切指针；`AppDiyController` 的 `GET /mall/app/diy/template/used`、`template/{id}`、`page/{id}` 只查当前版本。保留回滚历史，不让草稿直接覆盖线上。 |
| 轮播与文章 | `eb_system_group_data`、`SystemGroupDataServiceImpl` 组织组合数据；`eb_article`，前台 `ArticleController` 区分列表/热点/详情；`ArticleServiceImpl.getHotList` 有专门的列投影 | `promotion_banner` 的位置、启停、排序及计数有明确类型/约束，`AppBannerController.list / browse`；`promotion_article_category` → `promotion_article.category_id` 是同库外键；`spu_id` 仅引用商品域 ID。公开 `GET /mall/app/articles`、`/articles/detail` 不返回停用文章；按需读全文的实际改造见下文。不把这些记录倒回通用 JSON 配置。                            |
| 客服       | 此参考 DDL 没有与 LEMNT 会话/消息同构的建表；`IndexServiceImpl` 读取客服电话/开关，`GetJSConfig` 提及 CRMEB-chat。不能据此推断独立客服产品的库表/协议                        | `promotion_kefu_conversation` 是按会员唯一的收件箱/摘要；`promotion_kefu_message` 是对话正文和已读事实。管理员 `/mall/promotion/kefu-conversations/{id}/messages` 依业务权限；小程序 `/mall/app/kefu/messages` 按认证会员定位会话，不接受客户端提供 owner。两者不对匿名访问开放。实际修复见下文。                                                               |
| 文件/素材  | `eb_system_attachment` 的名称、分组、路径/类型；`SystemAttachmentController` 提供列表、移动/修改、删除；`SystemAttachmentServiceImpl.getList / updateAttrId / deleteByIds`   | LEMNT `FileController POST /files/upload`、`AppImageUploadController POST /files/app/upload` 分开管理上传和会员图片；后者校验大小、类型和头部特征；`FileUploadCmdExe → FileGatewayImpl → ossFileService.uploadStream` 返回 URL。URL 可被装修引用 **不等于** 可检索/授权/删除的共享资产库。不能扫描整桶当作所有运营员的私有素材。                                |

授权与责任：`lemnt-gateway/src/main/resources/commerce-gateway-routes.yaml` 配合 `ServiceRouteConfiguration` 按路径与方法转发；`AuthFilter.isPublicAppRequest` 对已发布装修/文章/横幅开启特定读路径，并明确限定文章/Banner 浏览计数的 PUT；客服不在公开名单。后台消息读取 query、回复 create、标记已读 update，仍按原独立权限；没有因为增加历史翻页而授权读或写更多资源。**浏览计数是点击计数，不是去重人数、曝光人数或成交额。**

## 3. 已完成的数据库/服务契约修正

### 客服：一条消息、一份全文、一份受控摘要

1. **并发首发与已读一致性。** 以前是查无会话再 INSERT，同时首发可能撞会员唯一键；“已读”先改明细再改会话，发送却先插消息再改会话。现在 `KefuConversationMapper.xml` 复用 `UNIQUE(user_id)`：缺失时无副作用 upsert，再按会员锁定行；既有会话按主键加锁。双方收发/已读按「会话 → 消息」同一顺序进本地事务，摘要与管理员未读增量合为一次 UPDATE。去掉可覆盖整行的会话 save 转换。真正网络重发仍是另一件事：此版本**不承诺消息按请求号幂等**。
2. **字段长度契约。** 原接口允许 2000 个 UTF-16 单元，`message.content` 可存正文，但原先整段也写进 `last_message_content VARCHAR(500)`。现在仅摘要按 500 个 Unicode 码点截断，不切断表情的代理对，原文完整保存在消息表。没有加大摘要字段、没有截断历史数据。
3. **稳定游标。** 原库时间为 `DATETIME(3)`，索引 `(conversation_id,create_time)`，InnoDB 二级索引自带主键；旧时间参数只到秒，查询排序却是 `(create_time,id)`。新增可选 `beforeId`，**先在本会话解析边界消息的毫秒时间**，再比较 `time < t OR (time = t AND id < id0)`，加 `LIMIT`，按时间/编号正序返回给调用者。严格旧时间上界 `beforeTime` 保留；两种游标不能混用，外会话/不存在的游标只报无效。两端用字符串保留 19 位编号。后台可追加更早消息；小程序历史模式分页，暂停自动刷新，有“返回最新”。没有新增会话权限或重复索引。

### 文章：分页不再搬运详情正文

`ArticleGatewayImpl.articles` 增加明确的数据库**元数据列白名单**；新后台和小程序的列表调用 `summaryOnly=true`，COUNT、筛选、排序不变。数据库查询不 SELECT `content LONGTEXT`，响应也不序列化该字段。正文仍通过各自详情接口读。没有新增视图或第三份文章表。

| 调用方                         | 列表行为                                                                                | 详情行为                                |
| ------------------------------ | --------------------------------------------------------------------------------------- | --------------------------------------- |
| 后台只有 `mall:promotion:list` | 即使指定 `summaryOnly=false` 也强制摘要；可列出已授权列表里的停用草稿标题，但拿不到正文 | 原详情端点仍要求 `mall:promotion:query` |
| 后台既有 list 又有 query       | 新端用摘要；老端不传参数仍可拿到原完整列表，避免破坏有权的集成                          | 正文可读                                |
| 公开小程序                     | 新端摘要；老端不传参数维持旧完整列表，两种情况都仅限已启用文章                          | 停用文章返回不可见                      |

### 装修：唯一生效事实，去除业务层对 `used` 镜像依赖

- `DiyTemplate` 草稿领域模型不再包含旧 `used`；`DiyStateMapper.publicationState` 一次查询和完整性检查确定生效模板编号，`DiyTemplateGatewayImpl.page` 按该编号过滤及 COUNT（无需读取发布快照的大段 JSON），响应原字段 `used` 只是由同一指针计算的投影。
- 管理端详情、已使用列表及未使用列表、公共发布视图与删除保护共享这个事实；当前生效模板和任一已发布模板仍禁止删除。原接口仅有发布/回滚，没有独立停用操作，不新增“无模板上线”的业务流程。
- 只允许发布/回滚专用事务在切换指针后同步旧列，普通草稿写入不能覆盖 `used/used_time`。保留物理列、默认值、索引以及历史的最近启用时间；新发布和回滚更新时间，切换离开不清空历史。旧客户端仍使用原 API 字段。暂不 DROP、不要求历史回填或修复正确指针下的旧镜像；后续正常切换可重新同步镜像。
- 合法的“未发布”仅为单例存在、`release_id=NULL`、无发布历史且无旧启用标记。缺单例、迁移前缺表、非空指针指向不存在的版本/模板、或空指针伴有版本/旧标记均拒绝读取状态或修改（包含发布/删除）。读取旧标记仅用于检测**无法证明未发布**的异常，不用于推断真正的当前版本。发现异常先核对数据库备份和迁移，不自动猜测恢复版本。
- 既存 `sql/upgrade/migrate_promotion_diy_releases.sql` 只用于**尚未执行装修发布快照迁移的旧库**，其兼容同步改为保留旧启用时间且必须存在可验证生效模板。已升级用户不重跑该脚本；本次不新建表、索引或升级步骤。禁用 FK 的人为损坏测试不代表这些状态应由应用正常写入。

## 4. 真正可去的冗余与暂不照搬的功能

| 项                                   | 决策与后续验收                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 装修“生效”两份标记                   | **已实改。** 生效只读 `state.release_id → release.template_id`，领域草稿模型移除 used，列表筛选、详情及删除保护不再取旧字段，发布/回滚仍同事务写兼容镜像。历史启用时间留存。后续仅在生产版本和数据一致性验证充分、所有依赖旧字段的消费者退役之后，另行决定停写/删除物理列与索引。                                                                                    |
| 共享素材库                           | 先确定“运营共享/个人/会员上传不可共享”的权限、归属、文件引用与引用中禁删、软删除/存储回收规则。再实现含 assetId、owner/scope、objectKey、MIME/size/createdAt 的元数据及授权分页/移动；旧 URL 逐步挂接，不回删旧对象。验收：甲不可列乙私有素材、会员图片不会进入运营公库、已发布装修回滚仍能加载原资源。                                                              |
| 客服收件箱扩容                       | `KefuChatService.adminList` 全量 list，再逐会话调用 `MemberLookupGateway.findById`；`MemberUserClient` 当前没有批量资料方法。下一步先加服务端分页和限定批量 ID 查昵称/头像，按 `pinned,last_message_time,id` 确定顺序，老列表定期下线。另如需保证断网重发不重复，应增加发送请求号、按会话+认证发送者唯一、同键不同内容拒绝的服务端回执；不要仅靠前端禁按钮声称幂等。 |
| 草稿多人编辑 / 访问分析 / 第三方客服 | 发布锁保证提交快照一致，但不能阻止两个操作员用同一旧草稿先后覆盖；多人协作需要明确冲突策略/编辑版本，不能误将发布版本号当草稿号。去重访客统计需事件口径/保存期限；坐席路由、WebSocket、多渠道客服需真实供应商契约及身份映射。上述不作为已实现。                                                                                                                      |
| 通用配置、额外财务或付费会员         | 不把活动、库存、钱包或客服消息塞入全局 `sys_config`，也不为没有业务生命周期的菜单加壳表。倘需对账单或付费会员，分别先定义渠道对账号/日切差错，或购买/有效期/退款/权益有效期，再由所属服务扩展。                                                                                                                                                                      |

### 一个必须由业务选择的跨域关系：文章关联商品

`ArticleService.save` 校验本库分类，但 `promotion_article.spu_id` 不向商品域验证。这不是可以新增跨库外键的缺列：草稿能否引用下架/尚未上架的 SPU，是运营语义。建议**草稿允许待上架，公开详情的购买入口只在商品服务确认可售时出现**；显示商品名/图时可批量 `ProductCatalogClient.findSpus`，不要复制 SKU 和库存。验收分别覆盖未创建 ID、已下架、重新上架、商品服务短时不可用；后者不能显示为“商品已删除”。该策略未擅自生效。

### 初始表清单（逐库归属，可复核）

以下是上述基线初始化 SQL 的实际表名，不是建议建立的数据模型。

- **system（17）**：`sys_config`、`sys_dept`、`sys_dict_data`、`sys_dict_type`、`sys_excel_task`、`sys_logininfor`、`sys_menu`、`sys_notice`、`sys_notice_read`、`sys_oper_log`、`sys_post`、`sys_role`、`sys_role_dept`、`sys_role_menu`、`sys_user`、`sys_user_post`、`sys_user_role`。
- **member（14）**：`member_level`、`member_group`、`member_tag`、`member_sign_in_config`、`member_user`、`member_address`、`member_tag_link`、`member_level_record`、`member_level_assign_receipt`、`member_sign_in_record`、`member_point_record`、`member_experience_record`、`member_social_user`、`member_benefit_action`。
- **product（12）**：`product_stock_reservation`、`product_category`、`product_brand`、`product_spec`、`product_favorite`、`product_browse_history`、`product_spu`、`product_spec_value`、`product_sku`、`product_comment`、`product_stock_adjustment`、`product_spu_create_receipt`。
- **order（20）**：`order_info`、`order_delivery_express`、`order_delivery_express_template`、`order_brokerage_user`、`order_brokerage_record`、`order_brokerage_withdraw`、`order_delivery_pick_up_store`、`order_item`、`order_delivery_express_template_charge`、`order_delivery_express_template_free`、`order_log`、`order_promotion`、`order_after_sale`、`order_item_promotion`、`order_after_sale_log`、`order_promotion_refund`、`order_activity`、`order_activity_refund`、`order_activity_item`、`order_cart`。
- **pay（11）**：`pay_payment_order`、`pay_payment`、`pay_notify_task`、`pay_wallet`、`pay_recharge_package`、`pay_channel`、`pay_notify_log`、`pay_wallet_transaction`、`pay_wallet_recharge`、`pay_wallet_transfer`、`pay_payment_refund`。
- **promotion（30）**：`promotion_coupon_template`、`promotion_reward_activity`、`promotion_discount_activity`、`promotion_seckill_config`、`promotion_seckill_activity`、`promotion_seckill_quota_ready`、`promotion_seckill_quota`、`promotion_combination_activity`、`promotion_combination_record`、`promotion_bargain_activity`、`promotion_point_activity`、`promotion_banner`、`promotion_kefu_conversation`、`promotion_kefu_message`、`promotion_diy_template`、`promotion_diy_page`、`promotion_diy_release`、`promotion_diy_release_page`、`promotion_diy_state`、`promotion_coupon`、`promotion_coupon_admin_issue`、`promotion_discount_product`、`promotion_seckill_product`、`promotion_combination_product`、`promotion_bargain_record`、`promotion_point_product`、`promotion_bargain_help`、`promotion_article_category`、`promotion_article`、`promotion_resource_action`。

## 5. 验证和发布

- **PASS（Java 17）：** promotion 启动模块及其 14 模块 reactor 编译打包。独立 MySQL **8.0.46** 从本仓库 promotion 初始化脚本建库；真实 App/Admin Controller 方法、业务执行器、Spring 事务代理（客服）、MyBatis 和 InnoDB，无生产数据。
- **客服 21 项通过**：并发 8 个首次发送 → 一个会话/八条消息；12 个发送与 4 个已读并发后明细与未读投影一致；管理员/会员双向已读；长文本/表情、19 位 ID 与同毫秒记录跨页、外会话游标拒绝、旧时间游标、边界/空页等。
- **文章 9 项通过**：核对 JDBC 执行前的实际 SELECT，所有摘要查询不读取正文列；检查 JSON 没有正文键；后台仅 list 不能用参数绕过、已授权老端保全文、新端摘要；公开列表/全文/停用详情均按契约。数据为合成的 8–9 KB 正文，未以此推断生产吞吐或延迟。
- **PASS（前端）：** TypeScript、后台客服/文章相关 24 项、小程序相关 6 项；独立桌面 Chrome 在模拟 API 下打开真实后台列表，验证加载更早消息的 19 位游标和顺序、无 query 权限不发消息查询、文章列表无正文也可显示。这些不是生产网关联调。
- **装修 71 项 PASS（MySQL 8.0.46、真实 Controller/Mapper/事务；新库 54 项，迁移前缺表 6 项、正常迁移与重复执行 4 项、异常迁移重跑 7 项）**：新库发布/并发切换/回滚、同旧字段故意不一致时列表/总数/详情/删除判断、完整性保护、旧库迁移、异常迁移重跑。保留已存历史启用时间。
- 本部分 **不需要 DDL/迁移**；保留原库约束、外键、索引和旧接口。先部署新版 promotion 后端，再部署管理端与小程序：旧服务会忽略新的游标/投影参数。本文不豁免同一集成分支其他域需要的迁移。
- **NOT RUN：** 真机微信、真实网关/Nacos/Dubbo 多服务部署、线上退款/支付/OSS、生产负载/历史数据，均未测试。未创建生产表、执行生产迁移或自动发布。

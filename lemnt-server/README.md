# lemnt-cloud

## 一、项目简介

lemnt-cloud 是一个基于 **Spring Cloud 微服务架构** 的通用开发框架，包含认证、权限与系统管理模块，支持高并发访问、统一鉴权、网关路由与服务治理。
项目采用 **Gateway + 多业务微服务** 架构， **同时支持 Servlet（MVC）与 Reactive（WebFlux）两种 Web 技术模型**，RPC 通信使用
**Apache Dubbo**，服务注册与配置中心使用 **Nacos**。

---

### 接口适配层分包

- `adapter.admin`：后台管理接口及专用请求、响应和转换类。
- `adapter.app`：小程序与会员端接口及专用请求、响应和转换类。
- `adapter.web`：`lemnt-system` 存量的后台管理接口包，修改时保持局部一致。
- `adapter.mq` / `adapter.job`：MQ 消费者与定时任务入口。

包结构与身份认证分别管理：网关仍按接口路径选择会员会话或后台会话，接口 URL 保持既有契约。会员与后台均复用公共
TokenService/JwtUtils 与 Redis，两端统一使用 LOGIN_TOKEN_KEY + userKey，通过 user_type 校验隔离身份；统一由 AuthFilter
鉴权，网关不引入 Dubbo。

## 二、模块结构

```
lemnt-server
├── lemnt-gateway         网关模块 [8080]
├── lemnt-auth            认证中心 [9200]
│   ├── lemnt-auth-client           跨服务契约（MemberSessionClient）
│   ├── lemnt-auth-adapter          Web Controller 层
│   ├── lemnt-auth-application      应用层
│   ├── lemnt-auth-domain           领域层
│   ├── lemnt-auth-infrastructure   基础设施层
│   └── lemnt-auth-start            启动引导
├── lemnt-system          系统管理 [9100]
│   ├── lemnt-system-client        Dubbo 接口定义
│   ├── lemnt-system-adapter       Web Controller 层
│   ├── lemnt-system-application   应用层（CQRS）
│   ├── lemnt-system-domain        领域层
│   ├── lemnt-system-infrastructure 基础设施层
│   └── lemnt-system-start         启动引导
├── lemnt-member          会员中心 [9110]
│   ├── lemnt-member-client        Dubbo 接口定义
│   └── adapter / application / domain / infrastructure / start
├── lemnt-product         商品与库存 [9140]
│   ├── lemnt-product-client       Dubbo 接口定义
│   └── adapter / application / domain / infrastructure / start
├── lemnt-promotion       营销与优惠券 [9150]
│   ├── lemnt-promotion-client     Dubbo 接口定义
│   └── adapter / application / domain / infrastructure / start
├── lemnt-order           购物车、交易与履约 [9160]
│   ├── lemnt-order-client         Dubbo 接口定义
│   └── adapter / application / domain / infrastructure / start
├── lemnt-pay             支付与钱包 [9170]
│   ├── lemnt-pay-client           Dubbo 接口定义
│   └── adapter / application / domain / infrastructure / start
├── lemnt-open            开放平台 [9300]
│   ├── lemnt-open-adapter         Web Controller 层
│   ├── lemnt-open-application     应用层
│   ├── lemnt-open-domain          领域层
│   ├── lemnt-open-infrastructure  基础设施层
│   └── lemnt-open-start           启动引导
└── lemnt-third-sdk       第三方 SDK
    ├── demo-sdk           HTTP 调用示例
    └── wechatpay-sdk      微信支付 SDK
```

### 模块说明

| 模块            | 端口 | 说明                                    |
|-----------------|------|-----------------------------------------|
| lemnt-gateway   | 8080 | 网关层，统一鉴权、限流、路由转发        |
| lemnt-auth      | 9200 | 认证中心，登录/注册/Token 管理          |
| lemnt-system    | 9100 | 系统管理，用户/角色/菜单/字典/配置/审计 |
| lemnt-member    | 9110 | 会员、积分与账户（`MEMBER_PORT` 可覆盖）   |
| lemnt-product   | 9140 | 商品、库存与评价                             |
| lemnt-promotion | 9150 | 活动、优惠券与营销（`PROMOTION_PORT` 可覆盖） |
| lemnt-order     | 9160 | 购物车、结算、订单、售后、履约与分佣（`ORDER_PORT` 可覆盖） |
| lemnt-pay       | 9170 | 支付、退款、钱包与充值（`PAY_PORT` 可覆盖）      |
| lemnt-open      | 9300 | 开放平台，对外 API                      |
| lemnt-third-sdk | —    | 第三方 SDK 调用示例                     |

---

## 三、技术栈

| 层面     | 技术                                     |
|----------|------------------------------------------|
| 基础框架 | Spring Boot 4.1.4, Spring Cloud 2025.1.6 |
| 云组件   | Spring Cloud Alibaba 2025.1.0.0          |
| 网关     | Spring Cloud Gateway (WebFlux)           |
| RPC      | Apache Dubbo                             |
| 注册配置 | Nacos Server 3.2.1                       |
| ORM      | MyBatis-Plus                             |
| 数据库   | MySQL                                    |
| 缓存     | Redis                                    |
| 消息队列 | RocketMQ                                 |
| 流控     | Sentinel                                 |
| 任务调度 | XXL-Job                                  |

## 开发约定

保留微服务与 CQRS/DDD 分层，业务模块使用 client、adapter、application、domain、infrastructure、start 分层。
认证仅依赖系统用户服务；用户初始化信息包含用户、角色和权限。

---

## 四、核心业务能力

| 模块           | 功能                              |
|----------------|-----------------------------------|
| **认证中心**   | 登录/登出、注册、Token 刷新与校验 |
| **用户管理**   | 系统用户、角色、权限分配          |
| **菜单管理**   | 菜单树、路由配置                  |
| **组织架构**   | 部门管理、岗位管理                |
| **字典管理**   | 字典类型、字典数据                |
| **参数配置**   | 系统参数动态配置                  |
| **操作审计**   | 操作日志、登录日志                |
| **通知公告**   | 通知发布与管理                    |
| **第三方对接** | 通用 HTTP 调用示例                |
| **开放平台**   | 对外 API                          |

## 交易发布与资金核对

- 先安装新版 lemnt-common，使用 Maven 的 prod 配置构建 lemnt-server。9 个应用均需注入 NACOS_HOST、NACOS_USERNAME 和 NACOS_PASSWORD，默认端口 8848。生产配置与注册只使用 prod 命名空间，必须提供公共及各服务配置，不导入仓库的开发环境快照。禁用 payment.sandbox.enabled。
- 停止旧订单服务写入并备份。按实际库版本和迁移记录检查 [提现与结算升级](sql/upgrade/migrate_withdraw_request_and_settlement_retry.sql) 是否已应用，不得重跑。商城本次一致性修复的商品、会员、营销、订单与支付升级请统一查看 [存量升级顺序与验收](sql/upgrade/README-commerce-audit-20261230.md)。空库使用各服务最终初始化 SQL，不叠加存量迁移。旧客户端无 requestNo 的提现申请会被拒绝。
- 在上述基线后，CRMEB 对标第二轮的商品参数、订单及退款查询索引见 [升级手册](sql/upgrade/README-crmeb-parity-20261230.md)。
- 深度后端对标新增默认地址、收藏关系、砍价活动唯一约束及订单支付快照；按 [后端对标升级手册](sql/upgrade/README-crmeb-backend-20261231.md) 核对数据库基线与跨服务部署顺序。
- 后续补齐失败团售后、活动赠券补偿、共享素材和客服分页/重放回执，新增三库五迁移及两个调度器；按 [闭环升级手册](sql/upgrade/README-crmeb-closure-20261231.md) 停旧写入并完成协同上线。
- 在 XXL-JOB 配置 orderUnfreeze、orderRecovery、orderEffectRecovery、orderCloseExpired、payRetry、paySyncPayments、paySyncRefunds、payExpirePayments，开启失败通知并确认执行器心跳。建议每分钟调度，避免同任务重叠。佣金失败逐条退避，首次 1 分钟，上限 60 分钟。调度失败时按业务编号核实，禁止直接修改余额和流水。
- 在能读取同一 MySQL 8 实例中 lemnt_order、lemnt_pay 以及 lemnt_product.product_stock_reservation 的审计机上，用只读账号定期执行 `./ops/reconcile.sh --login-path=lemnt-audit`。部署前以该账号核验三个库所需表的 SELECT 权限（商品库只需上述库存流水表，无需写权限）。全量扫描宜放在低峰期或一致的只读副本。退出码 0 表示无差异，1 表示查询失败，2 表示发现差异。调度器应对所有非零退出告警，标准错误输出包含差异类型和业务编号。超过 10 分钟仍未完成的异步任务需要复查。期初余额需有对应流水。脚本只检查内部账务，外部渠道仍需核对渠道账单。
- 本地联调若通知地址配置为 127.0.0.1:19191，先运行 `python3 lemnt-pay/tools/pay_notify_receiver.py`。该接收器只用于本机开发。测试钱包时不要批量执行可能访问外部渠道的查单任务。

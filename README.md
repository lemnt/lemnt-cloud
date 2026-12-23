# lemnt-cloud

基于 Spring Cloud 的通用微服务开发框架，保留 CQRS/DDD 分层，提供统一网关、认证、系统管理及公共组件，作为业务系统的开发底座。

仓库包含 Java 后端、React 管理前端和微信原生小程序。第三方 SDK 仅保留一个通用 HTTP 调用示例。

## 技术栈

以下框架版本来自依赖管理文件，Nacos Server 版本为项目约定的运行环境版本。

| 技术 | 版本 / 用途 |
| --- | --- |
| 前端 | React 19、TypeScript、Vite 8、Ant Design 6、Pro Components |
| 前端运行环境 | Node.js >=22.13.0 且 <23、Yarn 1.22.22 |
| Java | 17，构建规则限定 Java 17 |
| Spring Boot | 4.1.4 |
| Spring Cloud | 2025.1.6 |
| Spring Cloud Alibaba | 2025.1.0.0 |
| Nacos Server | 3.2.1，服务注册与配置管理 |
| Apache Dubbo | 3.3.8，服务间 RPC |
| MyBatis-Plus | 3.5.19 |
| MySQL / Redis | 数据存储与会话、缓存 |
| Spring Cloud Gateway | WebFlux 网关 |
| 其他组件 | Sentinel、消息队列、MinIO、XXL-Job 等，按实际模块配置准备 |

## 基础能力

- 统一网关、验证码、令牌校验和请求过滤。
- 登录、登出、令牌刷新及 Redis 会话管理。
- 用户、角色、菜单及接口权限管理。
- 部门、岗位和数据权限。
- 字典、系统参数、通知公告、操作日志和登录日志。
- 文件上传、Excel、缓存、消息和第三方调用等组件支持。

上述为代码提供的能力，完整使用仍需配置中间件，并进行实际联调。

## 项目架构

### 工程结构

```text
lemnt-cloud
├── lemnt-ui                    React 管理前端
├── lemnt-miniapp               微信原生会员端
├── lemnt-dependencies          统一依赖版本、构建插件和环境配置
├── lemnt-common                通用组件
│   ├── lemnt-common-core        基础工具与通用常量
│   ├── lemnt-common-security    认证、令牌和权限支持
│   ├── lemnt-common-datascope   数据权限
│   ├── lemnt-common-mybatis     持久化支持
│   ├── lemnt-common-dubbo       RPC 支持
│   └── ...                     Redis、日志、文件、消息等组件
└── lemnt-server                服务聚合工程
    ├── lemnt-gateway           网关
    ├── lemnt-auth              认证中心
    ├── lemnt-system            系统管理
    ├── lemnt-member            会员与积分账户
    ├── lemnt-product           商品与库存
    ├── lemnt-promotion         活动、优惠券与营销
    ├── lemnt-order             购物车、结算、订单、售后与履约
    ├── lemnt-pay               支付、退款与钱包
    ├── lemnt-open              开放接口示例
    ├── lemnt-third-sdk
    │   └── demo-sdk            Java HTTP Client 调用示例
    ├── sql
    │   ├── lemnt_system.sql    系统库初始化脚本
    │   └── nacos              Nacos 配置导出包
    └── AGENTS.md               项目开发规范
```

### 服务划分

网关负责统一鉴权与路由，其余服务按业务域独立部署，通过 Dubbo 提供跨服务契约，配置与注册统一由 Nacos 管理。

| 服务 | 端口 | 职责 |
| --- | --- | --- |
| lemnt-gateway | 8080 | 网关，统一鉴权、限流与路由转发 |
| lemnt-system | 9100 | 用户、角色、菜单、字典、参数与审计 |
| lemnt-auth | 9200 | 登录、登出、令牌签发与刷新 |
| lemnt-member | 9110 | 会员、积分与账户 |
| lemnt-product | 9140 | 商品、库存与评价 |
| lemnt-promotion | 9150 | 活动、优惠券与营销 |
| lemnt-order | 9160 | 购物车、结算、订单、售后与履约 |
| lemnt-pay | 9170 | 支付、退款、钱包与充值 |
| lemnt-open | 9300 | 开放接口示例 |

### 分层与调用链

业务模块按职责拆分，`client` 按跨服务调用需要提供；认证和开放平台目前没有独立的 `client` 模块。

| 分层 | 职责 |
| --- | --- |
| client | Dubbo 接口及跨服务 DTO、Bo |
| adapter | HTTP Controller、Req/Res 与边界转换 |
| application | Cmd/Qry、Executor、应用编排及 Dubbo 服务实现 |
| domain | 领域模型、领域服务和 Gateway 接口 |
| infrastructure | Gateway 实现、持久化、缓存及远程调用 |
| start | 服务启动与组件装配 |

调用链为 `Controller → Executor → Domain Gateway → GatewayImpl`。`application` 与 `infrastructure` 都依赖 `domain`，两者不互相依赖。

### 公共组件装配约定

业务服务的 `@SpringBootApplication` 只扫描自身包，`lemnt-common` 的 Bean 必须靠自动配置注册，因此各组件模块遵循同一套装配规则：

- `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` 只登记自动配置入口，每个模块一个；普通 Bean 不能再直接写入该文件。
- 自动配置入口使用 `@AutoConfiguration`（需要顺序时写 `before` / `after`），不使用 `@Configuration` 或 `@AutoConfigureBefore`；业务 Bean 由入口通过 `@Import` 引入。
- 配置类统一放在 `config` 包；`@ConfigurationProperties` 单独成类（如 [MinioProperties](lemnt-common/lemnt-common-oss/src/main/java/com/lemnt/common/oss/config/MinioProperties.java)），由入口通过 `@EnableConfigurationProperties` 注册。
- 可选能力用 `@ConditionalOnClass` / `@ConditionalOnProperty` 保护，未配置时不装配，例如 MQ 只在 `rocketmq.producer.endpoints` 存在时生效。
- 依赖作用域：直接使用 `@AutoConfiguration` 的模块显式声明 `spring-boot-autoconfigure`；容器提供的 `jakarta.servlet-api` 使用 `provided`；可选依赖标记 `optional` 并配合条件注解。

参考实现：[RedisConfig](lemnt-common/lemnt-common-redis/src/main/java/com/lemnt/common/redis/config/RedisConfig.java)、[MinioConfig](lemnt-common/lemnt-common-oss/src/main/java/com/lemnt/common/oss/config/MinioConfig.java)、[LogAutoConfiguration](lemnt-common/lemnt-common-log/src/main/java/com/lemnt/common/log/config/LogAutoConfiguration.java)。

各端代码规范见[后端规范](lemnt-server/AGENTS.md)、[管理端规范](lemnt-ui/AGENTS.md)、[小程序规范](lemnt-miniapp/AGENTS.md)。

## 运行与部署

### 环境准备

安装 JDK 17、Maven 3.x，并准备 Nacos Server 3.2.1、MySQL 和 Redis。其他中间件是否需要启动，取决于 Nacos 配置与所启用组件。

Nacos 3.x 默认使用 `8080` 作为控制台端口，`8848` 作为服务主端口，`9848` 作为客户端 gRPC 端口。应用配置 `NACOS_PORT=8848`，并确保应用能够访问 gRPC 端口。控制台与本项目网关都默认使用 8080，同机部署时需要调整其中一个监听或映射端口。参见 [Nacos 官方部署说明](https://www.nacos.io/docs/latest/manual/admin/deployment/deployment-best-practices/)。

### 初始化数据库

创建独立的系统数据库，并在该数据库中导入 [lemnt_system.sql](lemnt-server/sql/lemnt_system.sql)。**脚本包含 `DROP TABLE`，只应用于新建或确认可以重建的数据库，不能直接用于已有业务库升级。**

member、product、promotion、order、pay 各有一个空库初始化文件，路径为 `lemnt-server/lemnt-{服务}/sql/lemnt_{服务}.sql`，只含最终建表及必要基础数据，不用于旧库升级。`lemnt-server/sql` 下带日期的 V 脚本仅作历史升级记录保留。

### 导入 Nacos 配置

配置包位于 [nacos_config_export.zip](lemnt-server/sql/nacos/nacos_config_export.zip)，当前默认使用 `dev` 命名空间 ID 和 `DEFAULT_GROUP`。导入前检查并替换数据库、Redis、文件存储、消息服务等环境地址及凭据。

| Data ID | 用途 |
| --- | --- |
| `lemnt-common.yaml` | 公共配置 |
| `lemnt-system.yaml` | 系统管理配置 |
| `lemnt-auth.yaml` | 认证配置 |
| `lemnt-gateway.yaml` | 网关路由等配置 |
| `sentinel-lemnt-gateway` | 网关流控规则 |

四个拆分服务（product、promotion、order、pay）的业务配置直接维护在 Nacos，仓库不提供模板，导出包也不含这四个服务的配置；订单服务依赖 RocketMQ 5 Proxy，交易调度使用 XXL-JOB。网关内置的 313 端点映射已实现，在线切流尚未执行，旧服务尚在运行时不能直接启用新写入方。

本地应用读取的环境变量：

| 变量 | 说明 |
| --- | --- |
| `NACOS_HOST` | Nacos 地址；本地运行时建议明确设置为 `127.0.0.1` |
| `NACOS_PORT` | 服务主端口，默认 `8848` |
| `NACOS_USERNAME` | Nacos 用户名 |
| `NACOS_PASSWORD` | Nacos 密码 |
| `SECURITY_TOKEN_SECRET` | JWT 签名密钥，UTF-8 编码至少 64 字节 |
| `GATEWAY_CORS_ALLOWED_ORIGINS` | 网关允许的前端跨域来源，多个来源用英文逗号分隔；默认不允许跨域 |

认证服务与网关必须使用相同 JWT 密钥，缺失或长度不足会导致相关服务启动失败；也可通过 `security.token.secret` 提供。项目不读取 `.env` 文件，请勿将实际密钥提交到仓库。

登录会话有效期统一为 30 天（2592000 秒），Redis TTL 与登录响应 `expiresIn` 均使用秒；剩余不超过 120 分钟（7200 秒）时续期至 30 天。JWT 不设置固定 `exp`，会话删除或过期即失效。`loginTime` / `expireTime` 为 Unix 毫秒时间戳。

前端直接跨域访问网关时设置 `GATEWAY_CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`，生产替换为实际前端来源（不含路径）；允许携带凭据，不允许 `*`。使用 Vite 代理或同源反向代理时无需开启跨域。

### 构建与启动

仓库根目录不提供聚合 `pom.xml`，按顺序执行：

```bash
mvn -f lemnt-dependencies/pom.xml clean install -DskipTests
mvn -f lemnt-common/pom.xml clean install -DskipTests
mvn -f lemnt-server/pom.xml clean package -DskipTests
```

构建单个服务及其工程内依赖：`mvn -f lemnt-server/pom.xml -pl lemnt-system/lemnt-system-start -am package -DskipTests`。默认环境为 `dev`，另有 `test`、`uat`、`prod`（`-Ptest` 等），同时作用于 Spring Profile 与 Nacos 命名空间。

```bash
java -jar lemnt-server/lemnt-system/lemnt-system-start/target/lemnt-system-start.jar
java -jar lemnt-server/lemnt-auth/lemnt-auth-start/target/lemnt-auth-start.jar
java -jar lemnt-server/lemnt-gateway/target/lemnt-gateway.jar
```

每条命令会持续运行，需独立终端或进程管理工具；开放接口示例按需启动 `lemnt-open-start.jar`。启动后核对日志与 Nacos 注册状态，确认服务处于同一命名空间。商城/交易的 313 个端点由[内置路由源](lemnt-server/lemnt-gateway/src/main/resources/commerce-gateway-routes.yaml)按方法和路径转发到四个新服务，部署前核对路由源文件，不要在 Nacos 重复导入同一清单。

### 前端

前端工程位于 [lemnt-ui](lemnt-ui)，独立使用 yarn 构建，不参与 Maven 聚合。

```bash
cd lemnt-ui
yarn install --frozen-lockfile
yarn dev
```

开发地址默认 `http://localhost:5173`，`.env.development` 使用 `VITE_APP_BASE_API=/dev-api` 并转发到 `http://localhost:8080`。生产接口前缀为 `/prod-api`，需由部署层反向代理至网关并移除前缀，静态站点还需配置路由回退到 `index.html`。`VITE_*` 变量会暴露给浏览器，不应存放密钥。

### Docker

服务 Dockerfile 统一使用 `eclipse-temurin:17-jre`。先完成 Maven 打包，再在根目录构建：

```bash
docker build -t lemnt-gateway:local lemnt-server/lemnt-gateway
docker build -t lemnt-auth:local lemnt-server/lemnt-auth
```

运行容器时仍需传入环境配置，并确保容器可以访问 Nacos 和其他中间件；容器内的 `127.0.0.1` 指向容器自身。仓库未提供 Docker Compose 一键部署。

### 测试与验证

后端不保留 JUnit 测试类，验证方式为本地启动服务后按接口链路调用并断言响应、落库结果与跨服务行为；脚本临时生成、不写入仓库。前端各命令：

```bash
cd lemnt-ui
yarn typecheck
yarn lint
yarn format:check
yarn test
yarn build
```

构建与测试结果以本地执行输出为准，仓库不保留过程档案；文件上传测试会开启本地测试端口。SQL 注释与格式要求见[后端规范](lemnt-server/AGENTS.md)。打包成功不代表已完成真实部署验收：Nacos 连接、数据库、中间件、登录与接口权限仍需在目标环境验证。

## 开发与贡献

开发前阅读[后端规范](lemnt-server/AGENTS.md)，保持微服务与 CQRS/DDD 分层。新增 SDK 可参考 [demo-sdk](lemnt-server/lemnt-third-sdk/demo-sdk/README.md)。提交变更前检查构建、相关验证及 `git diff --check`，不要提交构建产物、本地配置或凭据。

许可证见 [LICENSE](LICENSE)，保留已有版权声明。

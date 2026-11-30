# lemnt-cloud

通用微服务框架后端项目。基于 Spring Cloud 微服务架构，使用 CQRS+DDD 六层分包模式。

> 本文件是后端规范的 **唯一来源**。仓库根 `CLAUDE.md` 以导入方式引用本文件，不复制任何条款；规范变更只改这里。

---

## 模块结构

```
lemnt-server
├── lemnt-gateway         网关模块 [8080]
├── lemnt-auth            认证中心 [9200]
│   ├── lemnt-auth-client           跨服务契约（MemberSessionClient，包名 com.lemnt.auth.api）
│   ├── lemnt-auth-adapter / application / domain / infrastructure / start
├── lemnt-system          系统管理 [9100]
│   ├── lemnt-system-client         Dubbo 接口定义（DTO/Bo，包名仍为 com.lemnt.system.api）
│   ├── lemnt-system-adapter        Web Controller 层
│   ├── lemnt-system-application    应用层（CQRS）
│   ├── lemnt-system-domain         领域层
│   ├── lemnt-system-infrastructure 基础设施层
│   └── lemnt-system-start          启动引导
├── lemnt-member          会员、积分与账户 [9110]
│   └── client / adapter / application / domain / infrastructure / start
├── lemnt-product         商品、库存与评价 [9140]
│   └── client / adapter / application / domain / infrastructure / start
├── lemnt-promotion       活动、优惠券与营销 [9150]
│   └── client / adapter / application / domain / infrastructure / start
├── lemnt-order           购物车、结算、订单、售后、履约与分佣 [9160]
│   └── client / adapter / application / domain / infrastructure / start
├── lemnt-pay             支付、退款、钱包与充值 [9170]
│   └── client / adapter / application / domain / infrastructure / start
├── lemnt-open            开放平台 [9300]
│   └── ...（无 client 模块）
└── lemnt-third-sdk       第三方 SDK
    ├── demo-sdk           HTTP 调用示例
    └── wechatpay-sdk      微信支付 SDK
```

旧mall/trade源码与模块已删除；新业务只依赖所属领域与其他上下文Client。源码配置与切流边界见[配置与切流准备](../docs/module-split-cutover.md)。

member/promotion/order/pay 的端口支持 `MEMBER_PORT`、`PROMOTION_PORT`、`ORDER_PORT`、`PAY_PORT` 环境变量覆盖，
默认值即上述端口；gateway、auth、system、product、open 为固定端口。

**注意：** 接口定义模块统一命名为 `xxx-client`，不是 `xxx-api`。client 模块 **按需创建**——服务确实对外提供跨服务
RPC 契约时才建，无外部消费者的服务不建（当前仅 `lemnt-open` 没有 client）。`lemnt-auth`、`lemnt-system` 与五个
商城模块均有 client 模块。

**Dubbo 服务实现位置：** `@DubboService` 实现类放在 **application 层** 的 `application/dubbo/` 包下，不在 infrastructure
层。

---

## 技术栈

Spring Boot 4.1.0 + Spring Cloud 2025.1.2 + Spring Cloud Alibaba 2025.1.0.0 +
Spring Cloud Gateway (WebFlux) + Apache Dubbo + Nacos + MyBatis-Plus + MySQL + Redis +
RabbitMQ/RocketMQ + Sentinel + XXL-Job

---

## CQRS 架构规范（核心）

### 当前基准与存量代码

- `lemnt-system` 是新增业务模块的主要代码风格基准：Adapter、Cmd、Qry 以及适合不可变表达的值对象优先使用 Java `record`
- `lemnt-auth`、`lemnt-open` 以及 `lemnt-system` 的 Adapter Req/Res、Application Cmd/Qry 已按相同方向使用 `record`
- `lemnt-system` 的 DTO 等需要框架映射或可变组装的对象仍保留普通类；不做与需求无关的机械迁移
- 新增功能不得因为存量代码存在而继续复制已经废弃的分层方式

### 应用层分层

```
lemnt-{module}-application/{domain}/
  cmd/         命令对象（写操作入参）
  qry/         查询对象（读操作入参）
  dto/         应用层输出对象
  executor/    执行器（业务逻辑）
  service/     跨 Executor 复用的应用编排（按需）
```

### 命令（Command）

Cmd 是 Application 层写操作的输入契约，由 Adapter 层的 Req 转换得到，不直接作为 HTTP 请求体。

**命名：** `{聚合}{动词}Cmd`（ **聚合在前**）

```java
// Application 层命令：不可变数据载体，不放 HTTP、Swagger 或校验注解
public record AdSlotAddCmd(
        String adSlotName,
        Integer adSlotType,
        Integer width,
        Integer height,
        String remark
) implements Serializable {
}
```

**执行器命名：** `{聚合}{动词}CmdExe`

```java
// 执行器
executor/ConfigAddCmdExe.java                 // 新增配置
executor/AdvertiserUpdateCmdExe.java          // 修改广告主
executor/AdvertiserDeleteCmdExe.java          // 删除广告主
executor/AdSlotBatchUpdateStatusCmdExe.java   // 批量更新广告位状态
```

**规范：**

- 新增 Cmd 优先使用 `record`，仅包含应用执行所需字段
- Cmd 不添加 `@Schema`、`@NotBlank`、`@Size` 等 HTTP/文档/Bean Validation 注解；这些注解属于 Adapter 的 Req
- Executor 只接收 Cmd，不接收 DO/Bo
- Cmd 不含业务逻辑，纯数据容器
- 操作方法统一使用 `execute`
- **单字段入参可不封装 Cmd**：如按 ID 删除，Executor 可直接 `execute(Long id)`，无需包装为 `DeleteXxxCmd`

### 查询（Query）

Qry 是 Application 层读操作的输入契约，由 Adapter 层的 Req 转换得到，不直接承载 HTTP 参数绑定。

**命名：** `{查询对象}{查询类型}Qry`

```java
public record AdSlotPageQry(
        String adSlotName,
        Integer adSlotType,
        Integer status,
        Integer pageNum,
        Integer pageSize
) implements Serializable {
}
```

**执行器命名：** `{聚合}{查询类型}QueryExe`

```java
// 执行器
executor/ConfigPageQueryExe.java      // 分页查询配置
executor/ConfigDetailQueryExe.java    // 查询单个配置
executor/DeptListQueryExe.java        // 查询部门列表
executor/DeptTreeQueryExe.java        // 查询部门树
executor/AdSlotEnableListQueryExe.java // 查询启用的广告位列表
```

**查询类型：**

| 查询类型 | 用途     | Qry 示例           | 返回                    |
|----------|----------|--------------------|-------------------------|
| `Page`   | 分页查询 | `ConfigPageQry`    | `PageResult<ConfigDTO>` |
| `Detail` | 单个详情 | 单个 ID 可直接传参 | `ConfigDTO`             |
| `List`   | 列表查询 | `DeptListQry`      | `List<DeptDTO>`         |
| `Tree`   | 树结构   | `DeptTreeQry`      | `List<TreeSelect>`      |

`PageResult` 位于 `lemnt-common-domain`（`com.lemnt.common.domain.model.PageResult`）。

**规范：**

- Qry 命名 = `{聚合}{查询类型}Qry`， **不加动词前缀**（如 `Select`、`Get`）
- 新增 Qry 优先使用 `record`，只包含查询参数，不含业务逻辑和 Adapter 注解
- Executor 接收 Qry， **返回 DTO**（应用层输出对象是 `DTO`，不是 `Vo`）
- 分页 Qry 直接包含 `pageNum`/`pageSize` 字段，不继承公共分页对象

### 执行器（Executor）规范

```java
@Component
@RequiredArgsConstructor
public class ConfigAddCmdExe {

    private final ConfigGateway configGateway;

    // 主执行方法
    public Boolean execute(ConfigAddCmd cmd) {
        // 1. 参数校验 / 业务校验
        // 2. Cmd → Entity 转换
        // 3. 调用 Gateway 持久化
        // 4. 返回结果
    }

    // Cmd → Entity 转换（私有方法，不对外暴露）
    private Config toEntity(ConfigAddCmd cmd) { ... }
}
```

**依赖原则：**

- Executor 可注入 Domain 层 Gateway、Domain Service，以及 Application 层的校验器/编排服务
- Executor 不得直接依赖 Infrastructure 层的任何组件
- 远程调用（Dubbo）、缓存（Redis）、消息队列（MQ）等基础设施，全部 **封装在 GatewayImpl 中**，Gateway 接口返回领域模型结果，Executor
  不感知实现细节
- 写操作通常返回 `Boolean`，需要回传数据时返回 DTO 或明确的应用结果对象；不得返回 Entity 或 DO

---

## Controller 层规范

### 职责

Controller 只负责：

1. 接收并校验 Adapter 层 `Req`
2. 通过 `ReqConverter` 转换为 Application 层 `Cmd/Qry`
3. 调用 Executor 执行
4. 通过 `ResConverter` 将 DTO 转换为 `Res`，再包装为 `R`

```java
@PostMapping
public R<Boolean> add(@Validated @RequestBody AdSlotAddReq req) {
    return R.ok(adSlotAddCmdExe.execute(AdSlotReqConverter.toAddCmd(req)));
}

@GetMapping("/{adSlotId}")
public R<AdSlotRes> detail(@PathVariable Long adSlotId) {
    return R.ok(AdSlotResConverter.toRes(adSlotDetailQueryExe.execute(adSlotId)));
}
```

**说明：**

- Controller 不接收 Cmd/Qry、Bo、DTO、Entity 或 DO；HTTP 入参统一使用 Req，简单路径参数和 ID 集合可直接接收
- Req → Cmd/Qry 使用 `{聚合}ReqConverter`，DTO → Res 使用 `{聚合}ResConverter`
- 金额元/分换算、JSON 字符串/集合转换等边界格式转换放在 Adapter Converter，不放在 Controller 或 Executor
- Bo/跨服务 DTO 只用于 Dubbo 契约

### Req/Res 与 Swagger 规范

- 新增 Req/Res 优先使用 `record` 并实现 `Serializable`
- 每个 Req/Res 类型必须添加类级 `@Schema(description = "...")`；对需要固定模型名的类型可同时指定 `name`
- Req/Res 的每个对外字段或 record component 必须添加 `@Schema(description = "...")`；枚举值、单位、格式不直观时在描述中写清，并按需提供
  `example`
- Bean Validation 注解只放在 Req：如 `@NotNull`、`@NotBlank`、`@NotEmpty`、`@Size`
- Controller 必须使用 `@Tag`，公开接口方法必须使用 `@Operation`
- Application 的 Cmd/Qry/DTO、Domain 模型、Infrastructure DO 不添加 Swagger 注解

```java
@Schema(description = "广告位新增请求")
public record AdSlotAddReq(
        @Schema(description = "广告位名称", example = "首页横幅")
        @NotBlank(message = "广告位名称不能为空")
        String adSlotName,
        @Schema(description = "广告位类型")
        @NotNull(message = "广告位类型不能为空")
        Integer adSlotType
) implements Serializable {
}
```

### 每层对象职责

| 层                             | 入参          | 出参         | 转换方式                                    |
|--------------------------------|---------------|--------------|---------------------------------------------|
| **Adapter**（HTTP）            | `Req`         | `Res`        | ReqConverter / ResConverter                 |
| **Application**（CQRS）        | `Cmd` / `Qry` | `DTO`        | Executor 输入输出契约                       |
| **Domain**（领域）             | Domain Model  | Domain Model | 领域行为与契约，无 Web/持久化注解           |
| **Infrastructure**（基础设施） | Domain Model  | Domain Model | 内部使用 DO/第三方对象，通过 Converter 隔离 |
| **Client / Dubbo**             | `Bo`          | `DTO`        | 跨服务 RPC 契约，独立设计                   |

**绑定规则：**

```text
HTTP Req → Cmd/Qry → Executor → DTO → HTTP Res
Application → Domain → Cmd/DTO ↔ Domain Model 按需转换
Domain ↔ Infrastructure → Domain Model ↔ DO/第三方对象
Dubbo 接口 → Bo/DTO 独立设计
```

**禁止：**

- Adapter 层直接使用 DO、Entity
- Application 层直接使用 DO；普通 Executor 不得以 Dubbo Bo 作为业务输入
- Domain 层依赖 MyBatis-Plus 或其他框架注解
- Infrastructure 的 DO 被上层直接返回（必须通过 Converter 转换为 Domain Model，再由 Application 输出 DTO）

### 命名

Java类型统一使用显式import和短名，包括`Map<Long, Integer>`、`implements Serializable`
及静态工具调用。不在代码表达式中书写类型包路径；字符串、反射类名和XML映射中的真实包名仍需保留。

| 类型           | 规则                                        | 示例                 | 所属模块                        |
|----------------|---------------------------------------------|----------------------|---------------------------------|
| Controller     | `{聚合}Controller`                          | `RoleController`     | adapter                         |
| HTTP 请求      | `{聚合}{动词}Req`                           | `AdSlotAddReq`       | adapter                         |
| HTTP 响应      | `{聚合}Res`                                 | `AdSlotRes`          | adapter                         |
| Req/Res 转换器 | `{聚合}ReqConverter` / `{聚合}ResConverter` | `AdSlotReqConverter` | adapter                         |
| 命令对象       | `{聚合}{动词}Cmd`                           | `ConfigAddCmd`       | application                     |
| 查询对象       | `{聚合}{查询类型}Qry`                       | `ConfigPageQry`      | application                     |
| 传输对象       | `{聚合}DTO`                                 | `ConfigDTO`          | application（`{domain}/dto/`）  |
| 命令执行器     | `{聚合}{动词}CmdExe`                        | `ConfigAddCmdExe`    | application                     |
| 查询执行器     | `{聚合}{查询类型}QueryExe`                  | `ConfigPageQueryExe` | application                     |
| 领域实体       | `{聚合}`                                    | `Config`             | domain                          |
| 数据对象       | `{聚合}DO`                                  | `ConfigDO`           | infrastructure                  |
| Dubbo 接口     | `{能力}Client`；system保留旧Remote*Service  | `TradeOrderClient`   | `-client` 模块；已有api包名兼容 |
| Dubbo 出参     | `{聚合}DTO`                                 | `UserInfoDTO`        | `-client` 模块                  |
| Dubbo 入参     | `{聚合}Bo`                                  | `UserBo`             | `-client` 模块                  |

**命名要点（易错）：**

- 命令与执行器一律 **聚合在前、动词在后**：`ConfigAddCmd`，不是 `CreateConfigCmd`
- 查询执行器是 **`QueryExe`**，不是 `QryExe`（查询对象才是 `Qry`）
- HTTP 响应是 **`Res`**，不是 `Resp`
- 应用层输出对象统一使用 **`DTO`**；`lemnt-open` 的 `IndexVo` 是存量命名，新代码不新增 `Vo`
- 跨服务 Dubbo 接口按 **能力命名**，用 `{能力}Client`（如 `TradeOrderClient`、`MemberSessionClient`），包名
  `com.lemnt.{module}.client`；仅 `lemnt-system` 保留存量 `Remote{聚合}Service` + `com.lemnt.system.api`，
  `lemnt-auth` 为 `*Client` + `com.lemnt.auth.api`， **新增接口不再采用 `Remote*Service`**
- 新增 Req/Res/Cmd/Qry 等纯数据载体优先使用 `record`；DTO、Entity、DO 是否使用普通类由可变性和映射需求决定

---

## MyBatis Plus 持久化规范

- Mapper 按数据库表继承 `BaseMapper<DO>`；已有的插入、按主键查询、更新、删除方法直接复用，不再新增同义方法或默认包装方法。
- 普通条件查询、分页及更新在 GatewayImpl 中使用 Lambda 条件构造器；支持的字段增减使用 `setIncrBy` / `setDecrBy`
  ，保留原有状态和并发约束。
- 多表关联、复杂限额条件、数据库函数、原子 upsert 等无法清晰使用 Lambda 表达的操作放在 Mapper XML；不在 Java 注解或字符串常量中编写
  SQL，也不通过 `apply` / `setSql` 拼接复杂 SQL。
- 带行锁的查询在 XML 显式设置useCache="false"及flushCache="true"，避免用缓存结果代替实际加锁；同事务重复锁也必须执行SQL。
- Mapper不放default方法和private条件构造器；条件在对应GatewayImpl复用，数据库特定操作保持XML。
- XML 沿用 `src/main/resources/mapper/` 根目录，兼容现有配置扫描路径；联合主键使用完整 Lambda 条件，不为使用按 ID 方法虚构主键。
- 使用 MyBatis Plus，不引入 JPA、EntityManager 或 JpaRepository。

---

## 领域层规范

### 分层依赖

```
Controller → Executor(Cmd/Qry) → Gateway(domain 接口) → GatewayImpl(infrastructure 实现)
```

- **Controller**（adapter 层）：接收请求，组装 Cmd/Qry，调用 Executor
- **Executor**（application 层）：业务编排，依赖 Domain Gateway/Service 或 Application 内部协作者
- **Gateway 接口**（domain 层）：定义领域契约
- **GatewayImpl**（infrastructure 层）：实现持久化、缓存、RPC 等基础设施逻辑
- **Entity**（domain 层）：纯领域对象，不依赖任何框架

**核心约束：** 箭头方向不能反向。application 层不能直接引入 infrastructure 层的任何类（RedisTemplate、Mapper、MQ 等）。

### Domain Model 规范

```java
@Data
@Accessors(chain = true)
public class Config implements Serializable {
    @Serial
    private static final long serialVersionUID = 1L;

    private Long configId;
    private String configName;
    private String configKey;
    // ...
}
```

- 领域模型位于 `domain/{domain}/model`；`lemnt-auth` 现有 `entity` 包属于存量结构
- 聚合根、需要状态变化或承载领域行为的实体使用普通类；不可变且按值比较的值对象优先使用 `record`
- Domain Model 只包含领域字段和领域行为，不含 HTTP、Swagger、Jackson、持久化注解；除Lombok外仅依赖JDK及项目领域/契约
- 不使用 `@TableName`、`@TableId` 等 MyBatis-Plus 注解，这些注解只放在 Infrastructure DO
- `LoginUser` 是会话状态模型，登录时间、过期时间、Token 等字段需要刷新，因此保留可变类
- `UserInfo` 承载 `isDisabled`、`verifyPassword` 等领域行为，因此保留领域类
- `UserInfoRole` 语义上是值对象，但当前 MapStruct 映射依赖 setter；在映射链整体调整前保留类，不做单文件机械迁移

### Domain Service 规范

- Domain Service 只承载需要 Entity 或 Gateway 协作的领域规则，保持纯 Java，不使用 Spring 注解
- 需要注入的 Domain Service 由 application 层的 `configuration` 包通过 `@Bean` 注册
- 菜单树、部门树、前端路由等查询结果编排属于 application 层，不放在 domain 层

---

## 包命名规范

### Java 包

```
com.lemnt.{module}.client                  // 跨服务 Dubbo 接口（{能力}Client）；system/auth 存量为 api 包
com.lemnt.{module}.client.bo               // Dubbo 入参 Bo
com.lemnt.{module}.client.dto              // Dubbo 出参 DTO
com.lemnt.{module}.client.event            // 跨上下文事件契约
com.lemnt.{module}.application.{domain}.cmd       // 命令对象
com.lemnt.{module}.application.{domain}.qry       // 查询对象
com.lemnt.{module}.application.{domain}.executor  // 执行器
com.lemnt.{module}.application.{domain}.service   // 查询结果编排等应用服务
com.lemnt.{module}.application.dubbo       // @DubboService 实现（不按 domain 分包）
com.lemnt.{module}.adapter.web.{domain}            // Controller
com.lemnt.{module}.adapter.web.{domain}.req        // HTTP 请求对象
com.lemnt.{module}.adapter.web.{domain}.res        // HTTP 响应对象
com.lemnt.{module}.adapter.web.{domain}.converter  // HTTP 边界转换器
com.lemnt.{module}.domain.{domain}.model           // 领域模型（当前推荐）
com.lemnt.{module}.domain.{domain}.gateway         // 领域 Gateway 接口
com.lemnt.{module}.domain.{domain}.service         // 纯 Java Domain Service
com.lemnt.{module}.infrastructure.{domain}.dataobject // DO
com.lemnt.{module}.infrastructure.{domain}.mapper     // MyBatis-Plus Mapper
com.lemnt.{module}.infrastructure.{domain}.gateway    // Gateway 实现
com.lemnt.{module}.infrastructure.{domain}.converter  // DO/远程 DTO 与领域模型转换
```

Controller 当前直接放在 `adapter.web.{domain}` 包下，不额外创建 `controller` 子包。`lemnt-auth` 的
`adapter.web.auth.controller` 是存量目录，修改时保持局部一致即可。

### 文件命名

| 模式                       | 示例                         |
|----------------------------|------------------------------|
| `{聚合}{动词}CmdExe`       | `ConfigAddCmdExe`            |
| `{聚合}{查询类型}QueryExe` | `ConfigPageQueryExe`         |
| `{聚合}{动词}Cmd`          | `ConfigAddCmd`               |
| `{聚合}{查询类型}Qry`      | `ConfigPageQry`              |
| `{聚合}DTO`                | `ConfigDTO`                  |
| `{聚合}Res` / `{聚合}Req`  | `AdSlotRes` / `AdSlotAddReq` |

---

## POM 规范

### 模块依赖链

依赖是 **树状**的，不是一条线性链。`application` 与 `infrastructure` 是兄弟，两者都依赖 `domain`，彼此 **不互相依赖**。

```
                        start
                       ╱     ╲
                adapter       infrastructure
                   │               │
             application           │
                    ╲             ╱
                     ╲           ╱
                       domain
                          │
                        client
```

以 lemnt-system 为例的实际依赖：

| 模块                          | 依赖的内部模块                                                              |
|-------------------------------|-----------------------------------------------------------------------------|
| `lemnt-system-client`         | 无（仅 `lemnt-common-client`）                                              |
| `lemnt-system-domain`         | `lemnt-system-client`、`lemnt-common-domain`、`lemnt-common-core`           |
| `lemnt-system-application`    | `lemnt-system-domain`、`lemnt-system-client`、`lemnt-common-application`    |
| `lemnt-system-infrastructure` | `lemnt-system-domain`、`lemnt-common-mybatis`、`lemnt-common-datasource` 等 |
| `lemnt-system-adapter`        | `lemnt-system-application`、`lemnt-common-adapter`                          |
| `lemnt-system-start`          | `lemnt-system-adapter`、`lemnt-system-infrastructure`、`lemnt-common-start` |

**依赖方向：** 箭头单向， **`application` 绝不依赖 `infrastructure`**。

**各模块职责与依赖：**

| 模块                 | 依赖                         | 说明                                                                  |
|----------------------|------------------------------|-----------------------------------------------------------------------|
| `xxx-client`         | 无内部依赖                   | `{能力}Client` Dubbo 接口、DTO、Bo（包名 `com.lemnt.{module}.client`，system/auth 存量为 `.api`） |
| `xxx-domain`         | `client`                     | Entity、Gateway 接口                                                  |
| `xxx-infrastructure` | `domain`                     | GatewayImpl、DO、Mapper                                               |
| `xxx-application`    | `domain`                     | Cmd/Qry、Executor、`@DubboService` 实现                               |
| `xxx-adapter`        | `application`                | Controller、Req/Res                                                   |
| `xxx-start`          | `adapter` + `infrastructure` | Spring Boot 启动类                                                    |

**注意：** 接口定义模块叫 `xxx-client`，不是 `xxx-api`。client 模块按需创建，服务无跨服务 RPC 契约时不建（如
`lemnt-open`）。消费方 `@DubboReference` 注入点只在 **infrastructure 层的 GatewayImpl**，application 层不感知 RPC。

### POM 书写规范

```xml
<!-- 1. 依赖按模块分组，组内按字母排序 -->
<dependencies>
    <!-- 内部模块 -->
    <dependency>
        <groupId>com.lemnt</groupId>
        <artifactId>lemnt-xxx-client</artifactId>
    </dependency>

    <!-- Spring / 框架 -->
    <dependency>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-web</artifactId>
    </dependency>

    <!-- 工具 -->
    <dependency>
        <groupId>org.projectlombok</groupId>
        <artifactId>lombok</artifactId>
        <scope>provided</scope>
    </dependency>
</dependencies>
```

**禁止：**

- 模块间循环依赖（如 adapter 依赖 application，application 不能反向依赖 adapter）
- `xxx-start` 模块依赖非启动必要的模块（如 mapper、redis 只放在 infrastructure）
- 子模块遗漏 `lombok` 依赖

---

## 代码格式规范

采用[统一代码规范](../docs/code-standards.md)和`scripts/format_java.py`
：固定版本AOSP四空格格式、项目导入分组。格式工具保留长字符串和Javadoc正文；不手工对抗工具输出。下面示例用于说明可读性，实际换行以工具为准。

### 换行

```java
// ✅ 多字段换行对齐，每行一个字段
private String configName;
private String configKey;
private String configValue;

// ✅ 方法链换行缩进 4 空格
user.setDeptId(cmd.getDeptId())
    .setUserName(cmd.getUserName());

// ✅ 方法参数过多时换行
public IPage<Config> execute(
        ConfigPageQry qry,
        PageQuery pageQuery) {
```

```java
// ❌ 禁止单行多语句
data.setDictLabel(cmd.getDictLabel()); data.setDictValue(cmd.getDictValue()); data.setDictType(cmd.getDictType());

// ❌ 避免单行堆积参数；方法声明由固定格式工具统一换行
```

### 空行

```java
// ✅ 方法之间空 1 行
public Boolean execute(ConfigAddCmd cmd) {
    return true;
}

public Boolean execute(ConfigUpdateCmd cmd) {
    return true;
}

// ✅ import 分组空 1 行
import com.lemnt.system.domain.config.gateway.ConfigGateway;
import com.lemnt.common.core.constant.CacheConstants;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
```

### import 顺序

注解必须import后使用短名，例如`@Schema(...)`、`@Transactional(...)`；禁止`@io.swagger...Schema(...)`
一类全限定写法。由Java格式工具一并检查和规范化。

```
1. 内部模块（com.lemnt.*）
2. 第三方框架（org.springframework.*, org.apache.*）
3. 工具库（lombok.*, cn.hutool.*）
4. 标准库（java.*, jakarta.*）
各组之间空 1 行。
```

---

## 配置与安全

### JWT 密钥（启动强依赖）

JWT 签名密钥 **不在代码中硬编码**，由 `TokenProperties`（`security.token.secret`）注入，并由 `TokenConfig` 注册 `JwtUtils`
Bean。 **密钥缺失或不足 64 字节时应用启动直接失败**（HS512 要求 512 位密钥）。

- 配置键：`security.token.secret`，或环境变量 `SECURITY_TOKEN_SECRET`
- **lemnt-auth（签发）与 lemnt-gateway（校验）必须配置同一个密钥**，否则所有令牌校验失败
- 密钥轮换会使所有已登录用户立即失效
- 令牌 **不携带 `exp` 声明**，有效期由 Redis 会话控制（30 天 TTL，即 2592000 秒）。网关每次请求都校验
  Redis；后端用户上下文拦截器在剩余不超过 120 分钟（7200 秒）时续期至 30 天，登出即删除会话键
- Redis TTL 与登录响应 `expires_in`（HTTP 字段 `expiresIn`）统一使用秒；该响应值表示本次签发的会话时长，
  后续自动续期以 Redis 会话为准，不是 JWT 的固定到期时间。`loginTime` / `expireTime` 为 Unix 毫秒时间戳

### 数据权限

在实际执行 SQL 的 Mapper 方法上标注 `@DataScope`（不能标在 Gateway 实现方法上），
`CustomDataPermissionHandler` 根据 MyBatis 的 mappedStatementId 读取 Mapper 及其继承方法上的注解，
按角色 `sys_role.data_scope` 动态改写 SQL 的 WHERE 条件：

| 值 | 含义         | 生成的条件                                                                                   |
|----|--------------|----------------------------------------------------------------------------------------------|
| 1  | 全部数据     | 不过滤                                                                                       |
| 2  | 自定义       | `d.dept_id IN (SELECT dept_id FROM sys_role_dept WHERE role_id IN (...))`                    |
| 3  | 本部门       | `d.dept_id = {deptId}`                                                                       |
| 4  | 本部门及以下 | `d.dept_id IN (SELECT dept_id FROM sys_dept WHERE dept_id = ? OR FIND_IN_SET(?, ancestors))` |
| 5  | 仅本人       | `u.user_id = {userId}`                                                                       |

- 多角色时各数据范围取 **并集**；任一角色为「全部数据」则不过滤
- 部门/用户维度分别依赖注解的 `deptAlias` / `userAlias`， **未配置对应别名时该维度不生成条件**（避免多表关联下列名歧义）
- 无可用角色或无法生成任何有效范围条件时返回零条记录；未获取登录用户上下文时拒绝查询
- 数据权限拦截器必须位于分页拦截器之前，确保查询记录与分页总数使用同一范围；XML 不再拼接 `${dataScope}` SQL 片段
- SQL 集成测试使用生产 Mapper/XML、实际拦截器链和 H2 MySQL 模式；`FIND_IN_SET` 由测试别名模拟，仍需在目标 MySQL 验证方言行为

### 运行配置与网关路由

各服务 `-start`（网关为 `lemnt-gateway/src/main/resources`）的 `application.yaml` 只保留端口、Nacos 接入、
Dubbo registry 和环境变量注入项，业务配置通过 `spring.config.import` 从 Nacos 下发：9 个服务都 import
`lemnt-common.yaml`，五个商城服务额外 import 各自的 `lemnt-{服务}.yaml`（2026-11-30 起不再 import 已删除的 `commerce-mq.yaml`）。

配置模板在 [docs/config](../docs/config)，**但它不是全集**：

- 有模板：`lemnt-{order,pay,product,promotion}.yaml`，**纯运维交付物**，人工导入 Nacos；
  自 2026-11 起不再被任何 pom 引用。
- **无模板**：`lemnt-common.yaml`、`lemnt-{auth,system,member,open,gateway}.yaml` 只存在于 Nacos；导出包
  `sql/nacos/nacos_config_export.zip`（2026-10-24）不含商城配置。
- 网关路由源 **不在 docs 下**：`commerce-gateway-routes.yaml` 位于
  `lemnt-gateway/src/main/resources/`（2026-11 从 `docs/config/` 移入，此前 pom 跨目录读取 `../../docs/config`）。
  `ServiceRouteConfiguration` 以 `ClassPathResource("commerce-gateway-routes.yaml")` 从 classpath 根加载，缺失或
  格式错误时启动抛 `IllegalStateException("商城交易端点路由配置缺失")`。它是运行时输入，**修改等同于改代码**；
  gateway pom 显式把它排除出 `filtering`，保证打包字节与源文件一致。
- 端点清单 `gateway-endpoint-contract.json` 位于 `lemnt-gateway/src/test/resources/contracts/`，源码副本只有网关
  一份。它不再被测试读取（JUnit 已移除），保留作 **生成接口链路脚本时的端点输入**，比从路由 yaml 反解方便。
- **所有 pom 的构建输入都限定在本模块内**：已 grep 确认，无任何 `<directory>` 指向 `..`，不再引用
  `docs/config` 或 `work-items/`。`work-items/` 是过程档案与验收证据目录，会被批次覆盖或清理，禁止作为构建输入。
- `docs/config` 剩余的 `mall-gateway-route.yaml`、`member-gateway-route.yaml`、`trade-gateway-route.yaml`、
  `trade-order-rollback-mq.yaml` 未被任何 pom 或 Java 代码引用（已 grep 确认），不是构建输入，改动不影响运行。

### 数据库脚本（sql 目录）

| 文件                | 内容                                                            |
|---------------------|-----------------------------------------------------------------|
| `lemnt_system.sql`  | 系统库表结构（`sys_*`）与初始化数据，**建表使用 DROP + CREATE** |
| `V{日期}__*.sql`    | 菜单、权限等历史升级记录，**仅存档，不作为初始化或升级旧库的入口** |
| `upgrade/*.sql`     | 一次性数据迁移脚本                                              |
| `nacos/`            | Nacos 配置导出包（`nacos_config_export.zip`），当前不含商城服务路由，落后于代码 |

member、product、promotion、order、pay各使用所属服务`sql/lemnt_{服务}.sql`，只含最终CREATE
TABLE及必要INSERT，不用初始化文件升级旧库。旧mall/trade初始化脚本已删除，`lemnt-server/sql`下带日期的V脚本仅作历史升级记录保留。system的现有脚本不调整。详见[配置与切流准备](../docs/module-split-cutover.md)。

### 测试约定

**仓库不保留 JUnit 测试类。** 验证方式是接口链路测试：本地启动网关与各服务，**由 AI 编码助手在验证当次生成**脚本
或 curl 命令直接调用对外接口，断言响应、落库结果与跨服务链路行为。脚本跑完即弃、**不写入仓库**；
`src/test/java` 下不新增测试类，也不要求开发者手写用例。

- 2026-11-27 已删除全部 248 个 JUnit 测试类（`lemnt-server` 247 + `lemnt-common` 1），历史内容仍可从 git 恢复。
- 临时脚本写到仓库之外（如 `/tmp`）或忽略目录，不要提交进 `scripts/`——该目录只放架构门禁与格式化工具。
- 起服务的前置条件：本机 Nacos 3.2.1、MySQL、Redis 可用；`SECURITY_TOKEN_SECRET`（不少于 64 字节，auth 与
  lemnt-gateway 必须同一把）和数据库连接信息通过环境变量注入。**执行建库或 DDL 需要用户明确授权。**
- 链路用例至少覆盖：正常流程、参数校验失败、鉴权与越权、幂等重放、并发、超时；金额与积分按单位契约断言。
- 端点清单来源：`lemnt-gateway/src/main/resources/commerce-gateway-routes.yaml`（313 个方法/路径）与
  `lemnt-gateway/src/test/resources/contracts/gateway-endpoint-contract.json`。
- 架构、POM 分层与 Java 格式仍由 `scripts/check_architecture.py`、`check_module_split.py`、`format_java.py` 校验，
  与测试策略无关，照常执行。

---

## 构建与规范门禁

仓库根目录没有 `pom.xml`，构建按三段顺序在根目录执行（详见 [README](../README.md)）：

```bash
mvn -f lemnt-dependencies/pom.xml clean install -DskipTests
mvn -f lemnt-common/pom.xml clean install -DskipTests
mvn -f lemnt-server/pom.xml clean package -DskipTests
```

分层与持久化规则由脚本机器校验，**改动后端代码后必须跑，不是建议项**：

```bash
python3 scripts/check_architecture.py      # 分层依赖、HTTP 模型、Mapper 职责、行锁缓存
python3 scripts/check_module_split.py      # 商城四模块表归属（product/promotion/order/pay）
python3 scripts/test_architecture.py       # 门禁脚本自身的回归
```

`check_module_split.py` 当前只覆盖 product/promotion/order/pay，member 的表不在该门禁内，改 member 表结构需人工核对。

Java 格式为固定版本 AOSP 四空格，默认只检查、写回需显式传 `--write`：

```bash
python3 scripts/format_java.py --jar <google-java-format-1.25.2-all-deps.jar>
```

前端各自独立构建，不参与 Maven 聚合：`lemnt-ui` 用 `yarn typecheck`／`yarn lint`／`yarn format:check`／
`yarn test`（vitest）；`lemnt-miniapp` 只有 `yarn test`（`node --test tests/*.test.cjs`），无 lint 与类型检查。

---

## 与源侧（芋道）的有意偏差

本项目业务面复刻芋道商城，以下为**架构差异导致的既有自研机制**，不是新增功能设计：

| 机制 | 源侧做法 | 本项目 | 存在原因 |
|---|---|---|---|
| 跨域副作用调用方式 | 同事务直接调用其他模块 API，mall 全域无 MQ | **同为事务内同步 Dubbo 调用**（`OrderEffectGateway`） | 2026-11-30 已移除事务发件箱与 RocketMQ 事件链，与源侧对齐 |
| `promotion_resource_action` | 无 | 营销资源动作流水（冻结/核销/回退/退款/赠券，带快照哈希） | 秒杀与积分库存没有按订单号可查的落点，删除通用台账后由本表承担去重与快照围栏 |
| `member_benefit_action` | 无 | 会员权益动作流水（支付发放、售后冲减） | 零资产订单不产生资产行，无法从业务表推导该订单是否已处理 |
| `product_stock_reservation` | 直接扣库存 | 预占台账 | 兼作支付销量单次入账的去重键 |
| `order_inventory_confirmation` | 无 | 库存确认记录 | 预占到实扣的确认事实 |
| `order_brokerage_line` 行级佣金 | `BrokerageRecordDO` 无 `orderItemId` | 订单行独立佣金 | 按行比例退款扣回 |
| `BargainExpireScheduler` | 无砍价过期 Job | 进行中记录统一失败 | 源侧无其他处理路径 |
| 统计实时聚合 | 物化统计表 + 统计 Job | 不落表 | 避免回填与最终一致负担 |

**约束**：新增业务能力时**优先沿用源侧的做法与数据结构**，不因为"更优雅"引入新的自研机制；确需引入必须先说明它解决的是哪一处跨库或跨服务约束，并登记到本节。

**已移除（2026-11-30）**：`order_message_outbox` 表、`OutboxRelayScheduler`、`OutboxRelayService`、
`MessageOutboxGateway`、`EventPublishGateway`、五个服务的 `application/event` 处理器与 13 个 MQ 消费者、
共享契约 `CommerceEventEnvelope`/`CommerceEventTopics`、`commerce-mq.yaml` 配置与五个服务对 `lemnt-common-mq`/
`rocketmq-spring-boot-starter` 的依赖；同日同步删除五个服务的 `*_message_inbox` 表与 `MessageInboxGateway`
全家（Gateway/GatewayImpl/DO/Mapper/XML，共 37 个文件）——可推导的事实改由业务表承担：支付准备状态用
`order_info.payment_prepared_amount`、支付确认用 `order_info.confirmed_payment_no`、销量用预占行
`sales_recorded`、购物车消费用按版本删除本身、支付单业务关闭用 `pay_payment.status='CLOSED'`；
不可推导的两处补领域流水表（见上表）。限时折扣的「按 SKU 互斥台账」一并移除，与源侧一致只做查询校验，
并发编辑同一 SKU 的两个活动可能同时通过，属已接受风险。原因：`commerce.mq.enabled` 与 `commerce.outbox.enabled` 默认均为 false，
事件处理器从不运行，支付后的积分、销量、券核销实际从不发生；改为事务内同步调用后该链路才通。
`lemnt-system` 的 `OperLogConsumer`（操作日志管道）不属于商城事件链，**保留**。

**同步调用已接受的代价**：远程调用生效后本地事务回滚不会撤销远端，可能出现"订单未支付但积分已发放"。
源侧同库无此问题。重复保护由被调方业务键承担——会员 `assetRequest(orderNo)` 与 `member_benefit_action`、商品预占行
`sales_recorded`、营销 `promotion_resource_action` 的动作行与快照哈希，因此重复调用不会双计。

配置键遗留（待统一，非机制问题）：`lemnt.trade.scheduler.enabled`、`lemnt.trade.auto-receive.enabled`、
`lemnt.trade.auto-comment.enabled`（lemnt-order 内，模块已改名 order）、`lemnt.mall.scheduler.enabled`
（lemnt-promotion 内，模块已删除）。这些键与类、包路径不一致，改动需同步 `docs/config` 模板，且线上
Nacos 若已配旧键，改名会静默退回默认 false，须先确认真实环境。


## 禁止事项

- **Application 层直接依赖 Infrastructure 层**（如 Executor 注入 RedisTemplate、Mapper 等）
- Controller 直接调用 Gateway 或 Mapper
- Executor 之间互相调用；需要复用逻辑时提取 Application Service、校验器或 Domain Service
- Cmd/Qry 包含业务逻辑（纯数据容器）
- Entity 包含持久化注解或继承 MyBatis-Plus 基类
- 多字段写入/查询直接以散参数传递；应封装为 Cmd/Qry（单 ID、ID 集合等简单参数除外）

## 全项目检查

规范入口、数值契约、冻结快照、数据库升级与统一验证命令见[代码规范](../docs/code-standards.md)。根目录运行
`python3 scripts/check_architecture.py`检查源码及POM分层、HTTP模型与Mapper规则；业务正确性仍以对应测试和实际环境证据为准。

# 交易消息与调度

## 部署前检查

交易服务统一依赖 `rocketmq-v5-client-spring-boot-starter`，通过 gRPC Proxy 连接。公共组件管理模板、事务二次确认和消费结果。订单服务的 `OrderEventGatewayImpl` 发送半消息，`OrderEventConsumer` 接收事件，`OrderEventService` 读取本库业务事实。无需创建消息表。

将以下片段合并到对应环境已有的 Nacos `lemnt-common.yaml`，保留其他公共配置。示例地址适用于本机进程。容器部署需改用各自可达的地址。

```yaml
rocketmq:
  producer:
    endpoints: ${ROCKETMQ_ENDPOINTS:127.0.0.1:18081}
xxl:
  job:
    admin:
      addresses: ${XXL_JOB_ADMIN_ADDRESSES:http://127.0.0.1:9900}
      access-token: ${XXL_JOB_ACCESS_TOKEN}
    executor:
      enabled: true
      appname: ${spring.application.name}
      port: ${XXL_JOB_EXECUTOR_PORT:0}
```

执行器自动选择端口并注册地址。先在 Admin 所在网络检查各执行器心跳，再单次触发安全任务，核对触发结果、执行结果和业务回执。检查 Proxy 下发的 gRPC 地址能否从客户端访问，18080 用于 HTTP，18081 用于 gRPC。

每个环境使用独立的事务主题和消费组。单一 dev profile 默认使用 `lemnt-order-effects-dev` 和 `lemnt-order-effects-consumer-dev`。多 profile 部署应显式配置 `lemnt.trade.mq.topic` 和 `lemnt.trade.mq.group`。提前配置 TRANSACTION 类型主题和消费组。系统日志仍使用独立的普通主题。

停止交易写入并排空旧实例。核对 `order-effects-topic`、`order-effects-consumer-group` 的积压、死信、未决半消息及目标消费进度。切换名称不会迁移消息或进度。遗留消息仅在核实归属后按原业务号处理。支付和会员先提供新查询接口，再切换订单和营销，全部就绪后恢复写入。回退时也要先排空目标主题。

## 恢复与验收

订单提交后确认半消息。二次确认失败由 Broker 回查订单和售后，读取异常返回 UNKNOWN。监控消费失败、回查失败、积压和死信，保留原订单号与售后号。

| 执行器 | XXL-JOB Handler | 核对范围 |
| --- | --- | --- |
| lemnt-order | orderRecovery | 支付主单终态、订单支付确认、权益确认、退款请求、提现。单条异常后继续扫描并报告批次失败 |
| lemnt-order | orderEffectRecovery | 新增的独立 BEAN 任务。每轮各核对最多 50 个关单和已完成的版本 1 售后，缺回执时重放业务操作 |
| lemnt-order | orderCloseExpired | 使用数据库时间，关闭创建超过 30 分钟且允许关闭的订单 |
| lemnt-order | orderUnfreeze、tradeOrderAutoReceive、tradeOrderAutoComment | 佣金解冻、自动收货、自动评价 |
| lemnt-pay | payRetry、paySyncPayments、payExpirePayments、paySyncRefunds | 通知重试、支付同步、支付过期和退款同步 |
| lemnt-promotion | promotionExpireCoupons、promotionExpireBargains、promotionExpireCombinations | 券、砍价和拼团过期 |

新增任务在 Admin 中单独登记并保持暂停，首次执行前检查历史终态数据。建议固定单节点路由和单机串行。各类扫描按主键翻页，游标在执行器内存中，重启或换实例允许从头重扫。权益对账会遍历历史，按历史量和下游容量确定周期。冻结信息缺失的历史售后需人工核对。待对账资金不允许直接释放资源。

验收时重复提交订单、关单和退款，模拟库存服务超时。检查同笔付款只确认一次，关单后库存、优惠券与积分释放，部分退款迟到不触发全退券，全退后核对原支付与退款金额、每行库存和会员流水。核实通知接收端及部署白名单，用新交易分别验证内部、HTTP 通知。旧任务沿用创建时地址快照，禁止为重试旧任务扩大白名单。耗尽次数的任务需核对后人工处理。

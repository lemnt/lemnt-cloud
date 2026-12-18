# 交易事务消息与 XXL-JOB

## 部署

项目统一通过 `rocketmq-v5-client-spring-boot-starter` 接入 gRPC Proxy。普通消息使用 `BaseProducer`，事务消息使用其子类 `TransactionalProducer`。消费者继承 `BaseConsumer`，通过 v5 的 `@RocketMQMessageListener` 声明订阅。两者共用 Starter 提供的 `RocketMQClientTemplate`。具体生产者、消费者和回查规则留在业务模块。订单生产者为 `OrderEventGatewayImpl`，消费者为 `OrderEventConsumer`，系统操作日志由 `OperLogConsumer` 订阅。

在 Nacos 的 `lemnt-common.yaml` 配置以下入口，生产和消费共用同一地址，监听器各自声明主题及消费组。

```yaml
rocketmq:
  producer:
    endpoints: ${ROCKETMQ_ENDPOINTS:127.0.0.1:18081}
```

18080 对应 Remoting，应用仅使用 18081 的 gRPC 接口。若 Proxy 返回容器内部端口 8081，客户端仍需能访问该端口。本机联调期间可临时将 127.0.0.1:8081 转发到 127.0.0.1:18081。长期部署应保证 Proxy 下发的路由可达。启动前准备普通主题 `system-operlogevent-topic` 和消费组 `system-operlogevent-consumer-group`。订单事务回查在启动时预热，默认模板只绑定一个 `@RocketMQTransactionListener` 回查处理器。

新的支付主单核验接口须先部署支付服务。暂停交易写入，等旧调用完成后统一切换订单、营销，避免同步旧调用遇到新的已提交状态检查。

每个 Maven profile 需要独立事务 Topic 和消费组。先查已有配置，只为缺少的环境创建。以 dev 为例：

```sh
sh bin/mqadmin updateTopic -n "$NAMESRV_ADDR" -c DefaultCluster -t lemnt-order-effects-dev -a +message.type=TRANSACTION
sh bin/mqadmin updateSubGroup -n "$NAMESRV_ADDR" -c DefaultCluster -g lemnt-order-effects-consumer-dev
```

订单服务同时生产和消费。消息只含订单号、动作、售后号和本次全退判定。Broker 不可用时订单服务启动失败或发送失败，禁止静默跳过。
订单事务提交、回滚分别确认或撤销半消息。二次确认丢失时，生产者锁定原订单和对应售后记录回查，读取异常返回 UNKNOWN。
不新建消息表，不需要执行 DDL。原支付通知任务继续负责资金通知与 HTTP 回调。

| 事件 | 触发时机 | 消费与核对 |
| --- | --- | --- |
| PAID | 支付主单、成功流水和金额一致，或零元单自动支付 | 核销营销、确认库存销量、会员权益与赠券。库存确认记录完成前不得履约 |
| CLOSED | 订单关闭，已准备支付的订单须成功关闭支付主单和在途尝试 | 营销释放、逐 SKU 取消、积分返还 |
| REFUNDED | 售后完成退款 | 按原售后行返还活动和商品库存、处理会员权益，仅全退时退券 |

多个服务的写入仍可能部分完成。按原业务编号重试，禁止生成新编号。监控消费积压、事务回查失败和死信。
死信处置时按订单号或售后号核对原订单、资金、库存预占和营销动作，再在原消费组重投。
关单和退款后处理依赖 Broker 重投，超过重试上限需人工处理。若关单 RPC 结果未知，应先查询支付主单和渠道结果，再重试原关单。
不得通过重发支付或退款请求修复权益。

## 调度配置

订单、支付、营销使用 XXL-JOB 3.5.0。管理端地址 `XXL_JOB_ADMIN_ADDRESSES` 默认 `http://127.0.0.1:9900`，本机容器使用根路径。
管理端按 AppName 校验执行器组的令牌。为每个进程注入对应的 `XXL_JOB_ACCESS_TOKEN`，限制执行器端口仅管理端可访问。不要将令牌写入仓库。
执行器默认开启，`XXL_JOB_ENABLED=false` 可关闭。默认将 `XXL_JOB_EXECUTOR_ADDRESS` 留空，`XXL_JOB_EXECUTOR_PORT` 设为 0，XXL-JOB 启动时自动选择可用端口并注册本机地址。Admin 在容器内时，需从容器验证注册地址可达。
管理端任务使用 BEAN 模式，建议单机串行、单节点路由。以下为建议频率。首次部署时先创建自动注册执行器组和暂停的任务，确认心跳后按需启用。旧 Spring 定时间隔和开关不再生效。

| AppName | Handler | 建议周期 |
| --- | --- | --- |
| lemnt-order | orderRecovery | 5 秒 |
| lemnt-order | orderCloseExpired、orderUnfreeze、tradeOrderAutoReceive、tradeOrderAutoComment | 各 1 分钟 |
| lemnt-pay | payRetry、paySyncPayments、payExpirePayments、paySyncRefunds | 各 1 分钟 |
| lemnt-promotion | promotionExpireCoupons、promotionExpireBargains、promotionExpireCombinations | 各 1 分钟 |

切流前核实旧服务停止写入。先启用支付通知及查单，再启用订单恢复和关单。自动收货、评价、佣金及营销过期按原业务启用范围切换。
上线前验证支付成功、零元支付、取消、部分退款及全退。模拟消费者首次失败后重投，核对同一业务号只产生一次库存、营销和积分变化。

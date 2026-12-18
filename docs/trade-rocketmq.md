# 交易事务消息与 XXL-JOB

## 部署

订单服务使用 RocketMQ 5 gRPC 客户端，通过 `ROCKETMQ_ENDPOINTS` 连接 Proxy，默认 `127.0.0.1:8081`。
本地 Docker Proxy 如同时映射 8080，网关启动时用 `SERVER_PORT` 指定空闲端口，并同步调整客户端地址。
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
本机 Admin 运行在 Docker Desktop、服务运行在宿主机时，分别设置 `XXL_JOB_EXECUTOR_ADDRESS` 为 `http://host.docker.internal:19160/`、`http://host.docker.internal:19170/`、`http://host.docker.internal:19150/`（按订单、支付、营销顺序）。其他环境可留空自动发现，或填写 Admin 可达的实例地址。
执行器默认开启，`XXL_JOB_ENABLED=false` 可关闭。默认端口按下表分配，可按进程覆盖 `XXL_JOB_EXECUTOR_PORT`。
管理端任务使用 BEAN 模式，建议单机串行、单节点路由。以下为建议频率。首次部署时先创建自动注册执行器组和暂停的任务，确认心跳后按需启用。旧 Spring 定时间隔和开关不再生效。

| AppName | 默认端口 | Handler | 建议周期 |
| --- | --- | --- | --- |
| lemnt-order | 19160 | orderRecovery | 5 秒 |
| lemnt-order | 19160 | orderCloseExpired、orderUnfreeze、tradeOrderAutoReceive、tradeOrderAutoComment | 各 1 分钟 |
| lemnt-pay | 19170 | payRetry、paySyncPayments、payExpirePayments、paySyncRefunds | 各 1 分钟 |
| lemnt-promotion | 19150 | promotionExpireCoupons、promotionExpireBargains、promotionExpireCombinations | 各 1 分钟 |

切流前核实旧服务停止写入。先启用支付通知及查单，再启用订单恢复和关单。自动收货、评价、佣金及营销过期按原业务启用范围切换。
上线前验证支付成功、零元支付、取消、部分退款及全退。模拟消费者首次失败后重投，核对同一业务号只产生一次库存、营销和积分变化。

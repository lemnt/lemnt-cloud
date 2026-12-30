# CRMEB 对标第二轮升级

本轮在已应用 PR #20（`3cf573a8`）的数据库基线基础上新增三项兼容 DDL。升级前备份并确认实际表结构、数据库版本、磁盘空间、锁及高峰期影响。未应用 PR #20 的环境应先按 [上轮升级手册](README-commerce-audit-20261230.md) 核对基线，禁止重复整批执行旧迁移。全新库使用本轮各服务初始化 SQL，**不要再执行下面的升级脚本**。

| 数据库 | 存量升级脚本 | 作用 |
| --- | --- | --- |
| lemnt_product | `migrate_product_display_parameters.sql` | `product_spu.display_parameters` 可空 JSON；旧记录保留 SQL NULL |
| lemnt_order | `migrate_order_contact_search_indexes.sql` | 两个非唯一索引分别覆盖订单收件人/电话与创建时间 |
| lemnt_pay | `migrate_pay_refund_business_order_index.sql` | 退款原业务订单号与创建时间的非唯一索引 |

三个脚本分别独立，没有数据回填、删除历史字段或财务事实变更。用 `SHOW COLUMNS FROM product_spu LIKE 'display_parameters'` 及 `SHOW INDEX FROM order_info`、`SHOW INDEX FROM pay_payment_refund` 判断是否需要执行；已存在相同列/等效索引则跳过，部分存在只补缺项。不可盲目重复建索引。大表 DDL 先在对应版本及合成/脱敏副本测试。

先升级数据库、重新构建公共 adapter，再发布 product/member/promotion/order/pay/gateway，确认授权目录、联系人精确搜索及统计一致，再发布后台和小程序。管理端与客户端不要混用较老服务的新增接口。回退前端可保留新增 JSON 列及非唯一索引；不需要删除已有参数或历史业务数据。虚拟销量字段不再用于显示或排序，历史保留，兼容老调用方。`GlobalExceptionHandler` 收敛日志，不应通过 APM 或 SQL 参数日志绕过联系人数据保护。

验收包括旧商品无参数时正常读取、新商品参数写入及清空、真实销量排序、旧订单/退款可查，批量会员迁组与标签事务，同口径订单计数/汇总、优惠券分页与真实拼团成员，以及装修发布/五处 Banner。真实服务联调、支付、微信真机和实际规模执行计划需另行验证；本次只在隔离环境验证。

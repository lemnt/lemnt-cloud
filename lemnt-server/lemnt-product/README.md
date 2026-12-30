# 商品服务

包含商品目录、规格、互动评价与库存。端口默认9140，通过PRODUCT_PORT覆盖。数据源、Dubbo、MQ参数由lemnt-product.yaml提供；不得连接旧mall库来掩盖表归属。

唯一初始化文件：sql/lemnt_product.sql。仅适用于空库，现有库需按工作项切流说明迁移并核对。公共HTTP仍使用/mall前缀，完成全部迁移前不替换现有网关。

构建：从lemnt-server/pom.xml运行-pl lemnt-product/lemnt-product-start -am clean package。真实MQ、Nacos、Dubbo和HTTP验收单独记录。

P5-00配置源位于`docs/config/lemnt-product.yaml`及共享`commerce-mq.yaml`。消费者由`COMMERCE_MQ_ENABLED=true`
显式开启，默认关闭；Outbox Relay还需`COMMERCE_OUTBOX_ENABLED=true`
。先完成旧写入方停用和原任务审核，再按 Nacos 配置启用；本批未发布配置或切流。

商品/评价业务规则与 CRMEB 数据库对照、兼容策略及验收见 [商品后端专项](../../lemnt-ui/docs/crmeb-backend-product.md)。现有商品库需要分别检查收藏、足迹的活跃关系重复，再按 [迁移脚本](../sql/upgrade/migrate_product_member_relation_uniqueness.sql) 分步建立唯一约束；不要对存量库执行初始化 SQL。

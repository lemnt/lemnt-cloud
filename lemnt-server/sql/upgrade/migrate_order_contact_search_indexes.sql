-- 只用于已有 order_info 的订单库，首次启用按收件快照搜索前执行一次。
-- 用 SHOW INDEX FROM order_info 检查名称/列顺序；已有同等索引不重复建立。
-- DDL 不更改订单事实，不从会员地址簿回填历史空值。大表先在测试环境评估 I/O。
ALTER TABLE order_info
    ADD INDEX idx_order_receiver_name_created(receiver_name,create_time),
    ADD INDEX idx_order_receiver_mobile_created(receiver_mobile,create_time),
    ALGORITHM=INPLACE, LOCK=NONE;

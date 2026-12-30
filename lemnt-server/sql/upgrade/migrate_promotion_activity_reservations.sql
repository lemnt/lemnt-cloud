-- 先停写相关活动订单及补偿消费者，核对重复非空order_id，收敛历史待付订单及未确认权益。
-- 不重复执行 ALTER，先检查目标库已有索引和约束。使用遇错即停的客户端，不允许 --force。
-- 以下预检有任何记录立即停止。后续单条 InnoDB ALTER TABLE 在重复 order_id 时原子失败。
SELECT order_id, COUNT(*) AS duplicate_count
FROM promotion_combination_record WHERE order_id IS NOT NULL
GROUP BY order_id HAVING COUNT(*) > 1;

ALTER TABLE promotion_combination_record
    DROP CHECK chk_combination_record_status,
    ADD CONSTRAINT chk_combination_record_status CHECK(status IN (0,1,2,3)),
    ADD UNIQUE KEY uk_combination_record_order(order_id);

CREATE TABLE IF NOT EXISTS promotion_seckill_quota_ready (
    activity_id BIGINT NOT NULL PRIMARY KEY COMMENT '已初始化且历史限购经过对账的活动',
    create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '秒杀限购升级准入标记';

CREATE TABLE IF NOT EXISTS promotion_seckill_quota (
    order_no VARCHAR(40) NOT NULL PRIMARY KEY COMMENT '原交易订单号',
    activity_id BIGINT NOT NULL COMMENT '秒杀活动编号',
    member_id BIGINT NOT NULL COMMENT '会员编号',
    quantity INT NOT NULL COMMENT '原订单冻结数量',
    released TINYINT(1) NOT NULL DEFAULT 0 COMMENT '未付款关单已释放',
    KEY idx_seckill_quota_member(activity_id,member_id,released),
    CONSTRAINT chk_seckill_quota_quantity CHECK(quantity>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '秒杀累计限购的订单级冻结凭证';


-- 旧账本补齐（步骤而非自动执行）。在订单库只读导出经核对的已付订单：
-- SELECT a.order_no, a.activity_id, a.member_id, a.quantity, 0 AS released
-- FROM order_activity a JOIN order_info o ON a.order_no=o.order_no AND a.member_id=o.member_id
-- WHERE a.activity_type='SECKILL' AND o.status IN ('PAID','SHIPPED','COMPLETED','REFUNDED');
-- 对照营销的原LOCK/PAID回执、退款和待付款状态，逐单核实后导入本营销库的
-- promotion_seckill_quota(order_no,activity_id,member_id,quantity,released)。
-- 不吞重复，不跨服务猜测缺失数据。已付退款仍计累计购买，未付关单不计。
-- 完成某活动的旧版在途单收敛、历史账本逐单核验等步骤后，由审核人员同事务提交该活动的初始化标记：
-- INSERT INTO promotion_seckill_quota_ready(activity_id) VALUES(<已审核活动ID>);
-- 未设置标记的既有活动一律拒绝新下单，补偿/支付历史订单仍可执行。新建活动会自动初始化标记。

-- 停止旧商品、订单服务写入并备份后执行一次。下单时已扣可售库存，迁移不再改动数量和销量。
ALTER TABLE lemnt_product.product_stock_reservation
    DROP CHECK chk_stock_reservation_recorded_sales,
    MODIFY status VARCHAR(20) NOT NULL DEFAULT 'DEDUCTED' COMMENT '库存状态：DEDUCTED已扣减、CANCELLED先取消、RELEASED_RESERVED实际释放、RELEASED旧释放、RETURNED售后回补';
UPDATE lemnt_product.product_stock_reservation
SET status='DEDUCTED',update_time=update_time WHERE status IN ('RESERVED','CONFIRMED');
ALTER TABLE lemnt_product.product_stock_reservation
    ADD CONSTRAINT chk_stock_reservation_recorded_sales CHECK (
        sales_recorded IS NULL OR (sales_recorded=TRUE AND status='DEDUCTED'));

-- 旧时间点也代表会员、营销权益和佣金事务已完成，保留历史回执，避免重复发放。
ALTER TABLE lemnt_order.order_info
    CHANGE inventory_confirmed_at paid_effects_applied_at DATETIME NULL COMMENT '支付权益及分佣处理完成时间';

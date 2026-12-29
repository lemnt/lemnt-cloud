-- 保留已完成售后的历史回执。处理中售后有履约互斥，按当前交付事实补齐。
ALTER TABLE lemnt_order.order_after_sale ADD COLUMN restock BOOLEAN NOT NULL DEFAULT TRUE COMMENT '退款成功是否回补库存，交付后仅退款为否';
UPDATE lemnt_order.order_after_sale a JOIN lemnt_order.order_info o ON o.order_no=a.order_no
SET a.restock=FALSE, a.update_time=a.update_time
WHERE a.type='REFUND_ONLY' AND a.status IN ('REQUESTED','WAIT_REFUND','REFUNDING')
  AND o.status IN ('SHIPPED','COMPLETED');
ALTER TABLE lemnt_product.product_stock_reservation
    MODIFY status VARCHAR(20) NOT NULL DEFAULT 'DEDUCTED'
    COMMENT '库存状态：DEDUCTED已扣减、CANCELLED先取消、RELEASED_RESERVED实际释放、RELEASED旧释放、RETURNED售后回补、SALES_REVERSED仅冲销量';

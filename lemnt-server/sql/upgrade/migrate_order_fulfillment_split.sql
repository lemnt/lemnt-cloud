-- 停止旧订单服务后在订单库执行一次。收件快照不一致时保留原表并中止。
DELIMITER $$
CREATE PROCEDURE migrate_order_fulfillment_split()
BEGIN
    IF EXISTS (
        SELECT 1 FROM order_shipment s LEFT JOIN order_info o ON o.order_no=s.order_no
        WHERE o.id IS NULL OR (o.receiver_name IS NOT NULL AND BINARY o.receiver_name<>BINARY s.recipient_name)
           OR (o.receiver_mobile IS NOT NULL AND BINARY o.receiver_mobile<>BINARY s.phone)
           OR (o.receiver_detail_address IS NOT NULL AND BINARY o.receiver_detail_address<>BINARY s.address)
           OR (o.receive_time IS NOT NULL AND NOT (o.receive_time <=> s.received_at))
    ) OR EXISTS (
        SELECT 1 FROM order_inventory_confirmation i LEFT JOIN order_info o ON o.order_no=i.order_no WHERE o.id IS NULL
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='订单履约快照冲突，请先核对';
    END IF;

    ALTER TABLE order_after_sale
        DROP INDEX uk_trade_refund_active,
        DROP COLUMN active_order_no,
        ADD COLUMN active_order_no VARCHAR(40) GENERATED ALWAYS AS (
        CASE WHEN deleted=0 AND status IN ('REQUESTED','AWAITING_RETURN','RETURNED','WAIT_REFUND','REFUNDING')
             THEN order_no END
    ) VIRTUAL COMMENT '限制同一订单只能有一笔处理中的售后' AFTER status,
        ADD UNIQUE KEY uk_trade_refund_active(active_order_no);

    ALTER TABLE order_info
        ADD COLUMN inventory_confirmed_at DATETIME NULL COMMENT '库存确认时间' AFTER receive_time,
        ADD COLUMN shipment_request_no VARCHAR(64) NULL COMMENT '发货请求幂等编号' AFTER inventory_confirmed_at,
        ADD COLUMN carrier_code VARCHAR(40) NULL COMMENT '快递公司编码' AFTER shipment_request_no,
        ADD COLUMN tracking_no VARCHAR(100) NULL COMMENT '快递运单号' AFTER carrier_code,
        ADD COLUMN shipped_at DATETIME NULL COMMENT '快递发货时间' AFTER tracking_no,
        ADD KEY idx_order_tracking(tracking_no),
        ADD KEY idx_order_pending_receipt(receive_time,shipped_at);

    UPDATE order_info o JOIN order_inventory_confirmation i ON i.order_no=o.order_no
    SET o.inventory_confirmed_at=i.confirmed_at, o.update_time=o.update_time;
    UPDATE order_info o JOIN order_shipment s ON s.order_no=o.order_no
    SET o.shipment_request_no=s.request_no, o.carrier_code=s.carrier_code, o.tracking_no=s.tracking_no,
        o.receiver_name=s.recipient_name, o.receiver_mobile=s.phone, o.receiver_detail_address=s.address,
        o.shipped_at=s.shipped_at, o.receive_time=s.received_at, o.update_time=o.update_time;

    IF EXISTS (
        SELECT 1 FROM order_shipment s JOIN order_info o ON o.order_no=s.order_no
        WHERE NOT (o.shipped_at <=> s.shipped_at AND o.receive_time <=> s.received_at
            AND o.tracking_no <=> s.tracking_no AND o.carrier_code <=> s.carrier_code
            AND o.shipment_request_no <=> s.request_no AND o.receiver_name <=> s.recipient_name
            AND o.receiver_mobile <=> s.phone AND o.receiver_detail_address <=> s.address)
    ) OR EXISTS (
        SELECT 1 FROM order_inventory_confirmation i JOIN order_info o ON o.order_no=i.order_no
        WHERE NOT (o.inventory_confirmed_at <=> i.confirmed_at)
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='履约回填校验失败';
    END IF;
    DROP TABLE order_shipment, order_inventory_confirmation;
END$$
DELIMITER ;
CALL migrate_order_fulfillment_split();
DROP PROCEDURE migrate_order_fulfillment_split;

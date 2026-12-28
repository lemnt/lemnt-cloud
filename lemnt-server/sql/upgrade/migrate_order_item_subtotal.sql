-- 停止旧版订单写入后执行一次。存在不一致记录时禁止删列。
SET @ddl = IF(EXISTS(SELECT 1 FROM order_item WHERE line_amount <> unit_price * quantity),
    'SELECT ''原价小计不一致，迁移未执行'' AS migration_error',
    'ALTER TABLE order_item DROP CHECK chk_trade_item_discount, DROP COLUMN line_amount,
     ADD CONSTRAINT chk_order_item_discount_amount CHECK (discount_amount IS NULL OR (discount_amount>=0 AND discount_amount<=unit_price*quantity))');
PREPARE migrate_subtotal FROM @ddl;
EXECUTE migrate_subtotal;
DEALLOCATE PREPARE migrate_subtotal;

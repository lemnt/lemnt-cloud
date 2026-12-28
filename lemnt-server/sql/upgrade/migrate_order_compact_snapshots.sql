-- MySQL 8.0，备份订单库并停旧订单服务后执行一次。先核对原始数据，再修改结构。
DELIMITER $$
CREATE PROCEDURE compact_order_snapshots()
BEGIN
    IF EXISTS (
        SELECT 1 FROM order_brokerage_line b LEFT JOIN order_item i ON i.id=b.order_item_id
        WHERE i.id IS NULL OR b.order_id<>i.order_id
           OR (b.commission_unit_price IS NULL AND b.first_fixed IS NULL
               AND b.first_earned IS NULL AND b.second_earned IS NULL)
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='佣金行归属错误或缺少可辨识的历史快照';
    END IF;
    IF EXISTS (
        SELECT 1 FROM order_delivery_express_template_charge c
        LEFT JOIN order_delivery_express_template t ON t.id=c.template_id
        WHERE t.id IS NULL OR c.charge_mode<>t.charge_mode
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='运费计费方式与模板不一致';
    END IF;
    IF EXISTS (
        SELECT 1 FROM order_after_sale a LEFT JOIN order_info o ON o.order_no=a.order_no
        LEFT JOIN order_item i ON i.id=a.order_item_id AND i.order_id=o.id
        WHERE o.id IS NULL OR NOT (a.order_id <=> o.id AND a.member_id <=> o.member_id
            AND a.order_item_id <=> i.id AND a.sku_id <=> i.sku_id AND a.spu_id <=> i.spu_id
            AND BINARY a.spu_name <=> BINARY i.spu_name AND BINARY a.specs <=> BINARY i.specs
            AND BINARY a.pic_url <=> BINARY i.pic_url)
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='售后与原订单或明细快照不一致';
    END IF;

    ALTER TABLE order_item
        ADD COLUMN commission_unit_price DECIMAL(19,2) NULL COMMENT '建单计佣单价，元；历史行为空' AFTER quantity,
        ADD COLUMN first_fixed DECIMAL(19,2) NULL COMMENT '建单一级每件固定佣金，元' AFTER commission_unit_price,
        ADD COLUMN second_fixed DECIMAL(19,2) NULL COMMENT '建单二级每件固定佣金，元' AFTER first_fixed,
        ADD COLUMN first_earned DECIMAL(19,2) NULL COMMENT '一级原行实发佣金，元；NULL未入账' AFTER second_fixed,
        ADD COLUMN second_earned DECIMAL(19,2) NULL COMMENT '二级原行实发佣金，元；NULL未入账' AFTER first_earned,
        ADD CONSTRAINT chk_order_item_commission_fixed CHECK(
        (first_fixed IS NULL AND second_fixed IS NULL)
        OR (first_fixed IS NOT NULL AND second_fixed IS NOT NULL AND first_fixed>=0 AND second_fixed>=0)),
        ADD CONSTRAINT chk_order_item_commission_earned CHECK(first_earned>=0 AND second_earned>=0);
    UPDATE order_item i JOIN order_brokerage_line b ON b.order_item_id=i.id
    SET i.commission_unit_price=b.commission_unit_price, i.first_fixed=b.first_fixed,
        i.second_fixed=b.second_fixed, i.first_earned=b.first_earned, i.second_earned=b.second_earned,
        i.update_time=i.update_time;
    IF EXISTS (
        SELECT 1 FROM order_brokerage_line b JOIN order_item i ON i.id=b.order_item_id
        WHERE NOT (i.commission_unit_price <=> b.commission_unit_price
            AND i.first_fixed <=> b.first_fixed AND i.second_fixed <=> b.second_fixed
            AND i.first_earned <=> b.first_earned AND i.second_earned <=> b.second_earned)
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='订单明细计佣金额核对失败';
    END IF;
    ALTER TABLE order_delivery_express_template_charge
        DROP CHECK chk_delivery_charge_values, DROP COLUMN charge_mode,
        ADD CONSTRAINT chk_delivery_charge_values
            CHECK(start_count>0 AND extra_count>0 AND start_price>=0 AND extra_price>=0);
    ALTER TABLE order_after_sale
        DROP COLUMN order_id, DROP COLUMN member_id, DROP COLUMN sku_id, DROP COLUMN spu_id,
        DROP COLUMN spu_name, DROP COLUMN specs, DROP COLUMN pic_url, COMMENT='订单售后申请及退款信息';
    DROP TABLE order_brokerage_line;
END$$
DELIMITER ;
CALL compact_order_snapshots();
DROP PROCEDURE compact_order_snapshots;

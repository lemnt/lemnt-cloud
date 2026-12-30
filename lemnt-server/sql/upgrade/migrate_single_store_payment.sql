-- 仅旧多应用支付库（72da09e 之前且已应用现有支付迁移）执行一次。
-- 在目标支付库停写、停止通知/补查任务并备份后，mysql --batch 执行；禁止 --force。
-- 已采用单商城表结构的存量库改用 migrate_pay_refund_notify_snapshot.sql；
-- 全新空库执行最终初始化 SQL。DDL 非事务性，执行失败必须恢复备份/人工确认迁移阶段。
-- 不删除 pay_app、pay_payment.app_key 及 pay_channel.app_id，保留原归属账务审计，旧列不再写入。
DROP PROCEDURE IF EXISTS migrate_single_store_payment;
DELIMITER $$
CREATE PROCEDURE migrate_single_store_payment()
BEGIN
    IF DATABASE() IS NULL OR
        NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema=DATABASE() AND table_name='pay_channel' AND column_name='app_id') OR
        NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema=DATABASE() AND table_name='pay_payment' AND column_name='app_key') OR
        EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema=DATABASE() AND table_name='pay_channel' AND column_name='alias') OR
        EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema=DATABASE() AND table_name='pay_payment' AND column_name='refund_notify_snapshot')
    THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='不属于待迁移多应用 schema 或存在部分迁移，请停止';
    END IF;

    IF (SELECT COUNT(*) FROM information_schema.columns
        WHERE table_schema=DATABASE() AND table_name='pay_app'
          AND column_name IN ('id','app_key','status','deleted','order_notify_url','refund_notify_url'))<>6
       OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema=DATABASE() AND table_name='pay_payment' AND column_name='notify_url')
       OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema=DATABASE() AND table_name='pay_payment_refund' AND column_name='notify_url')
       OR NOT EXISTS (SELECT 1 FROM information_schema.statistics
                      WHERE table_schema=DATABASE() AND table_name='pay_channel' AND index_name='uk_trade_pay_channel')
       OR NOT EXISTS (SELECT 1 FROM information_schema.statistics
                      WHERE table_schema=DATABASE() AND table_name='pay_channel' AND index_name='idx_trade_pay_channel_app')
       OR EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema=DATABASE() AND table_name='pay_channel'
                    AND column_name IN ('icon_url','custom_fields','order_notify_url','refund_notify_url'))
    THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='旧版支付迁移依赖不齐或表结构漂移，请先核验';
    END IF;

    -- 非删除渠道必须全局唯一，不能挑选、合并或抹掉重复商户配置。
    IF EXISTS (SELECT code FROM pay_channel WHERE deleted=0 GROUP BY code HAVING COUNT(*)>1) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='存在跨应用重复渠道编码，须人工核对所有原支付归属';
    END IF;
    IF EXISTS (SELECT 1 FROM pay_channel c LEFT JOIN pay_app a ON a.id=c.app_id
               WHERE c.deleted=0 AND (a.id IS NULL OR a.deleted<>0)) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='未删除渠道的原应用已缺失/删除，须人工核对';
    END IF;

    -- 渠道真实资金曾绑定某应用时，必须严格对应将被保留的同一个配置。
    -- WECHAT/ALIPAY 历史付款不能按单商城唯一编码推测未知商户。
    IF EXISTS (
        SELECT 1 FROM pay_payment p
        LEFT JOIN pay_app a ON a.app_key=p.app_key
        LEFT JOIN pay_channel c ON c.app_id=a.id AND c.code=p.channel AND c.deleted=0
        WHERE (p.app_key IS NOT NULL AND (a.id IS NULL OR c.id IS NULL))
           OR (p.channel IN ('WECHAT','ALIPAY') AND p.app_key IS NULL)
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='原支付与保留渠道配置归属无法核验，禁止猜测迁移';
    END IF;

    IF EXISTS (
        SELECT 1 FROM pay_channel c
         WHERE c.deleted=0 AND c.code='WECHAT'
           AND EXISTS (SELECT 1 FROM pay_payment p WHERE p.channel=c.code)
           AND (c.config IS NULL OR NOT JSON_VALID(c.config))
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='历史微信渠道缺少可用配置，须恢复原配置后迁移';
    END IF;

    -- 预检全部完成后才执行变更。旧应用停用的配置不得因去掉 app 层而重新启用。
    ALTER TABLE pay_channel
        ADD COLUMN alias VARCHAR(64) NULL COMMENT '收银台展示别名',
        ADD COLUMN icon_url TEXT NULL COMMENT '渠道自定义图标',
        ADD COLUMN custom_fields JSON NULL COMMENT '自定义参数定义',
        ADD COLUMN order_notify_url VARCHAR(255) NULL COMMENT '支付成功业务通知地址',
        ADD COLUMN refund_notify_url VARCHAR(255) NULL COMMENT '退款业务通知地址',
        DROP INDEX uk_trade_pay_channel,
        MODIFY app_id BIGINT NULL COMMENT '历史原支付应用编号（新单商城配置为空）',
        ADD UNIQUE KEY uk_pay_channel_active ((IF(deleted=0,code,NULL)));
    UPDATE pay_channel c JOIN pay_app a ON a.id=c.app_id
       SET c.order_notify_url=a.order_notify_url,
           c.refund_notify_url=a.refund_notify_url,
           c.status=CASE WHEN a.status<>0 THEN 1 ELSE c.status END,
           c.update_time=c.update_time
     WHERE c.deleted=0;

    ALTER TABLE pay_payment
        ADD COLUMN refund_notify_url VARCHAR(255) NULL COMMENT '下单时冻结的业务退款通知地址',
        ADD COLUMN refund_notify_snapshot BOOLEAN NOT NULL DEFAULT FALSE COMMENT '是否已明确冻结退款通知地址，含明确无地址';
    -- 原支付/退款 notify_url 保持逐笔原快照；旧单未来首次退款仍用其原应用地址（含无地址）。
    UPDATE pay_payment p LEFT JOIN pay_app a ON a.app_key=p.app_key
       SET p.refund_notify_url=a.refund_notify_url,
           p.refund_notify_snapshot=TRUE,
           p.update_time=p.update_time;
END$$
DELIMITER ;
CALL migrate_single_store_payment();
DROP PROCEDURE migrate_single_store_payment;

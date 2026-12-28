-- 停止旧订单写入后执行一次。历史请求号包含冒号，客户端不可提交。
ALTER TABLE order_brokerage_withdraw
    ADD COLUMN request_no VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER user_id;
UPDATE order_brokerage_withdraw SET request_no=CONCAT('history:',id) WHERE request_no IS NULL;
ALTER TABLE order_brokerage_withdraw
    MODIFY COLUMN request_no VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '提现请求号，同一会员重试复用',
    ADD UNIQUE KEY uk_brokerage_withdraw_request(user_id,request_no);
ALTER TABLE order_brokerage_record
    ADD COLUMN settle_failures INT NOT NULL DEFAULT 0 COMMENT '佣金解冻累计失败次数' AFTER status,
    ADD COLUMN retry_after DATETIME(3) NULL COMMENT '失败后下次可重试时间' AFTER settle_failures;

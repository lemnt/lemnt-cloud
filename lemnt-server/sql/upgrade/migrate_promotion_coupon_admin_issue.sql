-- existing promotion database only; preserve this ledger when revoking coupons.
CREATE TABLE IF NOT EXISTS promotion_coupon_admin_issue (
    operator_id BIGINT NOT NULL COMMENT '后台操作员编号',
    request_no VARCHAR(64) NOT NULL COMMENT '同次确认生成的幂等请求编号',
    template_id BIGINT NOT NULL COMMENT '来源优惠券模板编号',
    template_rule_hash CHAR(64) NOT NULL COMMENT '确认时模板规则摘要',
    member_ids LONGTEXT NOT NULL COMMENT '确认的目标会员编号JSON数组',
    quantity INT NOT NULL COMMENT '每会员发券张数',
    outcomes LONGTEXT NOT NULL COMMENT '已完成会员结果JSON数组，撤回券后保留',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY(operator_id, request_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '后台优惠券批次幂等发放事实';

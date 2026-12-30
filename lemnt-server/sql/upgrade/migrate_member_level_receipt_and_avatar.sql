-- 会员库一次性升级：暂停旧版会员服务写入、备份后执行；不要重跑初始化脚本。
-- 预先核对现有 member_user.avatar 的定义与字符集，按原定义只扩大字段容量。
ALTER TABLE member_user MODIFY COLUMN avatar VARCHAR(500) NULL COMMENT '头像地址';

CREATE TABLE IF NOT EXISTS member_level_assign_receipt (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    user_id BIGINT NOT NULL COMMENT '会员编号',
    request_no VARCHAR(64) NOT NULL COMMENT '等级分配幂等请求号',
    audit VARCHAR(500) NOT NULL COMMENT '原请求等级及原因',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '登记时间',
    UNIQUE KEY uk_member_level_assign_receipt(user_id,request_no),
    FOREIGN KEY(user_id) REFERENCES member_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='等级分配命令回执（含无变更结果）';

-- 不修改既有权益流水、不回填历史命令。升级前的真实等级变更仍按原经验流水去重。

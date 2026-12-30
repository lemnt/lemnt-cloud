-- lemnt_member：最终表结构初始化。仅用于建库，不提供存量升级或历史回填。
-- 本服务没有必须预置的业务数据；菜单、字典与默认参数归system，本次保持原样。
-- 会话由 auth+网关+Redis 承载、短信验证码与第三方登录当前不实现；
-- 原 member_session/member_login_attempt/member_sms_* 表仍无代码引用，保持移除（见 docs/yudao-missing-tables.md）；
-- member_social_user 于 2026-11-27 按「会员社交对齐源侧」决议重建，替换原 member_wechat。

CREATE TABLE IF NOT EXISTS member_level (
    id BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    name VARCHAR(80) NOT NULL UNIQUE COMMENT '名称',
    level INT NOT NULL UNIQUE COMMENT '会员等级序号',
    experience BIGINT NOT NULL COMMENT '升级所需经验门槛；多等级共享同一门槛为合法配置，不设唯一约束',
    discount_percent INT NOT NULL COMMENT '等级折扣百分比，100表示不打折',
    icon VARCHAR(500) COMMENT '图标地址',
    background_url VARCHAR(500) COMMENT '等级背景图片地址',
    status INT NOT NULL DEFAULT 1 COMMENT '等级状态：1启用、0停用',
    create_time DATETIME NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_time DATETIME NULL COMMENT '修改时间',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    CONSTRAINT chk_member_level_status CHECK(status IN (0,1)),
    CONSTRAINT chk_member_level_discount CHECK(discount_percent BETWEEN 1 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员等级';

CREATE TABLE IF NOT EXISTS member_group (
    id BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    name VARCHAR(80) NOT NULL UNIQUE COMMENT '名称',
    remark VARCHAR(500) COMMENT '备注说明',
    status INT NOT NULL COMMENT '分组状态：1启用、0停用',
    create_time DATETIME NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_time DATETIME NULL COMMENT '修改时间',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    CONSTRAINT chk_member_group_status CHECK(status IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员分组';

CREATE TABLE IF NOT EXISTS member_tag (
    id BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    name VARCHAR(80) NOT NULL UNIQUE COMMENT '名称',
    remark VARCHAR(500) COMMENT '备注说明',
    create_time DATETIME NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_time DATETIME NULL COMMENT '修改时间',
    update_by VARCHAR(64) NULL COMMENT '修改人'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员标签';

CREATE TABLE IF NOT EXISTS member_sign_in_config (
    id BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    `day` INT NOT NULL COMMENT '连续签到第几天',
    point BIGINT NOT NULL COMMENT '本档签到奖励积分',
    experience BIGINT NOT NULL COMMENT '本档签到奖励经验',
    status INT NOT NULL COMMENT '规则状态：1启用、0停用',
    create_time DATETIME NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_time DATETIME NULL COMMENT '修改时间',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    UNIQUE KEY uk_member_sign_config_day(`day`),
    CONSTRAINT chk_member_sign_config_status CHECK(status IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员连续签到奖励规则';

CREATE TABLE IF NOT EXISTS member_user (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '会员编号',
    nickname VARCHAR(80) NOT NULL COMMENT '会员昵称',
    mark VARCHAR(255) NULL COMMENT '后台会员备注',
    name VARCHAR(30) NULL COMMENT '名称',
    area_id INT NULL COMMENT '行政区划编号',
    login_date DATETIME NULL COMMENT '最近登录时间',
    login_ip VARCHAR(50) NULL COMMENT '最近登录IP',
    mobile VARCHAR(24) NULL COMMENT '手机号码',
    password VARCHAR(100) NULL COMMENT '密码哈希',
    email VARCHAR(254) NULL COMMENT '电子邮箱',
    avatar VARCHAR(500) NULL COMMENT '头像地址',
    status TINYINT NOT NULL DEFAULT 1 COMMENT '会员状态：1启用、0停用',
    points BIGINT NOT NULL DEFAULT 0 COMMENT '当前积分余额',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '修改时间',
    PRIMARY KEY(id),
    UNIQUE KEY uk_member_mobile(mobile),
    UNIQUE KEY uk_member_email(email),
    KEY idx_member_status(status),
    experience BIGINT NOT NULL DEFAULT 0 COMMENT '当前累计经验余额',
    level_id BIGINT NULL COMMENT '会员等级编号',
    group_id BIGINT NULL COMMENT '会员分组编号',
    sex INT NULL COMMENT '性别：0未知、1男、2女',
    birthday DATE NULL COMMENT '出生日期',
    CONSTRAINT fk_member_level FOREIGN KEY(level_id) REFERENCES member_level(id),
    CONSTRAINT fk_member_group FOREIGN KEY(group_id) REFERENCES member_group(id),
    CONSTRAINT chk_member_user_status CHECK(status IN (0,1)),
    CONSTRAINT chk_member_user_sex CHECK(sex IS NULL OR sex IN (0,1,2))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='会员基础信息';

CREATE TABLE IF NOT EXISTS member_address (
    id BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    user_id BIGINT NOT NULL COMMENT '会员编号',
    name VARCHAR(80) NOT NULL COMMENT '名称',
    mobile VARCHAR(24) NOT NULL COMMENT '手机号码',
    area_id BIGINT NOT NULL COMMENT '行政区划编号',
    detail_address VARCHAR(500) NOT NULL COMMENT '详细地址',
    default_status BOOLEAN NOT NULL DEFAULT FALSE COMMENT '是否默认收货地址',
    create_time DATETIME NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_time DATETIME NULL COMMENT '修改时间',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    FOREIGN KEY(user_id) REFERENCES member_user(id),
    KEY idx_member_address_owner(user_id),
    CONSTRAINT chk_member_address_default CHECK(default_status IN (0,1)),
    UNIQUE KEY uk_member_address_one_default ((CASE WHEN default_status = 1 THEN user_id ELSE NULL END))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员收货地址';

CREATE TABLE IF NOT EXISTS member_tag_link (
    member_id BIGINT NOT NULL COMMENT '会员编号',
    tag_id BIGINT NOT NULL COMMENT '会员标签编号',
    PRIMARY KEY(member_id,tag_id),
    FOREIGN KEY(member_id) REFERENCES member_user(id),
    FOREIGN KEY(tag_id) REFERENCES member_tag(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员标签关联';

CREATE TABLE IF NOT EXISTS member_level_record (
    id BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    user_id BIGINT NOT NULL COMMENT '会员编号',
    level_id BIGINT NULL COMMENT '会员等级编号',
    user_experience BIGINT NOT NULL COMMENT '变更后会员经验余额',
    experience BIGINT NULL COMMENT '源记录经验：自动变更取等级门槛，手工调整取经验差值；历史未知为空',
    level INT NULL COMMENT '变更时等级序号快照',
    discount_percent INT NULL COMMENT '变更时等级折扣百分比快照',
    remark VARCHAR(500) NOT NULL COMMENT '备注说明',
    description VARCHAR(500) NULL COMMENT '描述说明',
    create_time DATETIME NOT NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    update_time DATETIME NULL COMMENT '修改时间',
    FOREIGN KEY(user_id) REFERENCES member_user(id),
    KEY idx_member_level_record(user_id,id)
) DEFAULT CHARSET=utf8mb4 ENGINE=InnoDB COMMENT '会员等级变更记录';

CREATE TABLE IF NOT EXISTS member_level_assign_receipt (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    user_id BIGINT NOT NULL COMMENT '会员编号',
    request_no VARCHAR(64) NOT NULL COMMENT '等级分配幂等请求号',
    audit VARCHAR(500) NOT NULL COMMENT '原请求等级及原因',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '登记时间',
    UNIQUE KEY uk_member_level_assign_receipt(user_id,request_no),
    FOREIGN KEY(user_id) REFERENCES member_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='等级分配命令回执（含无变更结果）';

CREATE TABLE IF NOT EXISTS member_sign_in_record (
    id BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    user_id BIGINT NOT NULL COMMENT '会员编号',
    sign_date DATE NOT NULL COMMENT '签到业务日期',
    `day` INT NOT NULL COMMENT '连续签到第几天',
    point BIGINT NOT NULL COMMENT '本次签到实际奖励积分',
    experience BIGINT NOT NULL COMMENT '本次签到实际奖励经验',
    create_time DATETIME NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    update_time DATETIME NULL COMMENT '修改时间',
    UNIQUE KEY uk_member_sign_date(user_id,sign_date),
    FOREIGN KEY(user_id) REFERENCES member_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员每日签到记录';

CREATE TABLE IF NOT EXISTS member_point_record (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    user_id BIGINT NOT NULL COMMENT '会员编号',
    biz_id VARCHAR(64) NOT NULL COMMENT '业务关联编号',
    biz_type INT NULL COMMENT '积分业务数值类型，历史未知为空',
    title VARCHAR(255) NULL COMMENT '标题',
    description VARCHAR(500) NULL COMMENT '描述说明',
    point BIGINT NOT NULL COMMENT '本次积分变更量，收入为正、支出为负',
    total_point BIGINT NOT NULL COMMENT '变更后积分余额',
    biz_code VARCHAR(40) NOT NULL COMMENT '幂等业务代码',
    reason VARCHAR(500) NOT NULL COMMENT '业务原因说明',
    create_time DATETIME NOT NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    update_time DATETIME NULL COMMENT '修改时间',
    UNIQUE KEY uk_member_point_request(user_id,biz_code,biz_id),
    KEY idx_member_point_user(user_id,id),
    FOREIGN KEY(user_id) REFERENCES member_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员积分变更流水';

CREATE TABLE IF NOT EXISTS member_experience_record (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    user_id BIGINT NOT NULL COMMENT '会员编号',
    biz_id VARCHAR(64) NOT NULL COMMENT '业务关联编号',
    biz_type INT NULL COMMENT '经验业务数值类型，历史未知为空',
    title VARCHAR(255) NULL COMMENT '标题',
    description VARCHAR(500) NULL COMMENT '描述说明',
    experience BIGINT NOT NULL COMMENT '本次经验变更量，增加为正、扣减为负',
    total_experience BIGINT NOT NULL COMMENT '变更后经验余额',
    biz_code VARCHAR(40) NOT NULL COMMENT '幂等业务代码',
    reason VARCHAR(500) NOT NULL COMMENT '业务原因说明',
    create_time DATETIME NOT NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    update_time DATETIME NULL COMMENT '修改时间',
    UNIQUE KEY uk_member_experience_request(user_id,biz_code,biz_id),
    KEY idx_member_experience_user(user_id,id),
    FOREIGN KEY(user_id) REFERENCES member_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员经验变更流水';

CREATE TABLE IF NOT EXISTS member_social_user (
    member_id BIGINT NOT NULL COMMENT '会员编号',
    social_type VARCHAR(32) NOT NULL COMMENT '社交类型：wechat_mini微信小程序、wechat_mp微信公众号',
    open_id VARCHAR(64) NOT NULL COMMENT '社交平台用户标识，同一类型下唯一',
    nickname VARCHAR(80) NULL COMMENT '社交平台昵称',
    avatar VARCHAR(255) NULL COMMENT '社交平台头像地址',
    create_time DATETIME NULL COMMENT '创建时间',
    create_by VARCHAR(64) NULL COMMENT '创建人',
    update_time DATETIME NULL COMMENT '修改时间',
    update_by VARCHAR(64) NULL COMMENT '修改人',
    PRIMARY KEY(member_id,social_type),
    UNIQUE KEY uk_member_social_open_id(social_type,open_id),
    FOREIGN KEY(member_id) REFERENCES member_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '会员社交账号绑定，替换原 member_wechat；登录链取 wechat_mini 类型';

CREATE TABLE IF NOT EXISTS member_benefit_action (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    order_no VARCHAR(64) NOT NULL COMMENT '交易订单业务编号',
    biz_key VARCHAR(64) NOT NULL COMMENT '动作业务键，支付动作为订单号，售后动作为售后单号',
    action VARCHAR(16) NOT NULL COMMENT '权益动作：PAID发放、AFTER_SALE售后冲减',
    snapshot_hash CHAR(64) NOT NULL COMMENT '请求内容规范化SHA256，同号不同内容拒绝',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '记录时间',
    UNIQUE KEY uk_member_benefit_action(order_no,biz_key,action),
    KEY idx_member_benefit_order(order_no),
    KEY idx_member_benefit_probe(biz_key,action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '订单会员权益处理流水；替代通用消息收件箱承担权益幂等与探针';


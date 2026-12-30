-- 商品库执行，创建草稿请求号由新版管理端生成；不要清除未过期回执后继续重放。
CREATE TABLE IF NOT EXISTS product_spu_create_receipt (
    operator_id BIGINT NOT NULL COMMENT '创建管理员',
    request_no VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '商品草稿请求编号',
    fingerprint CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '原请求摘要',
    result_json LONGTEXT NULL COMMENT '首次成功的商品回执，与商品同事务提交',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY(operator_id, request_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '商品创建幂等回执';

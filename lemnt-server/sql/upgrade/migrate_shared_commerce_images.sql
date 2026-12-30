-- 仅用于既有 lemnt_system；先检查同名表，已存在须核对 SHOW CREATE TABLE，不重复执行。
CREATE TABLE sys_commerce_image (
    id BIGINT NOT NULL AUTO_INCREMENT,
    owner_id BIGINT NOT NULL,
    scope VARCHAR(16) NOT NULL DEFAULT 'COMMERCE',
    display_name VARCHAR(120) NOT NULL,
    bucket VARCHAR(63) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    object_key VARCHAR(150) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    object_url VARCHAR(500) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    media_type VARCHAR(16) NOT NULL,
    byte_size INT NOT NULL,
    state VARCHAR(12) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_commerce_image_url (object_url),
    KEY ix_commerce_image_page (scope,state,id),
    KEY ix_commerce_image_owner (scope,state,owner_id,id),
    CHECK (owner_id > 0 AND scope='COMMERCE' AND byte_size BETWEEN 1 AND 5242880),
    CHECK (media_type IN ('image/jpeg','image/png') AND state IN ('PENDING','ACTIVE','ARCHIVED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='显式上传并共享的商城运营图片；归档不删除对象';

-- 仅尚未执行装修发布快照迁移的旧 promotion 数据库需执行；已升级数据库无需重跑。
-- 先备份并停止全部旧版本 promotion 实例的装修写入；旧实例不使用发布状态互斥。
-- 只将此前已启用模板的一份状态转换为初始发布版本；原草稿内容不覆盖。
-- 若旧并发缺陷导致多个模板标记启用，按 used_time、id 从新到旧选择唯一版本。
-- 历史组件内容照原样保留；之后再次发布必须通过新组件配置校验。
-- 新库已包含这些表，本脚本也可在新库执行；重复执行不产生额外发布版本。

CREATE TABLE IF NOT EXISTS promotion_diy_release (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '发布版本编号',
    template_id BIGINT NOT NULL COMMENT '草稿模板编号',
    version_no INT NOT NULL COMMENT '同模板发布序号',
    published_time DATETIME(3) NOT NULL COMMENT '版本发布时间',
    name VARCHAR(100) NOT NULL COMMENT '发布时模板名称',
    remark VARCHAR(255) NULL COMMENT '发布时备注',
    preview_pic_urls LONGTEXT NOT NULL COMMENT '发布时预览图片JSON数组',
    property LONGTEXT NOT NULL COMMENT '发布时模板属性JSON',
    UNIQUE KEY uk_diy_release_template_version(template_id,version_no),
    CONSTRAINT fk_diy_release_template FOREIGN KEY(template_id) REFERENCES promotion_diy_template(id),
    CONSTRAINT chk_diy_release_version CHECK(version_no > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '不可变装修模板发布版本';

CREATE TABLE IF NOT EXISTS promotion_diy_release_page (
    release_id BIGINT NOT NULL COMMENT '发布版本编号',
    page_id BIGINT NOT NULL COMMENT '发布时草稿页面编号',
    name VARCHAR(100) NOT NULL COMMENT '发布时页面名称',
    remark VARCHAR(255) NULL COMMENT '发布时备注',
    preview_pic_urls LONGTEXT NOT NULL COMMENT '发布时预览图片JSON数组',
    property LONGTEXT NOT NULL COMMENT '发布时页面属性JSON',
    PRIMARY KEY(release_id,page_id),
    UNIQUE KEY uk_diy_release_page_name(release_id,name),
    CONSTRAINT fk_diy_release_page_release FOREIGN KEY(release_id) REFERENCES promotion_diy_release(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '不可变装修页面发布版本';

CREATE TABLE IF NOT EXISTS promotion_diy_state (
    id TINYINT NOT NULL PRIMARY KEY COMMENT '唯一状态行固定编号1',
    release_id BIGINT NULL COMMENT '当前启用版本编号',
    CONSTRAINT chk_diy_state_singleton CHECK(id = 1),
    CONSTRAINT fk_diy_state_release FOREIGN KEY(release_id) REFERENCES promotion_diy_release(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '装修当前生效版本及事务互斥状态';

INSERT IGNORE INTO promotion_diy_state(id,release_id) VALUES (1,NULL);

START TRANSACTION;
SELECT id FROM promotion_diy_state WHERE id=1 FOR UPDATE;

-- MySQL 禁止在 INSERT 的子查询中读取同一目标表，先在互斥事务内保存判断结果。
SET @diy_existing_versions = (SELECT COUNT(*) FROM promotion_diy_release);

INSERT INTO promotion_diy_release
    (template_id,version_no,published_time,name,remark,preview_pic_urls,property)
SELECT t.id,1,COALESCE(t.used_time,CURRENT_TIMESTAMP(3)),t.name,t.remark,t.preview_pic_urls,t.property
FROM promotion_diy_template t
INNER JOIN promotion_diy_state s ON s.id=1
WHERE t.used=1 AND s.release_id IS NULL AND @diy_existing_versions=0
ORDER BY t.used_time DESC,t.id DESC
LIMIT 1;

SET @diy_seed_inserted = ROW_COUNT();
SET @diy_seed_release = IF(@diy_seed_inserted=1,LAST_INSERT_ID(),NULL);

INSERT INTO promotion_diy_release_page
    (release_id,page_id,name,remark,preview_pic_urls,property)
SELECT r.id,p.id,p.name,p.remark,p.preview_pic_urls,p.property
FROM promotion_diy_page p
INNER JOIN promotion_diy_release r ON r.template_id=p.template_id
WHERE r.id=@diy_seed_release;

UPDATE promotion_diy_state
SET release_id=@diy_seed_release
WHERE id=1 AND release_id IS NULL AND @diy_seed_release IS NOT NULL;

-- 与旧客户端兼容；当前状态已统一读 release 指针，used 仅是镜像。非生效模板的历史启用时间保留。
-- 没有可验证的发布指针时不抹除旧标记；上层阻断异常状态，供维护人员核验。
UPDATE promotion_diy_template t
INNER JOIN promotion_diy_state s ON s.id=1
INNER JOIN promotion_diy_release r ON r.id=s.release_id
INNER JOIN promotion_diy_template active_template ON active_template.id=r.template_id
SET t.used=IF(t.id=r.template_id,1,0),
    t.used_time=IF(t.id=r.template_id,COALESCE(t.used_time,r.published_time),t.used_time);

COMMIT;

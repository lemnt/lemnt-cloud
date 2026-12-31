# 商城共享素材库：上传、选用、归档

对照 CRMEB Java `eb_system_attachment` 与附件列表/删除能力，新增的是**明确选入的公共商品运营图片目录**。它不是整个桶的浏览器；个人头像、客服/评价附件、公告、手填 URL、历史装修图片都不自动登记。沿用当前单商城边界；将来若引入多商户，需要先增加商户范围与隔离，不能沿用单商城共享查询。

## 实际入口与权限

- 商品主图、装修组件图片、轮播图编辑中的「共享素材库」可以按名称检索、分页、使用图片；紧凑 SKU 单元格不重复堆叠按钮。普通上传/手填地址及当前草稿图片复用保持独立。只有在图库点击「上传至共享库」才对同事共享。
- 网关 `/system/files/commerce-images` 复用后台 system 路由（不是会员文件上传路径）。每个方法分别使用既有 `product:spu:add/edit`、`mall:promotion:create/update` 中任一权限。没有新菜单、角色、系统管理权限或公共白名单。没有这些权限，前端不加载图库，后端不返回目录。
- POST multipart 仅接受 `file`；操作者来自认证上下文，而非请求。名称仅供检索，不参与对象键生成；拒绝路径、控制字符及超长名称。客户端不能把任意地址、对象键、桶、归属人或归档状态登记为资产。
- GET 分页：`pageNum/pageSize/keyword/archived`；最大 50 行，名称字面量匹配，按 ID 倒序。正常浏览只见 ACTIVE；“我的归档”仅返回操作者自己的 ARCHIVED。选择时按精确字符串 ID 再 GET，防止误填已归档的过期结果。字段只返回 ID、名称、URL、真实类型/大小、登记时间和是否本人上传。
- `PUT /{id}/archive`、`PUT /{id}/restore` 仅限上传者，均幂等。归档是移出选择器，**不撤销已公开地址、不会删除对象**，也不是隐私擦除。没有物理删除接口，也不声称系统能追踪所有外部复制。

## 服务端及数据

在 system 文件服务新增 `sys_commerce_image`，MySQL 8；建表无历史回填，无跨库外键。持久记录上传者、固定 COMMERCE scope、桶/对象键/公开地址（按字节唯一）、名字、实际大小/类型、状态和时间；正常分页和本人归档各有索引。新库用 `lemnt-server/sql/lemnt_system.sql`；既有 system 库先检查是否存在同名表，对照 `SHOW CREATE TABLE`，若不存在运行 `sql/upgrade/migrate_shared_commerce_images.sql`。**不要在同一库重复执行或直接重跑初始化。** 先 DDL，后文件服务，再前端；回滚应用保留目录/对象。

1. 校验为 JPG/PNG；JDK 解码（最多 800 万像素），再重新编码，丢弃附带元数据和尾随内容，不传播伪装扩展名/声明 MIME。输入和输出同时受 5 MiB 与既有 `upload.image.max-size` 较小值限制；每实例最多同时解码两张，忙时明确返回 429。图片重编码可能改变文件大小，JPEG 可能轻微有损。
2. 对象键为服务端生成的 `commerce-images/{ownerId}/{实际输出摘要}.{规范扩展名}`。要求配置可信 HTTPS 公开基址，拒绝内嵌凭据、查询参数或非法桶名。公开基址只是展示地址而非客户端提供的存储目标。对象通过现有配置的 MinIO 客户端写入；无需外部来源 URL 或 URL 抓取。
3. 先登记 PENDING，再写对象；写成功才转 ACTIVE，不让数据库事务横跨 OSS。并发或失败可重传相同图片，登记唯一且可收敛；待处理对象没有公开查询入口。收到重试时不自动复活 ARCHIVED。已有图片在更新公共域名/桶配置、对象过期及备份时由运营按历史 URL 保留；建议为 `commerce-images/` 禁止过期及独立删除，以免业务引用失效。

## 引用核对（只读、按业务库）

已保存的商品图片与装修快照继续引用 URL，不把“点过使用”当作已发布引用。排查时用已有只读账号，在 system 库按**准确素材 ID**取 `object_url`。在商品库、营销库各自的会话以参数绑定为 `@asset_url`，分别执行：

- `lemnt-server/ops/commerce-image-product-usage.sql`：SPU 主图/轮播 JSON、SKU 主图、分类、品牌。
- `lemnt-server/ops/commerce-image-promotion-usage.sql`：Banner、装修草稿模板/页面与不可变发布模板/页面；按已发布指针区分当前与历史版本，匹配实际 JSON 值，不按 URL 文本子串猜测。

这是可核对的分域引用清单，**不是全网引用总数**；手填富文本、缓存、截图、第三方页面等不在清单内。即使返回零行也不能证明可物理删除。诊断可能扫描 JSON，仅在只读副本或低峰手动执行，不在每次列表渲染时扫描多库；服务账号不需要跨库权限。

## 可复测证据

构建 `lemnt-system-start` 后，在仓库根用 Java 17 运行 `bash lemnt-server/ops/qa/shared-images/verify.sh`，需本地已缓存 `mysql:8.0`、`cgr.dev/chainguard/minio:latest`。脚本仅在 127.0.0.1 临时端口创建两个无主机挂载的合成数据容器并自动清理；可验证真实 MySQL 8.0.46、MinIO、权限切面、控制器、事务和 Mapper。另有 6 项前端请求契约测试与独立 Chrome 模拟接口交互验证。生产 CDN 可达性、实际集群、微信真机及既有私有 OSS 数据 **未验证**。

本次独立验证：Java 17 system 构建 8/8 模块、本地后台 632/632、类型检查和改动文件 ESLint 均通过。隔离 MySQL + MinIO + Tomcat 37 项通过（含真实 HTTP multipart、忽略伪造 owner、控制器级权限和幂等归档）；另验证了只读引用查询区分当前/历史、排除相似 URL 及无效旧 JSON。浏览器交互使用合成会话与模拟 API，不代表生产网关认证验证。

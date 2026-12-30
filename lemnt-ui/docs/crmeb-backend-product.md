# 商品域：CRMEB 与 LEMNT 的数据库和服务端对照

**范围。** LEMNT 基线 `cf4b25fc`；参照 [CRMEB Java 单商户开源后端 31bb30dd](https://github.com/crmeb/crmeb_java/tree/31bb30dd240dc1168c7eeef065edf36b9700022e/backend)。核对该版 `sql/Crmeb_v3.1.sql`、Java Controller、Service 及 Mapper；它证明不了另一个 v8 演示站的内部结构。本轮改的是购买评价来源、会员与商品的关系约束、真实读接口；没有因为页面上多一个框就新增表。

## 逐项取舍

| 领域 | CRMEB 物证 | LEMNT 物证及结论 |
|---|---|---|
| 商品上下架、回收站 | `eb_store_product.is_show/is_recycle/is_del`；`StoreProductServiceImpl#deleteProduct/reStoreProduct` | **保留** `product_spu.status` 的 ON_SHELF、OFF_SHELF、RECYCLED、DELETED，已有 CHECK；`ProductManagementService#recycle/restore/delete` 与 `ProductSpuGatewayImpl#shelf` 限制当前状态。没有增加三个可以互相矛盾的布尔值。 |
| 分类、品牌 | `eb_category`、`eb_store_product.cate_id` 与 `eb_store_product_cate(product_id,cate_id)` | **保留** `product_spu.category_id/brand_id` 外键、`product_category.parent_id` 自关联与父分类排序索引。分类表、上级或品牌停用后，目录展示与可购买性是两条规则（`ProductSpuMapper.xml#storeCatalogVisible/storePurchaseEnabled`）。多分类挂靠会影响促销适用范围、后台类目迁移、统计归属，**待业务决策**，不补一份逗号串。 |
| 规格、SKU 与属性 | `eb_store_product_attr/attr_value`：同商品的属性名、`suk`、活动类型、库存价格；`StoreProductServiceImpl#save/update`；`eb_store_product_rule.rule_value` + `StoreProductRuleController` 管整组模板，而非单个属性 | **保留** `product_spec` 名称唯一、`product_spec_value(spec_id,name)` 唯一、`product_sku(spu_id,variant_key)` 唯一、每 SPU 仅一个默认 SKU。笛卡尔组合对应真实 SKU；`ProductCatalogService#updateSpu` 用 editVersion 及显式移除清单，不让旧编辑覆盖删掉别人新增的行。规格字典≠整组模板；频繁跨品类复用的证据不足，**不新增模板表**。如引入，应复用字典 ID，应用模板时复制选择，模板修改不能重写已售 SKU。 |
| 展示参数、标签、保障 | `eb_store_product_attr_option`、`eb_store_product_guarantee` 名称/图标/条款/启停、`eb_store_product.guarantee_ids`；`StoreProductGuaranteeController` 有独立管理动作 | **保留** 已有 `product_spu.display_parameters` JSON（名称和值，有顺序、不参与定价或库存）。保证条款不等于展示参数；未确认售后承诺主体、生效版本与购买时固化范围，不录入看似可履约的“保障”。商品标签需要被搜索、陈列或活动订阅的合同；不拿会员标签或虚拟推荐标记充数。 |
| 价格、销量、库存 | `eb_store_product` 有商品级 price/stock/sales/ficti；`eb_store_product_attr_value` 有 SKU 库存价格；`StoreProductAttrValueServiceImpl#operationStock` | **保留** SKU 为价格/可用库存来源，消费者最低价只含可见上架 SKU，后台库存口径包含未删 SKU；净销量不叠加虚拟销量。订单用 `ProductInventoryService#reserveStock/confirmSale/releaseStock/returnStock`、`product_stock_reservation(reservation_no,product_id)` 唯一键、数量比对与本地事务；独立人工调库存有 `product_stock_adjustment(request_no,sku_id)` 收据。没有新增商品级“第二份可改库存”，没有把商品 SQL 事务当成跨服务分布式事务。 |
| 收藏和足迹 | `eb_store_product_relation` 对 (uid,product_id,type,category) 唯一；`StoreProductRelationServiceImpl#all/add/delete` 做关系写入 | **本轮修复。** LEMNT 的收藏与足迹语义不同，保留 `product_favorite/product_browse_history` 两表：前者可取消重加，后者重排、有上限、会员隐藏与逻辑删除是两种状态。两表原来的 (user_id,spu_id,deleted) 只是普通索引；新增“仅活跃关系唯一”，保留任意多条已逻辑删除历史。写入不再接受不存在或不可见的 SPU。 |
| 评价、商家回复、统计 | `eb_store_product_reply` 有 uid/oid/product_score/service_score，`ProductController#getReplyList/getReplyCount` → `ProductServiceImpl#getReplyCount` → `StoreProductReplyServiceImpl#getH5Count`；后台同时存在 `StoreProductReplyController` 调用的 `virtualCreate` | **本轮修复。** 公开分页/新增统计只认可有订单来源、有正文的会员购买评价，不把商家自评或系统补单的空正文五星当买家口碑。保留合法订单评价、匿名处理、商家回复、真实旧订单号；历史事实不删。参照真实分组计数，不复刻虚拟评价。 |

## 修复如何生效

1. **会员关联写入与读模型。** `POST /app/favorites` 与 `POST /app/browse-historys` 都从认证上下文取会员，沿用覆盖提交/回滚的会员锁，入库前使用公开目录的可见性判定。非公开、仅隐藏 SKU、缺失三种情况均返回 404；缺货但仍在目录展示的商品可以收藏/记录，库存不足不是商品不存在。收藏重复维持 409。会员列表只用带有 SPU/SKU 上架约束的**同一条 SQL**取名称、图、最低价，不分两次查公开性和后台名称。后来下架不会删掉已有关系；会员端返回空的当前商品字段，仍可取消或隐藏。受保护后台的商品关联查询继续查看原有范围；无会员身份不会把本人分页退化为“全部会员”。
2. **订单评价来源。** 公开条件：商品在目录可见；评价 visible、未逻辑删、member_id>0、有非空正文，并且有正的 `order_item_id` **或**非空白旧业务订单号。新买家投稿仍由订单服务验证归属并走商品域私有 RPC，数据库 `uk_mall_comment_order_item` 保证一订单项一条；本改动不是放宽写入条件。历史无订单项但有旧订单号的真实内容保留。两种订单凭据都没有时仅可审计，不会猜测或跨订单补绑定。私有 `ProductCommentService#saveSystem` 要求固定空正文，保留交易侧收尾但新写不再设公开；旧空正文记录不推断成用户主动打分。
3. **公开 API**：`GET /app/comments/summary?spuId=…` → `R.data={total,good,neutral,poor}`；评分 ≥4、=3、<3，只按既有综合分，不改变两项分数的合成规则。同一公开谓词供分页与一条 SQL 的 COUNT 聚合使用，不累加分页、不按样本比例伪造好评率。未知/非公开 SPU 与没有评价均返回四个 0；非法 ID 为 400。小程序评价筛选展示真实数量；旧服务或统计读取失败时退回无数字标签，列表仍可用。网关仅增商品 GET/预检路由，没有向订单服务投稿路径 `POST /mall/app/comments` 增加匿名权限。
4. **剔除虚拟评价，不破坏历史。** 后台不再展示“新增自评”；旧 `POST /comments` 路径及历史权限标识保留，过鉴权且入参合法的旧请求明确返回 410，**不会写新行**。会员投稿、管理员查看/回复/隐藏有效评价不变。原商家自评和来源不完整记录在后台“仅后台可见”，不能通过旧客户端再设为公开（409）；管理端按显示/隐藏筛选与实际规则一致。未变更系统管理菜单/角色、未批量修改旧记录。
5. **交付边界。** 用户关系不加跨服务会员 FK，不新增一个跨库主表，也不直接删除历史孤儿数据。本次事实判断以商品库已存且由既有交易写入契约支持的购买依据为准，不声称逐条重新认证生产历史。如需导入“购买者只点星不写正文”的外部评价，须先约定可验证的来源字段；当前不会默计为真实好评。

## 已有商品库的迁移

- 脚本 [migrate_product_member_relation_uniqueness.sql](../../lemnt-server/sql/upgrade/migrate_product_member_relation_uniqueness.sql)；空库用 [lemnt_product.sql](../../lemnt-server/lemnt-product/sql/lemnt_product.sql)，**二者二选一**。
- 上线前分别执行脚本前两条 SELECT。两者都应无结果；有结果先停，人工核实活跃重复行，不要删数据“通过升级”。检查 `SHOW CREATE TABLE`：若已有同等约束不要重建；同名异义或同名生成列不同表达式需先人工处理。
- 每表独立加 VIRTUAL `active_spu_id = CASE WHEN deleted=FALSE THEN spu_id END`，再建唯一 (user_id,active_spu_id)。MySQL 允许多条 NULL，所以历史删除不冲突；`user_deleted` 只是用户看不到，后台仍是同一条足迹。显式 INPLACE、LOCK=NONE；环境不支持则失败，不让引擎自动回退为拷表。索引仍需读全表、申请元数据锁；先评估规模和锁等待，于低峰执行。
- 四条 ALTER 独立提交；中断或预检后产生新冲突时，索引创建会报错、不自动清洗。重跑前逐表核对已存在的列和索引。先完成两表约束，再发商品服务及网关，最后发客户端。回退应用不要求先拆约束；本轮无 DROP 或存量数据回填。

## 验证与边界

- **PASS** Java 17，商品 + 网关及依赖 13 个 Maven 模块编译/打包；另用 Controller/执行器、MyBatis 真映射、MySQL 8.0.46 一次性合成库验证 **36 项**：含 4 档计数与分页总数相合、商家/空正文系统/无依据排除、旧业务订单号保留、管理员不能重新公开、匿名、无 SPU/草稿/SKU 隐藏、会员隔离、下架后移除、重复收藏、两个 JDBC 连接同时插入只能一个成功、历史删除仍保留。
- **PASS** 旧 schema + 分步升级与空库新装的两表唯一索引和生成列表达式一致；含旧活跃重复记录的试验明确 1062，原两条完整保留。首次试验中函数索引混合 ALTER 被 MySQL 8.0.46 拒绝；交付的是实际验证通过的分步 DDL。
- **PASS** 新网关固定 GET/OPTIONS 路由解析与 20 组实际鉴权方法/路径匹配。H2/MyBatis 复跑已有商品回归（SKU CAS 明确移除、创建请求并发重放、属性参数、公开价格、实际销量和旧字段兼容）。
- **PASS** 后台 TypeScript 与 625 个测试；小程序 228 个测试，含评价页真实筛选数量与旧统计接口失败的降级。
- **NOT RUN** 生产数据库、真实 Redis 多节点锁、Nacos 或真实跨进程订单/支付/网关、微信真机及生产流量/耗时。MySQL 测试的请求入口是实际 Java Controller，不是一次已经部署的公网 HTTP 验证；库存原有事务不等于真实多服务压测。

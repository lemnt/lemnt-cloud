# 商城装修工作台

## 运营流程

1. 在 **装修 → 装修管理** 新建模板，并自动生成「首页」「我的」核心页。
2. 装修列表可按模板名称和真实使用状态筛选。「页面管理」进入所选模板独立的全宽页面列表（URL 保留 templateId），支持按页面名称查询和返回模板列表。通过「装修」进入独立工作台，返回后仍定位原模板。左侧选择组件，中间为手机宽度预览及顺序调整，右侧修改组件内容。支持拖拽排序、上下移动、复制、删除、撤销/重做，并保留原始 JSON 的查看及导入方式。
3. 保存草稿。草稿允许尚未完整的配置，待发布问题在工作台提示。线上仍读取上次发布的不可变版本。
4. 返回管理列表，确认模板所有页面均保存并通过业务校验后，点击「发布启用」或「重新发布」。后台在事务中保存整套模板及页面快照并切换唯一生效版本。
5. 「发布历史」展示版本号、发布时间和当前生效标记；回滚只切换线上快照，当前编辑草稿不会被覆盖。

模板资料、页面资料继续使用小表单。不可编辑的角色只能使用有权限的只读入口；已发布过的模板保留历史版本，核心页不可删除、改名或移出模板。

## 组件数据契约

页面属性为 JSON 对象：`components` 是有序数组，元素由 `id`（组件类型）、`key`（唯一实例标识，旧配置允许缺失）、`property`（业务属性）组成。兼容现有字段和额外元数据；发布检查组件结构、安全链接、数量及字段类型。

基础组件：Carousel、ImageBar、TitleBar、NoticeBar、MenuGrid、Divider。商品/分类/优惠券/秒杀/拼团组件分别是 ProductList、CategoryGrid、CouponList、SeckillList、CombinationList，属性 `ids` 为真实业务对象的十进制 Long 字符串数组，最多 20 个。不保存仿造的商品价格或库存。预览为组件布局预览；小程序根据已选 ID、当前会员权限和实际业务响应加载实时数据，无法获取时降级至原生业务入口并给出提示，不虚构结果。

小程序商城首页、我的及 `/pages/diy/index?id=页面编号` 使用共享渲染器，只读取当前已发布快照。商城搜索、促销活动入口和会员原有功能保留。无版本或无组件时保留原生页面。

## 数据库及部署顺序

现有部署必须在解锁新的后台发布流程之前，备份 promotion 数据库，停止旧版本 promotion 实例的装修写操作，并执行：

```text
lemnt-server/sql/upgrade/migrate_promotion_diy_releases.sql
```

新数据库的 `lemnt-server/lemnt-promotion/sql/lemnt_promotion.sql` 已含新表。迁移保留之前使用中的模板为初始发布快照，不覆盖草稿。之后部署新版 promotion 服务及网关路由配置，再部署管理端和新版小程序。未经迁移的库不能使用新版发布 API。本改造不自动运行任何生产迁移、不自动发布现有模板。

既有 `PUT /mall/promotion/diy-templates/{id}/use` 兼容为发布接口；新增版本列表及回滚接口：

- `GET /mall/promotion/diy-templates/{id}/versions`
- `PUT /mall/promotion/diy-templates/{id}/versions/{versionId}/rollback`

公开装修 API 保留原路径及响应形状，但只读取当前发布快照，不再按 ID 读取任意未发布草稿。

## 验证

管理端：`yarn typecheck`、`yarn lint`、`yarn format:check`、`yarn test`、`yarn build`。小程序：`npm test`。后端依照项目 Maven 三段式构建及临时本地验证。上线前需在隔离的 MySQL 实例验证迁移、并发发布与回滚，在微信开发者工具和真机验证 HTTPS 图片、导航链接、会员态及真实资源展示。

# LEMNT Cloud 后台新版设计落地

本分支以 2026-12-24 用户确认的「全后台 357 张设计效果图」为视觉与交互参考。设计目录包含 64 个业务注册键和登录页，共 65 个主界面，292 个操作状态。操作状态不是 292 个新增 API：新增、编辑、查询、确认、错误和预览很多是同一业务契约的不同视图。

## 统一设计

- 十个业务域：工作台、商品、订单、会员、营销、财务（含分销）、统计、装修、内容（含 Banner）、系统；仅重组真实授权菜单，未知自定义目录保留原树；独立页不增加权限入口。桌面 76px 深色一级导航、216px 浅色二级导航、64px 顶栏，窄屏采用现有折叠与移动导航。
- 蓝色主色 `#255CEF`、深蓝文字 `#172840`、浅灰蓝背景 `#F3F6FA`，Ant Design token 统一；保留自定义颜色、暗色及色弱配置。登录和锁屏也采用同一品牌语言，未认证界面不显示虚构经营数据。
- 同一查询卡片、状态页签、工具栏、行间隔、状态胶囊和数值对齐；有图片的业务对象合并标题/真实图片/编号；缺图用中性占位，不制造商品图。移动端取消固定列，保持表内滚动。角色、公告阅读、商品详情等二级操作表格也使用统一组件。
- 复杂操作保留独立页、现有校验、脏表单保护与提交幂等；分步页只保留顶部步骤导航，表单使用完整可用宽度，不能跳过未校验步骤。小表单仍用弹窗，危险操作保留明确确认。使用真正的业务数据、接口、权限和状态，不引入原型中的示例数据。

## 已接入的业务交互

| 模块 | 本版新增或调整 |
| --- | --- |
| 工作台 | 真实交易、库存及待办；7/30 日支付金额趋势；授权菜单搜索、商品关键字/精确 ID 搜索、精确单号查询、快捷新建。 |
| 商品 | 商品名称/编码/精确 ID 跨分页后端查询，计数与导出同条件；价格与库存/实际销量布局、分类品牌信息、批量上下架（逐单调用真实接口，报告部分失败），SKU 笛卡尔积；分类树筛选、新增子分类。 |
| 订单 | 状态页签；实际订单与日志快捷侧栏；勾选多单后逐笔填写并确认物流，不自动提交下一单；订单编号、会员编号与下单日期范围服务端筛选。订单应付/退款原全量汇总仍只按精确订单号计算，界面明确标识。 |
| 会员 | 会员身份合并展示，原有等级/积分/分组/标签、详情、地址及编辑保留；有授权钱包入口时按会员编号跳转实际钱包。 |
| 营销 | 满减赠、折扣、秒杀、拼团、砍价、积分活动共用组件、真实开启/关闭服务端筛选及原分步表单；优惠券完整模板列表支持本地名称/编码/ID、类型与启停筛选，发放进度使用真实已发/总量。 |
| 财务 | 交易、退款、支付应用/渠道、派发、钱包、充值、转账及分销保持真实列表/详情和动作；钱包会员筛选深链，人工调账二次确认；余额与金额保留精确十进制字符串。 |
| 统计 | 交易支付金额与商品销售金额实际日趋势；今日/近7/30日快捷区间后查询；支付概览/钱包快照区分，后端只提供汇总的页面不会制造趋势。 |
| 装修 | 当前线上模板卡片、模板状态/名称查询；模板与页面独立导航，模板页面卡片/列表切换；编辑器组件库、结构选择、草稿预览；已有版本化发布与回滚保留。 |
| 内容 | 文章、Banner 的真实封面、标题与辅助信息；客服会话搜索、未读筛选、对话和会话信息三栏，真实回复与置顶、删除需确认。 |
| 系统 | 部门、菜单及配送地区真实树与子树视图；字典主从布局维护数据；用户信息单元格、统一权限操作组件；个人中心身份及资料安全分栏。 |

## 执行边界

原型的 292 个状态逐类对照现有业务能力，已有真实操作按新设计继续支持。仅有设计效果而没有契约的数据维度、状态或写操作，不提供虚假按钮、不用当前页数据冒充全量结果。

- 营销只按服务端现有“开启/关闭”过滤，不将开始/结束时间计算成虚假的全量统计；若需要“进行中/未开始/已结束”独立分页状态，需要后端新增统一生命周期过滤。
- 单会员发券沿用服务端一张一请求。设计图多张发放数量、批量调整库存/分类、打印运单、全量日志导出等新增能力需要各自的业务契约、幂等/审计及权限规则。
- 支付概览没有按日渠道统计接口，钱包全量快照保持原语义；无真实昨日环比的指标不显示百分比。客服右栏仅展示实际会话信息，不臆造关联订单、手机号、等级。
- 装修页面预览和发布是不同操作；草稿预览不保存、不发布；页面类型按现有核心页约定，未有预览图使用中性占位。已有 PR #9 的版本快照和小程序渲染成果纳入本集成分支。
- 订单列表日期查询采用服务端订单创建时间的闭开区间 [开始日零点, 结束日次日零点)，不使用浏览器过滤当前分页。会员号保留 Long 精度。汇总与待办保持原有权限和全量口径。

## 菜单覆盖清单

以下是设计图册对应的注册键；实际路由和可见性继续由后端授权菜单提供。登录不属于后台权限菜单。独立详情/编辑路由不重复算入主界面。

| 业务域 | 设计界面 | 组件注册键 | 设计操作状态数 |
| --- | --- | --- | ---: |
| 工作台 | 工作台 | `home/index` | 6 |
| 商品 | 商品管理 | `mall/spu/index` | 14 |
| 商品 | 商品分类 | `mall/category/index` | 4 |
| 商品 | 商品品牌 | `mall/brand/index` | 3 |
| 商品 | 商品规格 | `mall/spec/index` | 4 |
| 商品 | 商品规格值 | `mall/spec-value/index` | 4 |
| 商品 | 商品评价 | `mall/comment/index` | 5 |
| 订单 | 订单管理 | `trade/order/index` | 6 |
| 订单 | 售后退款 | `trade/refund/index` | 6 |
| 订单 | 快递公司 | `trade/delivery/express/index` | 3 |
| 订单 | 运费模板 | `trade/delivery/express-template/index` | 5 |
| 订单 | 城市地区 | `trade/delivery/areas/index` | 2 |
| 订单 | 自提门店 | `trade/pick-up-store/index` | 5 |
| 订单 | 自提核销 | `trade/pick-up-verify/index` | 3 |
| 订单 | 交易配置 | `trade/config/index` | 2 |
| 会员 | 会员管理 | `member/user/index` | 6 |
| 会员 | 会员等级 | `member/level/index` | 3 |
| 会员 | 会员分组 | `member/group/index` | 3 |
| 会员 | 会员标签 | `member/tag/index` | 3 |
| 会员 | 会员记录 | `member/record/index` | 5 |
| 会员 | 会员配置 | `member/config/index` | 4 |
| 营销 | 优惠券模板 | `mall/coupon/index` | 9 |
| 营销 | 会员优惠券 | `mall/coupon/records` | 1 |
| 营销 | 满减赠活动 | `mall/promotion/reward-activity/index` | 7 |
| 营销 | 限时折扣 | `mall/promotion/discount-activity/index` | 7 |
| 营销 | 秒杀时段 | `mall/promotion/seckill-config/index` | 3 |
| 营销 | 秒杀活动 | `mall/promotion/seckill-activity/index` | 7 |
| 营销 | 拼团活动 | `mall/promotion/combination-activity/index` | 8 |
| 营销 | 拼团记录 | `mall/promotion/combination-record/index` | 1 |
| 营销 | 砍价活动 | `mall/promotion/bargain-activity/index` | 8 |
| 营销 | 砍价记录 | `mall/promotion/bargain-record/index` | 2 |
| 营销 | 积分商城 | `mall/promotion/point-activity/index` | 6 |
| 装修 | 装修模板 | `mall/promotion/diy/index` | 14 |
| 内容 | 文章管理 | `mall/promotion/article/index` | 6 |
| 内容 | 文章分类 | `mall/promotion/article-category/index` | 3 |
| 内容 | Banner管理 | `mall/promotion/banner/index` | 4 |
| 内容 | 客服会话 | `mall/promotion/kefu/index` | 4 |
| 统计 | 交易统计 | `trade/statistics/index` | 3 |
| 统计 | 商品销售统计 | `trade/statistics/product/index` | 4 |
| 统计 | 支付统计 | `trade/statistics/pay/index` | 2 |
| 财务 | 支付订单 | `trade/payment/index` | 1 |
| 财务 | 退款流水 | `trade/payment-refund/index` | 1 |
| 财务 | 支持支付渠道 | `trade/payment-channel/index` | 1 |
| 财务 | 支付应用 | `trade/pay-app/index` | 3 |
| 财务 | 支付渠道配置 | `trade/pay-channel/index` | 4 |
| 财务 | 支付派发任务 | `trade/pay-notify/index` | 2 |
| 财务 | 会员钱包 | `trade/wallet/index` | 3 |
| 财务 | 充值套餐 | `trade/recharge-package/index` | 3 |
| 财务 | 钱包充值单 | `trade/wallet-recharge/index` | 3 |
| 财务 | 钱包转账 | `trade/wallet-transfer/index` | 1 |
| 财务 | 分销管理 | `trade/brokerage/index` | 9 |
| 财务 | 分销配置 | `trade/brokerage/config` | 2 |
| 系统 | 用户管理 | `system/user/index` | 7 |
| 系统 | 角色管理 | `system/role/index` | 7 |
| 系统 | 菜单管理 | `system/menu/index` | 4 |
| 系统 | 部门管理 | `system/dept/index` | 4 |
| 系统 | 岗位管理 | `system/post/index` | 4 |
| 系统 | 字典管理 | `system/dict/index` | 9 |
| 系统 | 参数管理 | `system/config/index` | 5 |
| 系统 | 通知公告 | `system/notice/index` | 5 |
| 系统 | 操作日志 | `system/operlog/index` | 4 |
| 系统 | 登录日志 | `system/logininfor/index` | 5 |
| 系统 | 缓存维护 | `system/cache/index` | 2 |
| 系统 | 个人中心 | `system/user/profile/index` | 5 |
| 系统 | 登录 | `auth/login` | 3 |

## 部署与验证

本分支合入此前未合并的装修发布版本分支 PR #9（`feat/visual-diy-decoration`）。现有 promotion 数据库必须先备份、停止旧版装修写入，并在升级 promotion 服务前于隔离库验证后执行 `lemnt-server/sql/upgrade/migrate_promotion_diy_releases.sql`。新库 DDL 已包含新表。未在生产环境执行迁移或应用写操作。

商品关键词与订单日期/会员筛选新增可选请求字段，需先升级对应 product/order 服务后启用新版管理端；原请求参数继续兼容。运营 UI 必须使用真实接口，禁止把模拟浏览器测试当成数据库、支付渠道或微信真机验证。

运行管理端 `yarn typecheck`、`yarn lint`、`yarn format:check`、`yarn test --run`、`yarn build`；小程序 `npm test`；Java 17 Maven reactor package。模拟 API Chromium 检查注册页面及关键交互，报告与真机/真实后端验证分开。

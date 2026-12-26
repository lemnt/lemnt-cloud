# 小程序商城视觉与交互改造

基准：master `66c45fa`。现有 40 个注册页面全部迁移统一主题、布局或组件，另新增 7 个独立视图，合计 47 个原生 Page。以设计图册的布局、颜色、字号、触控和交互为准，实际字段以服务端契约为准，不把原型虚构的销量、商品、优惠、余额、订单或图片提交成生产数据。

## 装修与主题的边界

- 管理后台装修列表 → 模板「全局属性」→ 选择 LEMNT 品牌蓝、青绿或蓝灰。模板 JSON `theme.preset` 仅允许小程序本地映射到内置安全令牌；未知值回退品牌蓝，不注入原始 CSS。保存为草稿，须重新发布模板才生效，无需数据库迁移。发布版本回滚自然恢复原主题。
- `services/theme.js` 每个注册页注入主题，使用已发布的 `/mall/app/diy/template/used`，30 秒进程内缓存；未配置或读取失败继续使用默认/最后已确认主题，不阻塞业务请求。字体、卡片、间距、价格色及底部安全区由 `app.wxss` 统一规范。
- 首页、我的及专题继续读取已发布 DIY 11 类组件；轮播、导航、商品流按真实资源渲染，空或失效组件保留商城固定入口/回退体验。
- 商品详情、购物车、结算、支付、订单、售后等固定业务结构不允许后台改变提单、支付、权限或验证逻辑。四项底部导航为原生组件，使用根页重启导航，避免重复堆叠页面栈。

## 47 个原生路由

| 模块 | 现有页面 | 新增页面 |
|---|---|---|
| 商城与购物 | store、product、index | category、search、checkout |
| 订单与售后 | order-list、order-detail、after-sale-list、after-sale-create、after-sale-detail、cashier | payment-result |
| 会员与资产 | member、member-login、member-addresses、member-benefits、member-wallet、wallet-recharge、wallet-transfer、coupons、favorites、browse-history、brokerage | profile、password、address-edit |
| 商品服务 | articles、article-detail、comments、comment-create、order-comment、kefu、pickup-stores、diy | — |
| 营销 | promotion-hub、promotion-rule、seckill、seckill-detail、combination、combination-detail、combination-records、bargain、bargain-detail、bargain-records、point-mall、point-mall-detail | — |

使用 `pages/_shared` 共享商城、结算、会员、地址、支付控制逻辑，避免重复请求与分叉维护。购买、活动真实 SKU 选择只消费已创建的 SKU；账户切换后需重新核验。原型中没有已存在接口支持的数据，显示编号/未知或明确空状态。

## 重点业务约束

- 普通购物车：真实选中、数量、管理与删除，商品小计仅为精确十进制展示，权威实付仅来自 quote。购物车不锁库存。独立结算页读取本人地址和券，券包真实快照补充规则，仅匹配持有券编号、模板和状态。地址/券/配送/积分变更使报价失效；未知提单保留原请求，支持找回、重试与服务端终止。
- 活动：秒杀、拼团、积分使用真实 SKU 列表，匹配实际商品详情补充图片和规格；无图不伪造。活动提单在本机按会员和活动类型冻结请求编号和完整载荷；重试必须复用原内容。历史仅有请求号的遗留记录不可安全推断载荷，提示核验原订单，不自动清除。
- 支付只展示服务端本地确认状态；未核验支付渠道不宣称渠道付款成功，沙箱仅联调。收银台独立结果页查询原订单而非另发支付。
- 订单/售后动作保留服务端状态校验；商品评价星级、图片选择、匿名和订单项逐项确认；客服保持真实会话、发送、图片预览及会员隔离。
- 购物车接口仅增量返回真实 SPU 编号/名称、SKU 规格摘要和图片，来自现有 ProductSnapshot，无新增 RPC、表结构或 DDL。老服务没有新增字段时显示真实名称和中性缺图占位。建议先升级订单服务，再部署小程序；主题仍沿用已有装修 JSON 字段及发布快照。

## 验证与上线边界

- Node 22.24：原有 200 项回归 + 10 项设计/业务/路由契约测试，210/210。
- 官方 wechat-miniprogram `miniprogram-compiler@0.2.3`：51 个 WXML（47 页、2 组件、2 includes）编译通过；47 页默认数据编译结果渲染成功，17 个 WXSS 单文件编译通过。该离线编译器版本较旧，不等同最新微信开发者工具或真机。
- 核心 16 个真实编译 WXML 的示例数据浏览器排版（390px）无整体横向溢出，属于模拟预览，不是真实设备。
- 后端购物车快照字段由现有 DTO 转换；本地没有 JDK 编译器，Java 完整构建等待 CI。
- 配置 `memberApiReady=false` 仍保持关闭；实际 HTTPS、AppID、会员认证、Nacos、支付应用、真实服务部署、微信开发者工具与真机未联调。地区树没有小程序公开查询接口，地址编辑保留实际行政区划代码输入，不伪造地区选择。真正的扫码、微信一键登录、第三方支付渠道或新增会员权益不是本轮范围。

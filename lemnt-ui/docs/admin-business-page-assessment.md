# 企业后台体验评估 · 非系统业务

## 补齐本地业务数据后的复测

使用本地会员 93101–93108 及关联样例，登录后台读取实际接口。按 1280、1024、768、390 px 复测原 63 个入口，另在同一登录会话中独立加载城市数据、文章列表、文章分类、文章编辑、会员优惠券 5 个未挂菜单的页面。68 个入口中 46 个首次加载有表格行。未修改菜单或权限。充值完整详情另从列表进入。

| 业务 | 本次补测 |
|---|---|
| 评价、客服 | 评价回复、详情及关联订单抽屉，客服会话与消息 |
| 钱包、充值 | 调整余额、转账详情，充值待支付 1 笔、已到账 3 笔、退款中及已退款各 1 笔，充值详情、关联支付与退款流水 |
| 分销 | 推广关系、修改推广员、下级会员、佣金详情，32 条佣金流水覆盖待结算、已结算、已取消。6 笔提现覆盖 5 种状态，检查详情、驳回、审核入账、重试和线下打款确认弹窗 |
| 会员、配送、营销、内容 | 等级、分组、标签、快递、运费区域、门店、满减阶梯、发券、砍价规则和助力记录、积分兑换 SKU、文章与分类编辑 |

修复评价详情窄屏溢出及缩放时关联抽屉关闭、转账单号截断和客服会话标题被挤压。修复后上述检查未发现横向滚动。资金和审核操作仅检查到提交前，未调用外部支付渠道。未遍历其他角色和所有记录组合。

## 补数据前的本地登录实测

沿用本地登录会话、授权菜单、网关及真实服务。检查工作台、49 个菜单路由及 13 个新增编辑路由，共 63 个入口。分别以 1280、1024、768、390 px 视口检查文档宽度、内部可横滚区域和主要按钮裁切。批量复测未发现横向滚动，其中 26 个入口首次加载就显示了真实表格行。规格值、会员编辑和装修设计需要上级记录，另从列表选取实际记录进入验证。

另打开商品、订单、售后、会员、支付、支付退单、会员钱包 7 个详情页。弹窗和抽屉检查是在有数据和权限的状态下逐项打开，早期部分弹窗只测到 768 px。未提交、发布、发券、发货、核销或执行资金操作。

| 业务 | 已检查的页面和交互 |
|---|---|
| 会员 | 列表、记录、配置、等级、分组、标签，新增弹窗、会员统计、快捷查看、编辑、关联订单、资产与记录、地址簿 |
| 商品 | 分类、品牌、商品列表、规格、规格值、评价，编辑弹窗、自评表单、多规格库存、详情、收藏与浏览 |
| 交易 | 订单、售后、快递、运费模板、交易配置、门店、自提核销，发货、地址、驳回弹窗，快捷查看、物流、优惠、支付退款流水和操作记录 |
| 营销 | 满减、优惠券模板、折扣、秒杀时段和活动、拼团及记录、砍价及记录、积分商城，发券批次、时段编辑、拼团及秒杀 SKU 规则 |
| 财务 | 支付、退单、支持的渠道、应用及渠道配置、通知任务、钱包、充值套餐、充值单、转账，到账趋势、支付及退款抽屉、通知详情、资金流水 |
| 内容、装修 | 客服、轮播图、装修模板、页面管理及首页设计，轮播图与模板编辑弹窗 |
| 统计、分销 | 交易统计、商品销售统计、支付概览，按销量和金额排行、关联商品预览，分销员、佣金、提现、配置 |

本轮修正自提核销在 390 px 下超宽 35 px、规格值入口和返回路径错误、商品排行读取错误及轮播图和支付通知文案不一致。核销操作区按宽度换行，未通过隐藏滚动条裁掉操作。自动化回归共 591 项通过。

**覆盖限制** 当前菜单未提供城市数据、商城文章、文章分类、文章编辑及独立会员优惠券入口。充值单无记录，未验证充值详情。评价、转账、分销等空列表只验证实际返回状态和可打开的入口。当前优惠券行发券按钮均不可用，只验证查询批次。未验证所有记录状态或其他角色。

## 前一轮隔离复测

业务页面按内容区换行，业务表格按可见列分配宽度，窄容器内的多列表格分组显示字段名与值。订单和售后保留原有紧凑布局。系统管理没有接入这些样式。

| 检查范围 | 结果 |
|---|---|
| 76 个业务路由，内容宽度 760、1080、1200、1620 px | 隔离浏览器测量页面与表格的滚动宽度，四档均未测到横向溢出。55 页出现表头，21 页未出现表头。阻断网络请求，未测所有真实数据、弹窗或编辑状态。 |
| 商品列表长字段样例 | 19 位编号、长商品名在上述四档和 480 px 下均未测到溢出。窄屏显示字段标签，验证了商品抽屉与完整详情入口。 |
| 评价筛选 | 列表保留 7 列，业务订单编号和内部订单 ID 分开查询。商品库无评价，用连接级临时表验证两个前缀相同的订单号只匹配指定记录。未用登录账号做端到端查询。 |
| 快捷查看 | 关联会员、订单、商品、支付、退款交易和充值按授权打开抽屉。保留详情链接与来源返回。 |
| 统计和导航 | 交易、商品销售、支付概览默认近 7 天含当天。前端统一展示支持的支付渠道、支付通知任务、轮播图管理。未修改系统菜单数据和角色授权。 |

## 优化前基线

以下逐页评估、溢出量和建议保留为改动前的对照记录。

**结论为基本符合企业日常运营后台的结构要求，尚未达到全站交互一致、主列表无需左右滚动的目标。** 订单与售后可以作为高频列表的基准。先处理会导致查错单、找错入口和操作被挤出视野的问题，保留已有结构和权限控制。

## 评估范围

- 对照[前端路由](../src/router/routes.tsx)和本地 lemnt_system 库的 sys_menu。排除系统管理、登录和个人中心。76 个非系统注册页中有 50 条本地菜单记录，其中 49 条标记可见，1 条规格值子页隐藏。其余为工作台、8 个详情页、14 个编辑页和 3 个本地未配置菜单的列表。可见标记不代表每个角色均获授权。
- 依据项目的[列表规范](admin-list-conventions.md)、[紧凑工作区约定](admin-compact-workspace.md)及当前业务要求做体验评估。原规范允许表内横滚，本次按更严格的“高频主表不横滚”判断。这里不作合规认证或线上可用性承诺。
- 在隔离浏览器中挂载全部页面，模拟有查询权限的工作区，阻断业务接口，使用页面默认列，测量内容容器 1080、1200、1620 px 下可见表格内部的最大横向溢出。宽度不含外层导航，并非显示器分辨率。没有改变浏览器视口断点。组件使用视口断点时，真实窗口表现可能不同。
- 55 页出现表头，分别有 24、4、1 页测到横向溢出，其中超过 8px 的分别有 20、3、1 页。8px 仅用于区分轻微偏差。21 页没有可测表头，包括无表格页面和需要数据、编号或父级上下文的页面。不能把空表通过视为真实数据通过。其余判断来自静态检查，未逐角色联调、提交写操作或验证真实资金链路。

## 建议的处理顺序

| 顺序 | 发现及影响 | 处理与验收 |
|---|---|---|
| 1 | 商品评价把内部订单 ID 标成订单编号。运营复制业务单号可能查不到对应评价。 | [列表及筛选](../src/modules/mall/catalog/pages/CommentPage.tsx)使用 orderId，[后端请求](../../lemnt-server/lemnt-product/lemnt-product-adapter/src/main/java/com/lemnt/product/adapter/admin/product/req/ProductCommentPageReq.java)也要求数字 ID。近期明确标为订单 ID，展示优先用 orderNo。要支持粘贴业务单号，须同步调整查询契约。用同一笔订单跨页检索验收，后台自评无订单时显示空值。 |
| 2 | 商品评价、规格、支付渠道配置在 1200px 下仍分别超出 1306、174、50px。 | 默认只保留判断和操作所需字段。评价建议为评价内容、商品、会员、评分、状态、时间、操作，编号留在筛选和详情。保留长值查看与复制，不直接裁切或隐藏滚动条。 |
| 3 | [通用表格](../src/shared/components/AdminProTable.tsx)累加可见列宽，数字型横滚宽度还会与合计值取较大者。仅调小 scroll.x 无法解决宽表问题。 | 先按业务合并和收起次要列，再调列宽。对 1080px 下的商品、会员、营销、提现审核逐一回归。保留订单与售后的紧凑布局，避免全站缩小字号。 |
| 4 | 同一对象在不同页面存在纯文本、直接跳页和快捷抽屉三种行为。 | 对运营需要反复核对的会员和订单，统一为点击编号预览、进入详情、返回原筛选和页码。保留权限不足时的纯文本。数值 ID 必须先解析，支付的非订单业务保留原目标。 |
| 5 | 支付配置与支付渠道配置不易区分。文章、文章分类和城市数据已注册但无本地菜单。 | 只读能力清单改用准确名称。核对三个入口是否有意停用，避免自动放开权限。将菜单名、页面标题及搜索词一起验收。 |

## 企业场景判断

- **信息层次**　双侧导航、紧凑标题、统一表格和分组详情可保留。跨模块名词和首屏列选择仍需统一。
- **处理效率**　订单与售后有状态计数和快捷预览，商品有批量库存、调整分类及筛选导出。推广到其他模块时只对高频任务做批量化，审核、转账等保持逐笔核对。
- **操作安全**　源码可见钱包调账确认、自提核销预查、提现审核对线下打款的区分，以及多个编辑页的离开保护。上线前另测只读角色、重复点击、超时后重查和操作日志，不能由页面按钮推断后端鉴权。
- **反馈与可访问性**　区分无结果、无权限、读取失败、提交成功但刷新失败。复测弹层键盘关闭及焦点返回，检查长单号、长昵称、空图、超长地址、金额精度和浏览器放大后的可读性。
- **验收条件**　主表在三档内容宽度下均能直接看到主要操作，查询条件可复原，跨页返回保留原单据、页签和分页。复杂 SKU、运费规则和财务流水需用实际数据单独验收。

## 逐页清单

页面名链接到对应源码。宽度列为 1080 / 1200 / 1620 px 下超出的像素数。0 表示本次未测到表内横滚，— 表示没有可测表头。“保留”指保留当前主交互，“复核”指需要真实数据或流程验证，“改进”和“优先”代表建议顺序，“核对入口”表示先核实业务是否启用。

### 工作台

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [工作台](../src/modules/home/pages/HomePage.tsx) | 复核 | 0 / 0 / 0 | 常用操作与待办已分区。用不同岗位核对可见入口、待办数与跳转后的实际筛选。 |

### 会员

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [会员列表](../src/modules/member/account/pages/MemberUserPage.tsx) | 改进 | 62 / 0 / 0 | 昵称与编号均可快查。压缩最近登录或合并积分与经验，保留状态与主要操作。 |
| [会员详情](../src/modules/member/account/pages/MemberUserDetailPage.tsx) | 保留 | — | 关联订单可快查并恢复页码。资产记录、地址簿仍需用长地址和长单号压测。 |
| [会员编辑](../src/modules/member/account/pages/MemberUserEditPage.tsx) | 复核 | — | 保留离开保护，复核资料与等级、标签调整是否有明确边界和返回路径。 |
| [会员等级](../src/modules/member/account/pages/MemberMetadataPage.tsx) | 保留 | 0 / 0 / 0 | 七列表头可容纳，保持等级顺序和升级条件易读。 |
| [会员分组](../src/modules/member/account/pages/MemberMetadataPage.tsx) | 改进 | 70 / 0 / 0 | 与等级和标签使用相近交互，压缩次要标识和时间列，保留名称及操作。 |
| [会员标签](../src/modules/member/account/pages/MemberMetadataPage.tsx) | 保留 | 0 / 0 / 0 | 五列表头可容纳。复核超长名称与标签使用关系。 |
| [会员记录](../src/modules/member/account/pages/MemberRecordPage.tsx) | 改进 | 0 / 0 / 0 | 昵称直达详情，有昵称时编号为文本。统一用会员快查，保留不同记录类型筛选。 |
| [会员配置](../src/modules/member/account/pages/MemberConfigPage.tsx) | 复核 | 0 / 0 / 0 | 配置首屏可见表格。验证积分规则保存失败时输入保留和重试反馈。 |

### 商品

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [商品列表](../src/modules/mall/catalog/pages/SpuPage.tsx) | 改进 | 64 / 0 / 0 | 保留状态计数、批量库存、分类调整与导出。排序或创建时间改为按需展示。 |
| [商品详情](../src/modules/mall/catalog/pages/SpuDetailPage.tsx) | 复核 | — | SKU 子表指定 850px，需用多规格长编码复核。商品快照与当前资料要分清。 |
| [商品编辑](../src/modules/mall/catalog/pages/SpuEditPage.tsx) | 复核 | 0 / 0 / 0 | 规格矩阵已有容器断点。空表正常不足以证明多规格可用，需复测长规格、批量修改、默认选中和隐藏。 |
| [商品分类](../src/modules/mall/catalog/pages/CategoryPage.tsx) | 改进 | 126 / 6 / 0 | 层级和父分类占用独立列。优先合并为路径信息，保留排序、状态及操作。 |
| [商品品牌](../src/modules/mall/catalog/pages/BrandPage.tsx) | 保留 | 0 / 0 / 0 | 主表五列可容纳。核对长描述、缺图和停用状态的可读性。 |
| [商品规格](../src/modules/mall/catalog/pages/SpecPage.tsx) | 优先 | 294 / 174 / 0 | 规格值预览列固定 300px，另有编号、备注、创建时间。编号并入名称，预览保留数量和少量标签，备注收起。 |
| [商品规格值](../src/modules/mall/catalog/pages/SpecPage.tsx) | 复核 | — | 隐藏子页需要父规格上下文，保留从规格进入，返回时核对父规格和筛选条件。 |
| [商品评价](../src/modules/mall/catalog/pages/CommentPage.tsx) | 优先 | 1426 / 1306 / 886 | 14 列，订单编号绑定内部 orderId，详情另有 orderNo。先分清业务单号与内部 ID，再将编号、分项评分和回复全文移入详情。 |

### 订单与履约

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [订单管理](../src/modules/trade/fulfillment/pages/OrderFulfillmentPage.tsx) | 保留 | 0 / 0 / 0 | 六列、按状态计数、订单与会员快查。可作为紧凑列表基准，仍需检验长单号和多操作行。 |
| [订单详情](../src/modules/trade/fulfillment/pages/OrderDetailPage.tsx) | 保留 | — | 商品、物流、支付和日志分组明确。会员支持快查，保留来源返回及原页签。 |
| [售后管理](../src/modules/trade/fulfillment/pages/RefundRequestPage.tsx) | 保留 | 0 / 0 / 0 | 六列、状态计数、订单与会员快查。保留独立售后状态、申请时间和退款确认。 |
| [售后详情](../src/modules/trade/fulfillment/pages/AfterSaleDetailPage.tsx) | 改进 | — | 会员可快查，订单号仍直接跳转。统一为先看订单摘要，再按需进入详情。 |
| [快递公司](../src/modules/trade/delivery/pages/DeliveryPage.tsx) | 保留 | 0 / 0 / 0 | 五列表头在三档下都能容纳。长公司名、编码和停用状态需保持可辨。 |
| [运费模板](../src/modules/trade/delivery/pages/DeliveryPage.tsx) | 保留 | 0 / 0 / 0 | 主表精简。详情规则表有 980px 和 820px 宽度，窄抽屉需另测多地区规则。 |
| [运费模板编辑](../src/modules/trade/delivery/pages/DeliveryTemplateEditPage.tsx) | 复核 | 0 / 0 / 0 | 规则表按列宽求和。复核地区重叠、计费单位、续费输入和窄屏操作。 |
| [城市数据](../src/modules/trade/delivery/pages/DeliveryAreaPage.tsx) | 核对入口 | 0 / 0 / 0 | 代码为只读地区树，本地未挂菜单。确认是否作为运费模板和门店配置的辅助入口。 |
| [交易配置](../src/modules/trade/config/pages/TradeConfigPage.tsx) | 复核 | — | 有保存后刷新失败提示。建议补充变更前后对照，明确与分销配置的边界。 |
| [自提门店](../src/modules/trade/pickup/pages/PickUpStorePage.tsx) | 改进 | 86 / 0 / 0 | 门店编号并入名称，电话和地址组合，避免压缩营业时间与核销入口。 |
| [门店编辑](../src/modules/trade/pickup/pages/PickUpStoreEditPage.tsx) | 复核 | — | 核对区域、营业时间与核销店员关联，尤其是停用门店后的说明。 |
| [自提核销台](../src/modules/trade/pickup/pages/PickUpVerifyPage.tsx) | 保留 | — | 先查单再确认核销，保留忙碌禁用。需复核重复扫码、过期码和不同门店的错误反馈。 |

### 营销

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [满减活动](../src/modules/mall/promotion/pages/ActivityPage.tsx) | 保留 | 0 / 0 / 0 | 主表可容纳。建议统一菜单“满减活动”和页内“满减赠活动”的命名。 |
| [满减活动编辑](../src/modules/mall/promotion/pages/ActivityEditPage.tsx) | 复核 | — | 多阶梯规则需要验证门槛排序、重叠提示和优惠结果预览。 |
| [折扣活动](../src/modules/mall/promotion/pages/ActivityPage.tsx) | 保留 | 0 / 0 / 0 | 六列宽度正常。突出有效期与活动状态，保留按商品核查规则的路径。 |
| [折扣活动编辑](../src/modules/mall/promotion/pages/ActivityEditPage.tsx) | 复核 | 0 / 0 / 0 | 多列表格需核对长商品名、原价、活动价与批量应用范围。 |
| [秒杀时段](../src/modules/mall/promotion/pages/SeckillPage.tsx) | 保留 | 0 / 0 / 0 | 与活动分开维护合理。可补充被哪些活动占用，避免误停用。 |
| [秒杀活动](../src/modules/mall/promotion/pages/SeckillPage.tsx) | 改进 | 93 / 0 / 0 | 收起低频编号，组合时段与有效期，保留活动状态和操作。 |
| [秒杀活动编辑](../src/modules/mall/promotion/pages/SeckillActivityEditPage.tsx) | 复核 | 0 / 0 / 0 | 复核时段、限购和库存错误能否准确定位到对应 SKU。 |
| [拼团活动](../src/modules/mall/promotion/pages/CombinationPage.tsx) | 改进 | 58 / 0 / 0 | 活动信息下放编号，合并时效字段，保留成团条件和操作。 |
| [拼团活动编辑](../src/modules/mall/promotion/pages/CombinationActivityEditPage.tsx) | 复核 | 0 / 0 / 0 | 核对成团人数、时限与 SKU 活动库存的关联提示和错误定位。 |
| [拼团记录](../src/modules/mall/promotion/pages/CombinationPage.tsx) | 改进 | 58 / 0 / 0 | 会员和订单均为关联跳转。先用数值订单 ID 解析业务单号，再复用快查。 |
| [砍价活动](../src/modules/mall/promotion/pages/BargainPage.tsx) | 改进 | 80 / 0 / 0 | 把低频标识合并到活动名称下，保留目标价、时段和活动状态。 |
| [砍价活动编辑](../src/modules/mall/promotion/pages/BargainActivityEditPage.tsx) | 复核 | — | 检查起始价、底价与参与条件的联动校验，避免保存后才发现无效配置。 |
| [砍价记录](../src/modules/mall/promotion/pages/BargainPage.tsx) | 改进 | 0 / 0 / 0 | 主表宽度正常，但关联会员和订单直接跳转。与拼团记录统一处理数值订单 ID。 |
| [积分商城](../src/modules/mall/promotion/pages/PointPage.tsx) | 保留 | 0 / 0 / 0 | 六列表头在三档下可容纳。核对积分与现金的展示单位及商品库存入口。 |
| [积分商品编辑](../src/modules/mall/promotion/pages/PointActivityEditPage.tsx) | 复核 | 0 / 0 / 0 | 配置区有多列表格。用大批 SKU 核对积分、现金和可用库存的批量录入。 |
| [优惠券模板](../src/modules/mall/checkout/pages/CouponTemplatePage.tsx) | 改进 | 82 / 0 / 0 | 区分模板维护和批量发放，保留发放数量确认与逐会员结果，收起低频字段。 |
| [优惠券模板编辑](../src/modules/mall/checkout/pages/CouponTemplateEditPage.tsx) | 复核 | — | 检查固定日期与领取后有效期切换、金额门槛及适用范围说明。 |
| [会员优惠券](../src/modules/mall/checkout/pages/CouponRecordPage.tsx) | 改进 | 12 / 0 / 0 | 核对从模板进入时的模板上下文，降低次要字段宽度，保留持有人、状态和有效期。 |

### 财务

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [支付单](../src/modules/trade/payment/pages/PaymentPage.tsx) | 改进 | 0 / 0 / 0 | 业务编号按来源判断目标，保留未知来源为文本。商城订单可复用订单快查。 |
| [支付单详情](../src/modules/trade/payment/pages/PaymentDetailPage.tsx) | 复核 | — | 渠道号与业务单号须可区分和复制。核对不同来源的订单、充值及外部支付跳转。 |
| [支付退单](../src/modules/trade/payment/pages/PaymentPage.tsx) | 保留 | 0 / 0 / 0 | 默认收起部分追溯字段，主表紧凑。复核与售后退款的名称区分及双向返回。 |
| [支付退单详情](../src/modules/trade/payment/pages/PaymentDetailPage.tsx) | 复核 | — | 并列核对原支付、支付退款和业务售后编号。退款受理和实际到账要分开表述。 |
| [支付配置](../src/modules/trade/payment/pages/PaymentPage.tsx) | 改进 | 0 / 0 / 0 | 实际只展示渠道编码和名称，建议改名“支持的支付渠道”，避免与可编辑的渠道配置混淆。 |
| [支付应用](../src/modules/trade/payment/pages/PayConfigPage.tsx) | 改进 | 30 / 0 / 0 | 把内部编号并入应用信息，保留应用标识、状态和配置入口。 |
| [支付渠道配置](../src/modules/trade/payment/pages/PayConfigPage.tsx) | 优先 | 170 / 50 / 0 | 所属应用编号、渠道编码、编号、配置状态各占一列。合并应用与渠道标识，保留费率、启停和配置状态。 |
| [支付渠道编辑](../src/modules/trade/payment/pages/PayChannelConfigEditPage.tsx) | 复核 | — | 核对编辑和只读模式，对敏感配置验证脱敏、留空保留及变更反馈。 |
| [支付派发任务](../src/modules/trade/payment/pages/PayNotifyTaskPage.tsx) | 改进 | 4 / 0 / 0 | 已有重发确认。菜单可用“支付通知任务”，突出失败原因、上次尝试和重试结果。 |
| [会员钱包](../src/modules/trade/payment/pages/WalletPage.tsx) | 改进 | 1 / 0 / 0 | 余额调整已有二次确认。会员编号仍直达详情，建议快查并保留钱包独立入口。 |
| [钱包详情](../src/modules/trade/payment/pages/WalletDetailPage.tsx) | 复核 | — | 流水子表设有 900px 宽度。核对长业务号、收支方向及余额变动是否能同时读取。 |
| [充值套餐](../src/modules/trade/payment/pages/RechargePage.tsx) | 保留 | 0 / 0 / 0 | 六列在三档下可容纳，保留实付和赠送区分，复核停用历史套餐的展示。 |
| [充值单](../src/modules/trade/payment/pages/RechargePage.tsx) | 改进 | 81 / 0 / 0 | 会员编号仍直达详情。将会员信息收紧，保留充值单号、金额和退款状态。 |
| [充值单详情](../src/modules/trade/payment/pages/WalletRechargeDetailPage.tsx) | 复核 | — | 核对充值金额、赠送额、退款与钱包入账的对应关系，避免把到账额当作实付。 |
| [钱包转账](../src/modules/trade/payment/pages/WalletPage.tsx) | 改进 | 0 / 0 / 0 | 转出、转入均直达会员详情，建议双方均可快查并在抽屉标题中明确身份。 |

### 分销

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [分销员](../src/modules/trade/brokerage/pages/BrokeragePage.tsx) | 改进 | 22 / 0 / 0 | 分销资格已有确认。区分会员资料与推广关系，编号打开会员快查，关系入口保留分销专属信息。 |
| [佣金记录](../src/modules/trade/brokerage/pages/BrokeragePage.tsx) | 改进 | 6 / 0 / 0 | 保留到期处理确认。强化来源单据、冻结、结算及退款冲回之间的核对路径。 |
| [提现审核](../src/modules/trade/brokerage/pages/BrokeragePage.tsx) | 改进 | 70 / 0 / 0 | 保留审核入账与线下打款区分。会员编号并入申请人信息，优先保留金额、状态和审核操作。 |
| [分销配置](../src/modules/trade/brokerage/pages/BrokerageConfigPage.tsx) | 复核 | — | 已有绑定、冻结和提现分区，且说明人工打款。建议保存前突出比例、冻结期和生效范围的变化。 |

### 内容与装修

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [客服管理](../src/modules/mall/promotion/pages/KefuPage.tsx) | 改进 | — | 已有会话搜索和发送后刷新异常提示。侧栏会员编号是文本，建议快查且保留回复草稿。 |
| [商城文章](../src/modules/mall/promotion/pages/ArticlePage.tsx) | 核对入口 | 84 / 0 / 0 | 已注册且具备编辑入口，本地没有对应菜单。若启用需同时核对分类授权和列表宽度。 |
| [文章分类](../src/modules/mall/promotion/pages/ArticlePage.tsx) | 核对入口 | 0 / 0 / 0 | 本地菜单未配置。与商城文章一起确定开放范围，避免只开编辑入口。 |
| [文章编辑](../src/modules/mall/promotion/pages/ArticleEditPage.tsx) | 核对入口 | — | 依赖文章列表授权。先确认内容模块是否启用，再验长正文、封面和离开保护。 |
| [Banner 管理](../src/modules/mall/promotion/pages/BannerPage.tsx) | 改进 | 2 / 0 / 0 | 仅有轻微宽度偏差。建议统一称为“轮播图管理”，复核图片失效和跳转目标提示。 |
| [装修管理](../src/modules/mall/promotion/pages/DiyPage.tsx) | 改进 | 51 / 0 / 0 | 压缩模板次要信息，保留草稿与发布状态，确保预览和发布不易误点。 |
| [装修设计](../src/modules/mall/promotion/pages/DiyDesignerPage.tsx) | 复核 | — | 需加载真实设计稿。复核长页面、组件属性侧栏、未保存离开和发布前预览。 |

### 统计

| 页面 | 建议 | 横向溢出 px | 评估与下一步 |
|---|---|---|---|
| [交易统计](../src/modules/trade/statistics/pages/TradeStatisticsPage.tsx) | 改进 | 0 / 0 / 0 | 首次需选区间才查询。可预选近七日并明确是否含当日，保留环比和按日明细。 |
| [商品销售统计](../src/modules/trade/statistics/pages/ProductSalesPage.tsx) | 改进 | 0 / 0 / 0 | 首屏同样依赖日期。建议与交易统计统一默认区间，提供从排名到商品的核对路径。 |
| [支付概览](../src/modules/trade/statistics/pages/PayStatisticsPage.tsx) | 保留 | 0 / 0 / 0 | 已说明钱包快照不随区间改变。保留该说明并与其他统计页统一首次查询方式。 |

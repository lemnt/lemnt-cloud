# lemnt-ui

lemnt-cloud 管理前端，使用 React、TypeScript、Vite、Ant Design / Pro Components、TanStack Query、Zustand 和 Axios。

## 保留功能

- 登录、验证码、锁屏、退出和用户会话。
- 基于后端授权菜单的导航、页面缓存及首页快捷入口。
- 用户、角色、菜单、部门、岗位、字典、参数、日志、公告和个人中心。
- 通知、文件上传和头像裁剪等系统管理功能。
- 会员资料、等级、标签、分组、地址与权益记录。
- 商品目录、规格、评价、优惠券、活动与结算维护。
- 订单履约、售后退款、支付配置、钱包、分销及自提维护。

当前接口与统一规范见[AGENTS.md](AGENTS.md)。代码提供的页面不等于已完成真实环境和权限验收。

## 环境与启动

Node.js >=22.13.0 且 <23，包管理器使用 Yarn 1.22.22。依赖版本以 `package.json` 和 `yarn.lock` 为准。

```bash
yarn install --frozen-lockfile
yarn dev
```

开发地址为 `http://localhost:5173`，`/dev-api` 由 Vite 转发至 `http://localhost:8080` 并移除前缀。启动前需准备后端认证、系统管理和网关服务。

生产构建使用 `yarn build`，产物为 `dist/`。部署层需要将 `/prod-api` 转发到网关并移除该前缀，同时为前端路由配置 `index.html` 回退。

## 管理页面布局

- 查询、CRUD 列表使用 `AdminListPage` / `AdminProTable`（`src/shared/components`）。统一标题、授权面包屑、查询区、表格密度和分页；业务组件继续自己维护权限、筛选与数据请求。
- 复杂新增/编辑使用 `AdminEditPage` + `AdminEditForm`，普通编辑内容限宽 1200px，规则/SKU 子表可用 `wide`。使用 `FormSection` 与响应式字段栅格；提交器采用底部固定工具栏，保持 ProForm 校验。
- 独立路由以 `?id=` 区分编辑态；更新 `router/routes.tsx` 和 `router/pageTrail.ts` 中的注册与对应列表组件键。返回路径用 `useAdminListPath`，草稿离开保护用 `useStandaloneEditGuard`，成功保存后才调用 `markSaved`。
- 商品新增/编辑使用 `/mall/spu/edit` 的四步表单（基本信息、规格与库存、图片与详情、配送与营销）。多规格按字典 ID 的笛卡尔积生成 1–100 个 SKU；重生成按无序组合键保留原有 SKU ID 与经营数据，单规格只有一个无字典值 SKU。旧 SKU 移除必须在保存前确认，服务端仍校验库存预占；未保存草稿可返回上一步继续编辑。
- 只读信息使用 `AdminDetailSection` 与描述项、必要的紧凑表格；高频快速操作仍使用 `AdminModalForm`，多信息详情可使用抽屉。凭证及支付配置不回显明文。
- 统计分析页使用 `AdminStatisticsPage`；统计抽屉使用 `AdminStatisticsContent`。共用 `AdminDateRangeFilter`（手动选择日期区间）、`AdminStatisticGrid` / `AdminStatisticCard`（按内容宽度 4/2/1 列，无数据用“—”）及 `AdminStatisticsSection`（明细、排行、快照）。金额字符串通过 `formatStatisticAmount` 格式化，不转为浮点数。
- 全局颜色、尺寸、间距由 Ant Design Token 及布局 Token 控制；不要在业务页面重复覆写表格密度或使用固定宽度强行压缩移动端内容。

## 检查命令

```bash
yarn typecheck
yarn lint
yarn format:check
yarn test
yarn build
```

GitHub Actions 在 master、main、feat/**、fix/** 的推送及 PR 上独立运行前端检查（Node.js 22、锁定 Yarn 1.22.22），不改变原有 Maven 构建。

这些检查不代替真实后端联调。开发规范见 [AGENTS.md](AGENTS.md)，后端配置与启动步骤见 [项目 README](../README.md)。

## 营销活动分步编辑

营销活动（满减满赠、限时折扣、秒杀、拼团、砍价、积分兑换）的新增编辑使用 `AdminStepForm` / `AdminFormStep`，逐步校验、保留隐藏字段、最终统一格式化后提交。折扣/秒杀/拼团/积分共用 `PromotionSkuSelector`、`PromotionSkuTable`：仅选择商品中心已有 SKU，支持按规格筛选、全选及批量活动规则，更新时保留原 SKU 配置。砍价仍仅选一个 SKU，满减按商品范围与阶梯规则配置。

## 模板分步编辑

优惠券模板统一为基本信息与优惠、发放与适用范围、有效期三步；每步按真实业务约束校验。切换商品/分类范围时清空旧关联，缺少目录查询权限时指定范围仅可保留历史关联，不发起未经授权的目录请求。

运费模板统一为基本信息、计费区域、包邮区域三步；规则用可编辑表格录入，保留历史规则 ID、原始金额精度及地区树选择，同类区域重复与计费单位错误在离开本步前提示。只读详情和列表操作继续保留。

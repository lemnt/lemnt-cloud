# lemnt-cloud

通用微服务框架后端项目。基于 Spring Cloud 微服务架构，使用 CQRS+DDD 六层分包模式。

**后端规范只有一个来源：[lemnt-server/AGENTS.md](lemnt-server/AGENTS.md)。** 本文件不写任何规范内容，只做导入，
避免两份拷贝各自演化。若下方导入未生效，先完整读取该文件再动手。

@lemnt-server/AGENTS.md

---

## 其他规范入口

规范总索引见根 [AGENTS.md](AGENTS.md)，全项目统一边界、数值契约、冻结快照与验证命令见
[docs/code-standards.md](docs/code-standards.md)。改动其他端时按需读取对应规范，不在本文件导入：

- 管理前端：[lemnt-ui/AGENTS.md](lemnt-ui/AGENTS.md)
- 微信小程序：[lemnt-miniapp/AGENTS.md](lemnt-miniapp/AGENTS.md)
- 项目结构与构建命令：[README.md](README.md)

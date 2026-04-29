# NewAPI 利润与风控助手 MVP

这是一个面向 NewAPI 站长的外挂分析面板。它不会修改 NewAPI 源码，不接管请求链路，只读取 NewAPI 数据库中的数据，帮助站长快速看到收入、成本、毛利、亏损用户、异常消耗用户、渠道健康和每日告警。

## 适用对象

- 使用 NewAPI 搭建中转站的个人站长或团队
- 需要做模型利润分析、用户风控和渠道健康监控的运营人员
- 希望先用一个可落地 MVP 验证商业化方向的开发者

## 安全声明

- 本项目只读连接 NewAPI 数据库，不修改 NewAPI 原有表
- 本项目不会执行任意 SQL，不提供绕过风控、破解、盗刷、规避审核等功能
- 所有敏感配置通过 `.env` 管理
- 动态表名和字段名必须来自数据库探测后的白名单
- 强烈建议为 NewAPI 单独创建只读账号

## 项目结构

```text
中转站盈亏/
├─ backend/                  Fastify + TypeScript + Prisma
│  ├─ prisma/
│  └─ src/
├─ frontend/                 Next.js + TailwindCSS + Recharts
├─ docker-compose.yml
├─ .env.example
└─ README.md
```

## 快速开始

1. 一键启动

```bash
docker compose up --build
```

2. 打开前端

- 前端地址: [http://localhost:3301](http://localhost:3301)
- 后端健康检查: [http://localhost:4400/health](http://localhost:4400/health)
- 默认管理员账号: `admin`
- 默认管理员密码: `admin123456`

3. 登录后进入“系统设置”，在页面里填写 NewAPI 只读数据库连接并保存

4. 保存连接后再做表探测、表映射和模型成本配置

## 为什么现在不强制填写 `.env`

为了降低首次体验门槛，当前版本改成：

- 系统可以在没有 `.env` 的情况下直接启动
- NewAPI 数据库连接改为在后台页面里配置
- `.env` 只保留系统级可选覆盖项，例如管理员账号、JWT 密钥、Telegram 配置
- 生产环境仍然建议自定义管理员密码和 `APP_JWT_SECRET`

## `.env` 配置说明

核心配置如下：

- `APP_PORT`：后端端口，默认 `4000`
- `APP_HOST`：后端监听地址，默认 `0.0.0.0`
- `APP_JWT_SECRET`：登录态签名密钥
- `APP_DATABASE_URL`：本服务自己的数据库连接串
- `FRONTEND_ORIGIN`：允许访问后端的前端地址
- `NEWAPI_DB_TYPE`：当前 MVP 默认 `mysql`
- `NEWAPI_DB_HOST` / `NEWAPI_DB_PORT` / `NEWAPI_DB_USER` / `NEWAPI_DB_PASSWORD` / `NEWAPI_DB_NAME`：NewAPI 只读数据库配置
- `ADMIN_USERNAME`：管理员用户名
- `ADMIN_PASSWORD`：管理员密码
- `ADMIN_PASSWORD_HASH`：可选，若提供则优先使用哈希校验
- `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID`：可选，配置后可启用 Telegram 告警测试
- `COST_CURRENCY`：成本货币，默认 `CNY`
- `DEFAULT_PROFIT_RATE_ALERT_THRESHOLD`：默认毛利率告警阈值
- `DEFAULT_ABNORMAL_SPEND_MULTIPLIER`：默认异常消耗倍数
- `DEFAULT_REVENUE_MULTIPLIER`：默认收入倍率

## 如何给 NewAPI MySQL 创建只读账号

请在 MySQL 中执行以下 SQL：

```sql
CREATE USER 'newapi_ro'@'%' IDENTIFIED BY 'strong_password';
GRANT SELECT ON newapi.* TO 'newapi_ro'@'%';
FLUSH PRIVILEGES;
```

然后把 `.env` 中的 `NEWAPI_DB_USER` 和 `NEWAPI_DB_PASSWORD` 改为该账号。

## 如何配置表映射

1. 启动项目后先登录后台
2. 进入“系统设置”
3. 系统会自动探测 NewAPI 数据库中的表和字段
4. 先参考候选表列表，再手动填写：
   - 用户表、用户 ID、用户名、余额字段
   - 日志表、日志用户 ID、模型、消耗、创建时间字段
   - 渠道表、渠道 ID、名称、类型字段
   - 可选的错误、状态码、成功标记、耗时、输入输出 Token 字段
5. 点击“保存映射”

## 如何配置模型成本

第一版已实现模型成本 API：

- `GET /api/settings/model-costs`
- `POST /api/settings/model-costs`

支持两种算法：

1. 按消耗额度倍率

```text
cost = revenue * model_cost_ratio
```

2. 按 Token 成本

```text
cost = input_tokens / 1_000_000 * input_cost_per_1m
     + output_tokens / 1_000_000 * output_cost_per_1m
```

如果日志里没有输入/输出 Token，会自动退化成倍率计算。

## 如何设置 Telegram 告警

1. 在 `.env` 中填写：
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
2. 进入“系统设置”点击“测试 Telegram”
3. 进入“告警中心”点击“立即执行一次告警”

## 常见问题

### 1. 为什么仪表盘没有数据？

通常有三个原因：

- NewAPI 数据库连接不通
- 表映射未配置完整
- 选定时间范围内没有日志数据

### 2. 为什么成本是 0？

因为还没有配置模型成本，或者当前日志缺少对应模型配置。

### 3. 为什么渠道页为空？

因为日志表中可能没有渠道字段，或者尚未完成渠道相关映射。

### 4. 支持 SQLite 吗？

当前 MVP 默认支持 MySQL。代码结构已预留 `NEWAPI_DB_TYPE`，后续可以补全 SQLite 适配器。

## 后续路线图

- 完善设置页的模型成本表单与告警规则表单
- 支持 SQLite 只读探测与查询
- 增强快照读取策略，优先从快照读取历史数据
- 增加更细粒度的渠道错误分类
- 引入 Redis / 队列，异步化告警与快照任务
- 支持 CSV 导出、日报订阅和多管理员

# 豆常青 · jd-bean-keeper

[![npm version](https://img.shields.io/npm/v/jd-bean-keeper?logo=npm&label=npm)](https://www.npmjs.com/package/jd-bean-keeper)
[![CI](https://github.com/algovate/jd-bean-keeper/actions/workflows/ci.yml/badge.svg)](https://github.com/algovate/jd-bean-keeper/actions/workflows/ci.yml)
[![GitHub](https://img.shields.io/badge/GitHub-algovate%2Fjd--bean--keeper-181717?logo=github)](https://github.com/algovate/jd-bean-keeper)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> 京东账号的每日低风险巡检助手：京豆、优惠券到期、订单待办和价格保护巡检。

```bash
npm install -g jd-bean-keeper
```

`jd-bean-keeper` is published on npm as [`jd-bean-keeper`](https://www.npmjs.com/package/jd-bean-keeper). The package source is at [algovate/jd-bean-keeper](https://github.com/algovate/jd-bean-keeper).

它通过 [ego lite](https://github.com/citrolabs/ego-lite) 提供的 `ego-browser` 复用已登录的浏览器会话，不读取、不保存 Cookie。它只做自己账号下的低频、可撤销操作，不自动付款、不自动确认收货、不代写评价。

## 功能

| 模块 | 行为 |
| --- | --- |
| 签到中心 · 京豆天天领 | 调用签到中心页面自己的 `pc_interact_*` 接口签到；今日已签则跳过 |
| 签到中心 · 今日任务 | 开始任务 → 打开京东指定页面等待 >5 秒 → 校验 → 重新读取完成状态；已完成的任务不会重做 |
| 我的京豆 | 打开 `bean.jd.com/myJingBean/list`，由页面自带逻辑发送 PC 签到请求；首页 `doSign` 作为后备 |
| 购物返豆 | 有待领取订单时调用手动领取接口 |
| 优惠券 / 京豆到期 | 遍历优惠券分页、读取京豆逐日过期明细，生成 24 小时 / 3 天内到期提醒 |
| 订单待办 | 从首页订单卡片读取待付款、待收货、待评价、退款/售后数量 |
| 价格保护巡检（只读） | 检查最近三个月订单，列出页面仍显示可“申请价保”的商品；**不会提交申请** |
| 日报与通知 | 写入 `~/.local/state/jd-bean-keeper/reports/latest.md`，并通过 macOS 通知显示一行摘要 |

### 明确不做的

- 自动下单、自动支付、自动确认收货、自动退货
- 代写评价 / 伪造晒单图片（京东规则明确 AIGC 评价不计奖励）
- 绕过验证码 / 风控挑战、高频秒杀、批量账号
- App 专属活动（天天刮京豆、秒杀签到等）

## 快速开始

### 环境

- macOS（当前 LaunchAgent 安装脚本面向 macOS）
- Node.js 20+
- 已安装并登录的 [ego lite](https://github.com/citrolabs/ego-lite)（它提供 `ego-browser` CLI）
- 一个已登录京东的 ego 浏览器配置（例如从 Chrome 的已登录配置导入）

### 从 npm 安装

```bash
npm install -g jd-bean-keeper

mkdir -p ~/.config/jd-bean-keeper
cat > ~/.config/jd-bean-keeper/config.json <<'JSON'
{
  "profileName": "你的已登录京东的 ego 浏览器配置名",
  "macosNotification": true
}
JSON

jd-bean-keeper --version
jd-bean-keeper
```

也可以用 `npx -y jd-bean-keeper` 运行同一命令。安装、查看命令：

```bash
npm view jd-bean-keeper
npm install -g jd-bean-keeper@latest
```

### 从源码安装

```bash
git clone https://github.com/algovate/jd-bean-keeper.git
cd jd-bean-keeper
cp config/config.example.json config.local.json
# 编辑 config.local.json，把 profileName 改成你的 ego 浏览器配置名

npm test
./bin/jd-bean-keeper
```

首次运行前也可以在 ego 浏览器里手动打开京东确认登录状态。

成功后会生成：

```text
~/.local/state/jd-bean-keeper/logs/launchd.log              # 运行日志
~/.local/state/jd-bean-keeper/logs/runs.jsonl               # 结构化运行摘要（每行一个 JSON）
~/.local/state/jd-bean-keeper/reports/latest.md             # 最新中文日报
~/.local/state/jd-bean-keeper/reports/YYYY-MM-DD.md         # 当天日报
```

### macOS 每日定时

如果从 npm 安装：

```bash
bash "$(npm root -g)/jd-bean-keeper/deploy/macos/install.sh"
```

如果从源码安装，等价命令是：

```bash
./deploy/macos/install.sh        # 安装并加载 LaunchAgent
./deploy/macos/uninstall.sh      # 移除 LaunchAgent（保留 ~/.local/state 数据）
```

默认时间为每日 **09:07（Asia/Shanghai）**。修改时间可编辑 `deploy/macos/daily.plist.template` 里的 `StartCalendarInterval`，然后重新执行 `install.sh`。如果 Mac 当时在睡眠，launchd 会在下次唤醒时补跑（以系统行为为准）。

更多说明：

- [部署与配置](docs/setup.md)
- [架构与安全边界](docs/architecture.md)
- [更新日志](CHANGELOG.md)

## 配置

配置读取顺序：

1. 仓库根目录的 `config.local.json`（源码运行时）
2. `~/.config/jd-bean-keeper/config.json`（npm 全局安装时用这个）

```json
{
  "profileName": "你的 ego 浏览器配置名",
  "macosNotification": true
}
```

`profileName` 必须是 `ego-browser` 里的 profile 名称；如不知道，可运行：

```bash
ego-browser nodejs -e 'console.log(await profiles())'
```

不要把 Cookie、密码或验证码写入配置文件。

## 项目结构

```text
bin/jd-bean-keeper          # 带单实例锁的启动器、--help / --version
src/cli.mjs                 # ego-browser 的模块入口
src/run.mjs                 # 一次每日运行的编排
src/config.mjs              # 本地 / 用户级配置与状态目录
src/core/                   # 京东请求签名、时间、日报渲染、通知
src/features/               # 京豆、优惠券、价保、订单待办
deploy/macos/               # LaunchAgent 模板、安装/卸载脚本
scripts/                    # 启动 boot 文件与 plist 生成
test/                       # 纯函数单元测试（node --test）
docs/                       # 部署与架构说明

~/.local/state/jd-bean-keeper/   # 运行时数据（不在仓库中）
```

## 设计原则

1. **复用页面自己的签名 SDK**：通过页面已加载的 `window.PSign` 调京东自己的接口，不保存额外凭据。
2. **幂等**：每次先读取京东当前状态，只补未完成项；重复运行安全。
3. **只读优先**：第一阶段价格保护只巡检，不自动提交。
4. **失败隔离**：优惠券 / 价保等辅助巡检失败只记录在日报里，不影响当天签到领豆。
5. **不绕过风控**：出现登录失效或验证挑战就停止并在日志中标记 `LOGIN_REQUIRED`。

## English

**JD Bean Keeper** (`jd-bean-keeper` on [npm](https://www.npmjs.com/package/jd-bean-keeper)) is a small, safety-first daily assistant for a personal JD.com account. It upgrades a logged-in ego-browser session, completes the official sign-center tasks, claims manual shopping rebates, and produces a daily digest of coupon/bean expiry, order to-dos and read-only price-protection candidates. It never auto-pays, auto-confirms receipt, fabricates reviews or bypasses verification.

This is not an official JD.com project. JD may change its pages at any time, so selectors and APIs should be treated as best-effort and reviewed before use.

## License

[MIT](LICENSE)

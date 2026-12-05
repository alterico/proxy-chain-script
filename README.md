# Mihomo Proxy Chain

一个无第三方依赖的 JavaScript 配置覆写脚本，用于在支持 `main(config)` 覆写机制的 Mihomo 客户端中，自动生成并注入**链式代理（Proxy Chaining）**配置。

日常更新或切换配置文件时，手动修改 YAML 往往容易写错缩进或丢失自定义节点。使用本脚本，只需填好标准的代理连接参数，即可自动完成“新增末端节点 → 绑定 `dialer-proxy` → 加入目标分组”的全过程，并内置冲突与循环引用检查。

---

## 🤖 AI 助手开箱即用（推荐 · 内置 Agent Skill）

> [!TIP]
> **不想手动改代码？直接把 [SKILL.md](SKILL.md) 交给 AI 即可！**
>
> 本仓库内置标准化技能文件 [SKILL.md](SKILL.md)（兼容 Antigravity、Claude Code、Codex、Cursor 等 AI 编程工具）。只需把本仓库或 `SKILL.md` 交给 AI，并提供你的现有 Mihomo 配置与代理参数，AI 即可自动完成：**核对分组名与冲突检查 → 生成本地 `proxy-chain.local.js`（不污染原文件） → Node.js 校验 → 引导导入客户端**。

---

## 工作原理一览

```text
客户端流量 ──▶ [前置代理 dialer-proxy] ──▶ [末端代理 Chained-Proxy] ──▶ 目标服务器
```

- **前置代理（`dialer-proxy`）**：你现有配置中已经存在的一个节点或代理组，负责建立到末端代理的连接。
- **末端代理（本脚本注入的节点）**：你要新增的 SOCKS5 / HTTP 代理，最终由它连接目标服务器。
- **目标组（`targetGroup`）**：你现有配置中用来切换节点的分组，脚本会自动把新增的末端代理追加到这个分组里。

---

## 核心功能

- **零依赖、易复用**：纯原生 JavaScript，支持在 `chains` 数组中批量配置多个 SOCKS5 / HTTP 末端节点，每个节点可独立指定不同的前置代理和目标组。
- **安全追加与幂等复用**：按填写顺序将节点追加到目标组；重复执行相同配置会自动复用已有节点并清理重复项；若遇到同名但参数不同的已有节点，会直接报错防止误覆盖。
- **内置防错与防死循环检查**：
  - 校验必填字段、端口范围、IP/域名格式及 Mihomo 保留名称（如 `DIRECT`、`GLOBAL`）。
  - 检查前置代理和目标组是否存在，并沿 `proxy-groups[].proxies` 与 `dialer-proxy` 检测显式循环引用。
  - 若前置路径上存在开启 `include-all` 或 `include-all-proxies` 的分组，脚本会主动报错拦截，避免新注入的末端节点被自动收录进自己的前置组而形成死循环（由 `use` 引入的供应商成员仍需在客户端手动核对）。

---

## 快速上手（4 步完成）

### 第 1 步：准备本地脚本文件

下载本仓库的 [proxy-chain.js](proxy-chain.js)，在本地复制一份并重命名为 `proxy-chain.local.js`（推荐在本地副本中修改参数，避免后续同步更新时覆盖自己的配置，也不会被 Git 误提交）。

### 第 2 步：查清现有配置里的两个名字

打开你正在使用的 Mihomo 客户端，查看当前配置的原始 YAML，找到 `proxy-groups:`（或 `proxies:`）区域，记下两个**完全一致的名称**（注意大小写、符号及原有空格）：

1. **前置代理名**（填入 `dialer-proxy`）：作为第一跳的已有代理组或单个节点名，例如 `Upstream-Group`。
2. **目标组名**（填入 `targetGroup`）：你想在哪个分组里看到并切换新节点，例如 `Target-Group`。

### 第 3 步：填写脚本顶部的 `chains` 配置区

用任意文本编辑器打开 `proxy-chain.local.js`，按需修改文件顶部的 `chains` 数组。以下提供三种常见写法：

#### 场景 A：单个带账号密码的 SOCKS5 节点（最常见）

```js
const chains = [
  {
    name: 'Chained-Proxy',            // 自定义新节点名
    type: 'socks5',                   // 支持 'socks5' 或 'http'
    server: '198.51.100.1',           // 末端代理 IP 或域名（IPv6 不带方括号）
    port: 1080,                       // 端口（整数，不加引号）
    username: 'your_username',        // 用户名
    password: 'your_password',        // 密码
    'dialer-proxy': 'Upstream-Group', // 现有配置里的前置组/节点名
    targetGroup: 'Target-Group',      // 现有配置里的目标组名
  },
];
```

#### 场景 B：无需认证的 HTTP 代理

无需账密时，直接省略 `username` 和 `password` 两行即可（或同时留空 `''`）：

```js
const chains = [
  {
    name: 'Chained-HTTP',
    type: 'http',
    server: 'proxy.example.com',
    port: 8080,
    'dialer-proxy': 'Upstream-Group',
    targetGroup: 'Target-Group',
  },
];
```

#### 场景 C：批量注入多个链式节点

在 `chains` 数组中继续添加 `{ ... }` 对象即可，不同节点可以指向不同的前置代理和目标组：

```js
const chains = [
  {
    name: 'Chain-A',
    type: 'socks5',
    server: '198.51.100.1',
    port: 1080,
    username: 'user_a',
    password: 'pass_a',
    'dialer-proxy': 'Upstream-Group-A',
    targetGroup: 'Target-Group',
  },
  {
    name: 'Chain-B',
    type: 'http',
    server: '198.51.100.2',
    port: 8080,
    'dialer-proxy': 'Upstream-Group-B',
    targetGroup: 'Target-Group',
  },
];
```

> **提示**：如果想暂时停用注入而不移除脚本，将 `chains` 改为空数组 `const chains = [];` 即可原样返回原配置。

### 第 4 步：在客户端中加载并验证

1. 确认你的 Mihomo 客户端支持 JavaScript 配置覆写（入口为 `main(config)`）。
2. 在客户端的 **覆写 / 扩展脚本（Override / Script）** 功能中，导入本地的 `proxy-chain.local.js`（或将其内容粘贴到新建的 JS 覆写脚本中）。
3. 将该脚本绑定到对应配置（或设为全局覆写），然后**重新加载配置**。
4. 打开客户端的代理分组界面，进入你填写的 `targetGroup`，确认新节点已出现并选中测试连通性。

---

## 参数速查表

| 字段 | 类型 | 是否必填 | 说明 |
| --- | --- | --- | --- |
| `name` | 字符串 | 必填 | 新末端代理名称，例如 `Chained-Proxy`。列表内须唯一，首尾不能有空白；不能与已有组名或 `DIRECT`、`GLOBAL` 等 Mihomo 保留名称冲突。 |
| `type` | 字符串 | 必填 | 代理协议类型，仅支持 `socks5` 或 `http`。 |
| `server` | 字符串 | 必填 | 主机名或 IP 地址，例如 `198.51.100.1`。首尾不能有空白，IPv6 地址省略方括号。 |
| `port` | 整数 | 必填 | 端口号，`1` 至 `65535` 之间的整数（不要加引号），例如 `1080`。 |
| `username` | 字符串 | 选填 | 代理用户名。须与 `password` 同时填写，或同时省略/留空。 |
| `password` | 字符串 | 选填 | 代理密码。须与 `username` 同时填写，或同时省略/留空。 |
| `dialer-proxy` | 字符串 | 必填 | 输入配置中已有的前置代理节点或组名，按原名精确填写（包含原有的首尾空格）。 |
| `targetGroup` | 字符串 | 必填 | 输入配置中已有的目标组名，按原名精确填写。此字段仅供脚本定位分组，不会写入节点 YAML。 |

---

## 常见报错与排查

| 报错提示 | 常见原因 | 解决方法 |
| --- | --- | --- |
| `dialer-proxy 必须引用已有代理节点或代理组` / `targetGroup 必须引用已有代理组` | 填写的名称与原 YAML 不完全一致（常见于大小写、Emoji 或空格差异）。 | 打开原 YAML 复制完整名称，确保一字不差。 |
| `代理链的前置路径包含自动纳入本地节点的组` | 你指定的前置组开启了 `include-all` 或 `include-all-proxies`，会导致新注入的末端节点反过来被收录进前置组。 | 改用一个手动列出成员的前置代理组，或直接填写单个前置节点名。 |
| `代理链存在循环引用` | 前置代理与目标组形成了闭环（例如把 `Chained-Proxy` 放进了它自己的 `dialer-proxy` 所在分组）。 | 将 `dialer-proxy` 和 `targetGroup` 分开为不同的分组。 |
| `username 和 password 必须同时填写或同时留空` | 只填了用户名或只填了密码。 | 需要认证就两个都填；不需要认证就两个都删掉或留空 `''`。 |
| `name 与配置不同的已有代理节点同名` | 原 YAML 中已经存在同名节点，且连接参数不一致。 | 为当前脚本中的节点换一个新 `name`。 |

---

## 输入与输出 YAML 示例

以下展示使用脚本内置占位参数运行前后的 YAML 变化，也可作为排查配置结构的参考。相关语法参见官方 [Mihomo dialer-proxy](https://wiki.metacubex.one/config/proxies/dialer-proxy/)、[SOCKS](https://wiki.metacubex.one/en/config/proxies/socks/) 与 [HTTP](https://wiki.metacubex.one/en/config/proxies/http/) 文档。

<details>
<summary>点击展开输入 / 输出 YAML 对比</summary>

### 输入 YAML

```yaml
proxies:
  - name: Upstream-Proxy
    type: http
    server: 192.0.2.1
    port: 8080
proxy-groups:
  - name: Upstream-Group
    type: select
    proxies: [Upstream-Proxy]
  - name: Target-Group
    type: select
    proxies: [DIRECT]
```

### 输出 YAML

```yaml
proxies:
  - name: Upstream-Proxy
    type: http
    server: 192.0.2.1
    port: 8080
  - name: Chained-Proxy
    type: socks5
    server: 198.51.100.1
    port: 1080
    username: your_username
    password: your_password
    dialer-proxy: Upstream-Group
proxy-groups:
  - name: Upstream-Group
    type: select
    proxies: [Upstream-Proxy]
  - name: Target-Group
    type: select
    proxies: [DIRECT, Chained-Proxy]
```

</details>

---

## 许可与使用声明

本项目采用 [MIT License](LICENSE) 开源。

本项目由作者在 GPT 6.2 与 Gemini 4 辅助下编写、校验并整理文档。

本项目仅用于合法网络工程与通用代理配置学习。请遵守当地适用的法律法规。

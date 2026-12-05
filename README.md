# Mihomo Proxy Chain

一个无第三方依赖的 JavaScript 配置覆写脚本。填写标准代理连接参数后，脚本会把代理节点加入 Mihomo 配置，并通过 `dialer-proxy` 指定建立连接时使用的前置代理。

## 功能

- 批量注入 SOCKS5 和 HTTP 节点。每条配置可以指定不同的前置代理和目标组。
- 按填写顺序追加目标组成员。已有同名成员留在首次出现的位置，重复项会清除。
- 重复应用相同配置会复用已有节点。遇到同名但字段值不同或带有额外字段的节点时，脚本会报错。省略认证字段与填写空字符串等效。
- 检查已有引用和显式循环引用。脚本沿 `proxy-groups[].proxies` 和节点的 `dialer-proxy` 检查前置路径。路径上若有开启 `include-all` 或 `include-all-proxies` 的组，脚本会报错，避免链式节点被纳入自己的前置组。即使组有筛选规则，也请改用显式列出成员的前置组。由 `use` 引入的供应商成员仍需在客户端核对。

## 参数

在脚本顶部的 `chains` 数组中，每个对象定义一个末端代理。使用空数组 `[]` 可直接返回输入配置。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | 字符串 | 末端代理名称，例如 `Chained-Proxy`。在批量列表中须唯一，首尾不能有空白。避开已有组名及 `DIRECT`、`GLOBAL` 等 Mihomo 保留名称。 |
| `type` | 字符串 | `socks5` 或 `http`。 |
| `server` | 字符串 | 主机名或 IP 地址，例如 `198.51.100.1`。首尾不能有空白，IPv6 地址省略方括号。 |
| `port` | 整数 | `1` 至 `65535`，例如 `1080`。 |
| `username` | 字符串 | 代理用户名。与 `password` 同时填写或同时留空。 |
| `password` | 字符串 | 代理密码。与 `username` 同时填写或同时留空。 |
| `dialer-proxy` | 字符串 | 输入配置中已有的代理节点或组名，例如 `Upstream-Group`。按原名填写，包括原有的首尾空格。 |
| `targetGroup` | 字符串 | 输入配置中的目标组名，例如 `Target-Group`。按原名填写，包括原有的首尾空格。此字段仅供脚本使用。 |

## 使用

1. 确认客户端支持调用配置覆写脚本的 `main(config)` 入口，其中 `config` 是解析后的 Mihomo 配置对象。Mihomo 核心使用覆写结果中的 YAML 字段。
2. 将 `proxy-chain.js` 复制为 `proxy-chain.local.js`，在本地副本的 `chains` 中填写连接参数。确认前置引用和目标组已在输入 YAML 中声明。
3. 将本地副本加载为 JavaScript 覆写并应用配置。在客户端中核对目标组成员，选择新节点后验证连接。使用下方占位数据时可检查配置结构。

前置代理负责建立到 `Chained-Proxy` 的连接。随后由 `Chained-Proxy` 连接目标地址。相关字段见 [Mihomo 代理链](https://wiki.metacubex.one/config/proxies/dialer-proxy/)、[SOCKS](https://wiki.metacubex.one/en/config/proxies/socks/) 和 [HTTP](https://wiki.metacubex.one/en/config/proxies/http/) 文档。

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

使用脚本内置的占位参数时，输出等价于以下配置。也可以参考这个结构手动合并 YAML。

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

## 许可与使用声明

本项目采用 [MIT License](LICENSE) 开源。

本项目仅用于合法网络工程与通用代理配置学习。请遵守当地适用的法律法规。

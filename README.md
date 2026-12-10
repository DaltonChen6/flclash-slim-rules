# FlClash 极简分流覆写脚本

一份给 [FlClash](https://github.com/chen08209/FlClash)（mihomo 内核）使用的覆写脚本。把订阅里成百上千条规则、七八个策略组，压缩成几条主干规则，只保留一个手动选择节点。

## 特点

- 规则从万级压缩到个位数，启动快、常驻内存低
- 只保留一个 `PROXY` 策略组，不做自动测速、故障转移、负载均衡
- 国内域名与国内 IP 直连，其余流量全部走节点
- 规则数据使用 MRS 二进制格式，体积约为同等文本规则的十分之一
- 关闭 IPv6、进程匹配、局域网共享等手机场景用不到的开关

## 规则逻辑

按顺序匹配，命中即止。

| 顺序 | 规则 | 出口 | 作用 |
| --- | --- | --- | --- |
| 1-4 | `IP-CIDR` 本机与私有网段 | DIRECT | 访问路由器、局域网设备不绕代理 |
| 5 | `AND` 拦截 UDP 443 | REJECT | 阻断境外 QUIC，让应用回退 TCP |
| 6 | `DOMAIN-SUFFIX,opencode.ai` | DIRECT | 指定域名强制直连 |
| 7 | `RULE-SET,cn-domain` | DIRECT | 国内域名直连 |
| 8 | `RULE-SET,cn-ip` | DIRECT | 国内 IP 直连 |
| 9 | `MATCH,PROXY` | PROXY | 其余全部走节点 |

规则数据来源：[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)，由 mihomo 官方团队维护，每日自动构建。

## 使用方法

1. 在 FlClash 中进入「资源」→「脚本」→ 添加
2. 填入本仓库脚本的 Raw 链接
3. 打开配置文件详情，把脚本绑定到该配置
4. 保存并重新应用配置

Raw 链接：

```
https://raw.githubusercontent.com/DaltonChen6/flclash-slim-rules/main/flclash-override.js
```

国内直连 `raw.githubusercontent.com` 可能不稳定，可改用 jsDelivr 镜像：

```
https://cdn.jsdelivr.net/gh/DaltonChen6/flclash-slim-rules@main/flclash-override.js
```

jsDelivr 有缓存，修改后不会立刻生效，通常需要数小时。

## 已知问题


### DNS 污染与 SNI 嗅探

部分国内 DNS 会对被墙域名返回污染地址，例如把 `www.gstatic.com` 解析到某个国内 IP。客户端拿到这个污染 IP 后再发起连接，`cn-ip` 会把它判定为国内地址并走直连，直连到一个并非目标服务器的地址，表现为页面加载失败、搜索结果弹回主页。

脚本开启了 sniffer（`parse-pure-ip: true`、`override-destination: true`），会从 TLS 握手中提取真实域名（SNI），用域名重新匹配规则并发起连接，绕开污染 IP。这是保证 Google 系服务与 Play 商店正常工作的关键。

如果关闭 sniffer，必须同时删掉 `cn-ip` 规则，否则会出现“全局模式正常、规则模式打不开”的现象。
### QUIC（UDP 443）处理

脚本默认阻断目标 IP 不在中国大陆网段的 UDP 443 流量。多数节点（尤其是 Cloudflare 上的 vless over WebSocket）不支持 UDP 转发，若放行 QUIC，浏览器会尝试 HTTP/3 连接并长时间等待超时，表现为 Google 搜索卡住、页面回弹或无法打开。

阻断后浏览器会立即回退 TCP，功能不受影响。

若确认所用节点支持 UDP 转发，可删掉这一行以启用 QUIC：

```javascript
'AND,((NETWORK,UDP),(DST-PORT,443),(NOT,((RULE-SET,cn-ip)))),REJECT',
```

`RULE-SET,cn-ip,DIRECT` 这一条对 IP 形式的连接生效。Google Play 等应用下载时可能直接连接 IP，一旦该 IP 落在国内网段，会被判定为直连，导致下载失败（表现为全局模式正常、规则模式无法下载）。

遇到这种情况，删掉脚本 `rules` 中的这一行即可：

```javascript
'RULE-SET,cn-ip,DIRECT,no-resolve',
```

代价是国内部分使用 IP 直连的应用会走代理，延迟和流量略有增加。

## 注意

- 脚本会覆盖订阅自带的 `rules`、`proxy-groups`、`rule-providers` 和 `dns`
- `external-controller`、`port`、`socks-port` 等字段由 `...config` 原样保留，不会改动
- 取消脚本绑定即可完全恢复订阅原状

## 配置项说明

| 字段 | 值 | 说明 |
| --- | --- | --- |
| `mode` | rule | 规则模式 |
| `log-level` | warning | 只记录警告以上日志 |
| `ipv6` | false | 关闭 IPv6 |
| `allow-lan` | false | 不向局域网共享代理 |
| `find-process-mode` | off | 关闭进程名匹配 |
| `unified-delay` | true | 统一延迟计算方式 |
| `tcp-concurrent` | true | 同域名多 IP 并发连接 |

# FlClash 极简分流覆写脚本

一份给 [FlClash](https://github.com/chen08209/FlClash)（mihomo 内核）使用的覆写脚本。把订阅里成百上千条规则、七八个策略组，压缩成几条主干规则，只保留一个手动选择节点。

## 特点

- 规则从万级压缩到个位数，启动快、常驻内存低
- 只保留一个 `PROXY` 策略组，不做自动测速、故障转移、负载均衡
- 国内域名与国内 IP 直连，其余流量全部走节点
- 规则数据使用 MRS 二进制格式，体积约为同等文本规则的十分之一
- **Google 系域名强制使用海外加密 DNS 解析，绕开间歇性 DNS 污染**
- 关闭 IPv6、进程匹配、局域网共享等手机场景用不到的开关

## 规则逻辑

按顺序匹配，命中即止。

| 顺序 | 规则 | 出口 | 作用 |
| --- | --- | --- | --- |
| 1-4 | `IP-CIDR` 本机与私有网段 | DIRECT | 访问路由器、局域网设备不绕代理 |
| 5 | `DOMAIN-SUFFIX,opencode.ai` | DIRECT | 指定域名强制直连 |
| 6 | `RULE-SET,cn-domain` | DIRECT | 国内域名直连 |
| 7 | `RULE-SET,cn-ip` | DIRECT | 国内 IP 直连 |
| 8 | `MATCH,PROXY` | PROXY | 其余全部走节点 |

规则数据来源：[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)，由 mihomo 官方团队维护，每日自动构建。

## DNS 策略（关键）

国内 DNS 会对被墙域名返回污染地址，而且污染是**概率性**的——同一个域名有时返回真实 IP，有时返回伪造 IP。这会导致“这次能打开下次打不开”“这个搜索词能开换个词不行”之类的随机现象。

脚本用 `nameserver-policy` 把 Google 系域名的解析固定到海外加密 DNS，通过代理查询：

```javascript
'nameserver-policy': {
  '+.google.com': ['https://dns.google/dns-query#PROXY', 'https://cloudflare-dns.com/dns-query#PROXY'],
  '+.google.com.hk': [同上],
  '+.googleapis.com': [同上],
  '+.gstatic.com': [同上],
  ...
}
```

加密查询不受污染影响，结果稳定。`#PROXY` 后缀表示经由 `PROXY` 策略组发出查询。

首次解析需要经过代理往返，可能多等一两秒，之后走 DNS 缓存。

## 使用方法

1. 在 FlClash 中进入「资源」→「脚本」→ 添加
2. 填入本仓库脚本的 Raw 链接
3. 打开配置文件详情，把脚本绑定到该配置
4. 保存并重新应用配置

Raw 链接：

```
https://raw.githubusercontent.com/DaltonChen6/flclash-slim-rules/main/flclash-override.js
```

国内直连 `raw.githubusercontent.com` 可能不稳定，可改用 jsDelivr 镜像（注意 jsDelivr 有缓存，更新有延迟，可把 `@main` 换成具体 commit 哈希避开）：

```
https://cdn.jsdelivr.net/gh/DaltonChen6/flclash-slim-rules@main/flclash-override.js
```

## 已知问题

`RULE-SET,cn-ip,DIRECT` 这一条对 IP 形式的连接生效。如果有应用下载时直连 IP，而该 IP 落在国内网段，会被判定为直连。遇到无法访问时，删掉脚本 `rules` 中的这一行即可：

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

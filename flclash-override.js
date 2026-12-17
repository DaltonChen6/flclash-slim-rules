/**
 * FlClash 覆写脚本：极简单节点分流
 * opencode.ai 及其所有子域、所有路径强制直连
 */

const GROUP = 'PROXY';
const BASE = 'https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta';

const PROVIDERS = {
  'cn-domain': {
    behavior: 'domain',
    url: BASE + '/geo/geosite/cn.mrs',
    path: './ruleset/cn.mrs',
  },
  'cn-ip': {
    behavior: 'ipcidr',
    url: BASE + '/geo/geoip/cn.mrs',
    path: './ruleset/cn-ip.mrs',
  },
};

function buildProviders() {
  const out = {};
  for (const key of Object.keys(PROVIDERS)) {
    const p = PROVIDERS[key];
    out[key] = {
      type: 'http',
      behavior: p.behavior,
      format: 'mrs',
      url: p.url,
      path: p.path,
      interval: 86400,
    };
  }
  return out;
}

function main(config) {
  const proxies = (config.proxies || []).filter(
    (p) => p && typeof p.name === 'string'
  );

  if (proxies.length === 0) {
    throw new Error('订阅里没有解析到节点');
  }

  const names = proxies.map((p) => p.name);

  return {
    ...config,

    mode: 'rule',
    'log-level': 'warning',
    ipv6: false,
    'allow-lan': false,
    'find-process-mode': 'off',
    'unified-delay': true,
    'tcp-concurrent': true,

    profile: {
      ...(config.profile || {}),
      'store-selected': true,
    },

    proxies,

    'proxy-groups': [
      {
        name: GROUP,
        type: 'select',
        proxies: names,
      },
    ],

    'rule-providers': buildProviders(),

    rules: [
      'IP-CIDR,127.0.0.0/8,DIRECT,no-resolve',
      'IP-CIDR,10.0.0.0/8,DIRECT,no-resolve',
      'IP-CIDR,172.16.0.0/12,DIRECT,no-resolve',
      'IP-CIDR,192.168.0.0/16,DIRECT,no-resolve',
      'DOMAIN-SUFFIX,opencode.ai,DIRECT',
      'RULE-SET,cn-domain,DIRECT',
      'RULE-SET,cn-ip,DIRECT,no-resolve',
      'MATCH,' + GROUP,
    ],

    sniffer: {
      enable: true,
      'parse-pure-ip': true,
      'override-destination': false,
      sniff: {
        TLS: { ports: [443, 8443] },
        HTTP: { ports: [80, 8080, 8880] },
        QUIC: { ports: [443, 8443] },
      },
    },

    dns: {
      enable: true,
      ipv6: true,
      'enhanced-mode': 'fake-ip',
      'fake-ip-range': '198.18.0.1/16',
      'fake-ip-filter': [
        'rule-set:cn-domain',
        '*.lan',
        '+.local',
        'localhost.ptlogin2.qq.com',
        'time.*.com',
        'time.*.gov',
        'ntp.*.com',
        '+.pool.ntp.org',
        'time.android.com',
        '+.msftconnecttest.com',
        '+.msftncsi.com',
        '+.stun.*.*',
        '+.stun.*.*.*',
      ],
      'default-nameserver': ['223.5.5.5', '119.29.29.29'],
      nameserver: [
        'https://1.12.12.12/dns-query',
        'https://223.5.5.5/dns-query',
        'https://223.6.6.6/dns-query',
      ],
      'nameserver-policy': {
        'rule-set:cn-domain': [
          'https://1.12.12.12/dns-query',
          'https://223.5.5.5/dns-query',
          'https://223.6.6.6/dns-query',
        ],
      },
      'proxy-server-nameserver': [
        'https://1.12.12.12/dns-query',
        'https://doh.pub/dns-query',
      ],
      'direct-nameserver': [
        'https://1.12.12.12/dns-query',
        'https://223.5.5.5/dns-query',
      ],
    },
  };
}

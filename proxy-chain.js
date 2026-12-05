// Mihomo Proxy Chain v1.0.0
// 用户配置区。请复制到本地文件后再填写实际连接参数。
const chains = [
  {
    name: 'Chained-Proxy',         // 新代理名称，需唯一
    type: 'socks5',               // socks5 或 http
    server: '198.51.100.1',        // 主机名或 IP 地址
    port: 1080,                   // 1–65535 之间的整数
    username: 'your_username',    // 无需认证时与 password 一起省略
    password: 'your_password',
    'dialer-proxy': 'Upstream-Group', // 配置中已有的前置代理组或节点
    targetGroup: 'Target-Group',   // 配置中已有的目标组
  },
];

const reservedProxyNames = new Set([
  'DIRECT', 'REJECT', 'REJECT-DROP', 'COMPATIBLE', 'PASS', 'PASS-RULE', 'GLOBAL',
]);

function main(config) {
  if (!isRecord(config)) throw new Error('配置必须是对象');
  if (chains.length === 0) return config;
  const proxies = readList(config, 'proxies');
  const groups = readList(config, 'proxy-groups');
  const proxyByName = indexByName(proxies, 'proxies');
  const groupByName = indexByName(groups, 'proxy-groups');
  const addedProxies = [];
  const groupUpdates = new Map();
  const configuredNames = new Set();

  chains.forEach((entry, index) => {
    const label = `chains[${index}]`;
    const { proxy, targetGroup } = readChain(entry, label);
    const { name } = proxy;
    if (configuredNames.has(name) || groupByName.has(name)) {
      throw new Error(`${label}.name 重复或与已有代理组同名`);
    }
    configuredNames.add(name);

    const upstream = proxy['dialer-proxy'];
    if (!proxyByName.has(upstream) && !groupByName.has(upstream)) {
      throw new Error(`${label}.dialer-proxy 必须引用已有代理节点或代理组`);
    }
    const group = groupByName.get(targetGroup);
    if (!group) throw new Error(`${label}.targetGroup 必须引用已有代理组`);

    if (proxyByName.has(name)) {
      const existing = { ...proxyByName.get(name) };
      for (const key of ['username', 'password']) {
        if (existing[key] === '') delete existing[key];
      }
      if (Object.keys(existing).length !== Object.keys(proxy).length ||
          !Object.keys(proxy).every(key => existing[key] === proxy[key])) {
        throw new Error(`${label}.name 与配置不同的已有代理节点同名`);
      }
    } else {
      addedProxies.push(proxy);
    }

    const members = readList(groupUpdates.get(targetGroup) || group, 'proxies');
    if (!members.every(isExistingName)) throw new Error(`${label}.targetGroup 的成员必须是非空名称`);
    let found = false;
    const updatedMembers = members.filter(member => {
      if (member !== name) return true;
      if (found) return false;
      found = true;
      return true;
    });
    if (!found) updatedMembers.push(name);
    groupUpdates.set(targetGroup, { ...group, proxies: updatedMembers });
  });

  const finalProxies = [...proxies, ...addedProxies];
  const finalGroups = groups.map(group => groupUpdates.get(group.name) || group);
  checkCycles(finalProxies, finalGroups, configuredNames);
  return { ...config, proxies: finalProxies, 'proxy-groups': finalGroups };
}

function readChain(entry, label) {
  if (!isRecord(entry)) throw new Error(`${label} 必须是对象`);
  for (const key of ['name', 'server']) {
    if (!isName(entry[key])) throw new Error(`${label}.${key} 必须是非空字符串，且首尾不能有空白`);
  }
  for (const key of ['dialer-proxy', 'targetGroup']) {
    if (!isExistingName(entry[key])) throw new Error(`${label}.${key} 必须是非空字符串`);
  }
  const { name, type, server, port, username = '', password = '', targetGroup } = entry;
  if (reservedProxyNames.has(name)) throw new Error(`${label}.name 是 Mihomo 保留名称：${name}`);
  if (type !== 'socks5' && type !== 'http') throw new Error(`${label}.type 必须是 socks5 或 http`);
  if (!/^(?:[a-z\d._-]+|[a-f\d.]*:[a-f\d.:]+)$/i.test(server)) {
    throw new Error(`${label}.server 必须填写主机名或 IP 地址`);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${label}.port 必须是 1–65535 之间的整数`);
  }
  if (typeof username !== 'string' || typeof password !== 'string' ||
      Boolean(username) !== Boolean(password)) {
    throw new Error(`${label} 的 username 和 password 必须同时填写或同时留空`);
  }

  const proxy = { name, type, server, port, 'dialer-proxy': entry['dialer-proxy'] };
  if (username) Object.assign(proxy, { username, password });
  return { proxy, targetGroup };
}

function checkCycles(proxies, groups, configuredNames) {
  const references = new Map(proxies.map(proxy => [proxy.name, [proxy['dialer-proxy']]]));
  const groupsIncludingAllProxies = new Set();
  for (const group of groups) {
    references.set(group.name, Array.isArray(group.proxies) ? group.proxies : []);
    if (group['include-all'] === true || group['include-all-proxies'] === true) {
      groupsIncludingAllProxies.add(group.name);
    }
  }
  const visiting = new Set();
  const visited = new Set();

  function visit(name) {
    if (visiting.has(name)) throw new Error('代理链存在循环引用，请检查前置代理和目标组');
    if (!references.has(name) || visited.has(name)) return;
    // Mihomo can add the chain node itself to this group, including on repeated application.
    if (groupsIncludingAllProxies.has(name)) {
      throw new Error(`代理链的前置路径包含自动纳入本地节点的组：${JSON.stringify(name)}。请改用显式列出前置成员的组`);
    }
    visiting.add(name);
    references.get(name).forEach(visit);
    visiting.delete(name);
    visited.add(name);
  }

  configuredNames.forEach(visit);
}

function readList(record, key) {
  const value = record[key];
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error(`${key} 必须是数组`);
  return value;
}

function indexByName(entries, key) {
  const byName = new Map();
  entries.forEach((entry, index) => {
    if (!isRecord(entry) || !isExistingName(entry.name) || byName.has(entry.name)) {
      throw new Error(`${key}[${index}] 的名称缺失、无效或重复`);
    }
    byName.set(entry.name, entry);
  });
  return byName;
}

function isName(value) {
  return typeof value === 'string' && value.length > 0 && value === value.trim();
}

function isExistingName(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

---
name: mihomo-proxy-chain
description: Configure and validate a local Mihomo JavaScript override script (proxy-chain.local.js) from proxy-chain.js to inject SOCKS5/HTTP chained proxy nodes via dialer-proxy. Use when the user wants to set up, edit, or troubleshoot Mihomo proxy chaining with this repository.
---

# Mihomo Proxy Chain Skill

Help the user generate and validate a working `proxy-chain.local.js` override script from `proxy-chain.js` without modifying the tracked template file.

## Safety & Privacy Rules

- **Never** write real IPs, hostnames, usernames, or passwords into `proxy-chain.js`. Always create or edit `proxy-chain.local.js` (ignored by `.gitignore`).
- **Never** commit `proxy-chain.local.js` or real YAML configs to Git.
- Keep all generated comments and documentation technically neutral (generic proxy chaining configuration only).

## Workflow

### 1. Gather Inputs

Ask the user for (or inspect from their local Mihomo YAML if provided):

1. **Existing YAML names** (must match character-for-character, including case, emoji, and any leading/trailing spaces):
   - `dialer-proxy`: An existing upstream proxy or proxy-group name.
   - `targetGroup`: An existing proxy-group name where the new node should appear.
2. **Terminal proxy details** (one or more entries):
   - `name`: Unique node name (no leading/trailing whitespace; must not collide with existing groups or Mihomo reserved names: `DIRECT`, `REJECT`, `REJECT-DROP`, `COMPATIBLE`, `PASS`, `PASS-RULE`, `GLOBAL`).
   - `type`: `socks5` or `http`.
   - `server`: Hostname, IPv4, or IPv6 without brackets (no leading/trailing whitespace).
   - `port`: Integer `1`–`65535`.
   - `username` & `password` (optional): Must both be provided or both omitted/empty.

If the user provides their existing Mihomo YAML:
- Read `proxies` and `proxy-groups` to confirm exact names.
- Check whether the chosen `dialer-proxy` (or any group reachable from it) sets `include-all: true` or `include-all-proxies: true`. If so, warn the user and suggest an explicit-member proxy group or single upstream proxy instead, because `proxy-chain.js` rejects `include-all` on the upstream path to prevent self-inclusion loops.

### 2. Generate `proxy-chain.local.js`

1. Copy `proxy-chain.js` to `proxy-chain.local.js` (preserve all helper functions below `const chains = [...]` untouched).
2. Replace only the `chains` array at the top of `proxy-chain.local.js` with the user's entries.
   - Omit `username` and `password` when no authentication is needed.
   - Ensure `port` is a JavaScript integer, not a quoted string.

### 3. Validate Before Handing Off

If Node.js is available, run a quick dry-run check by loading `proxy-chain.local.js` in a VM/sandbox and calling `main(config)` twice against a mock config (or the user's parsed YAML) containing the referenced `dialer-proxy` and `targetGroup`:
- Confirm no error is thrown (catches invalid fields, reserved names, `include-all` traps, and cycles).
- Confirm idempotency (running `main()` twice produces identical output without duplicate nodes or members).

### 4. Guide Client Loading

Give the user concise next steps:
1. Import `proxy-chain.local.js` into their Mihomo client's JavaScript Override / Script feature (entry point: `main(config)`).
2. Bind it to the target profile and reload the configuration.
3. Open `targetGroup` in the client UI, select the newly injected node, and test connectivity.

## Common Error Reference

- `dialer-proxy 必须引用已有代理节点或代理组` / `targetGroup 必须引用已有代理组`: Exact name mismatch with the input YAML (check spaces/emoji/case).
- `代理链的前置路径包含自动纳入本地节点的组`: Upstream path contains a group with `include-all` or `include-all-proxies`; switch `dialer-proxy` to an explicit group or single node.
- `代理链存在循环引用`: `dialer-proxy` and `targetGroup` form a cycle; separate them.
- `username 和 password 必须同时填写或同时留空`: Provide both or remove both.
- `name 与配置不同的已有代理节点同名`: Rename the new node in `chains`.

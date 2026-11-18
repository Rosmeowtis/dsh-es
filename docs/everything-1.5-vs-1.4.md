# Everything 1.4.1.1032 与 1.5.0.1424b：更新汇总、版本差异，及对 dsh-es 的影响

> 抓取时间：2026-11-18。版本细节以 voidtools 官方发布说明为准（Changes.txt、论坛发布帖、官方命令行文档）。
> 每条信息标注证据等级：**【官方】**＝官方原文／官方文档；**【实测】**＝本机或下载官方产物验证；**【未确认】**＝官方资料查不到，本文不给结论。

## 0. 结论摘要

1. **1.4.1.1032**（2026-01-23，正式版）只有 **2 条**更新：修一个「以点号结尾的文件被启动」的安全问题，修 MSI 安装器不停止 Everything 的问题。1.4 线已进入维护状态，近几个版本全是安全／安装器／本地化修补。
2. **1.5.0.1424b**（2026-10-15，Beta）有 **12 条**：7 条修复、1 条新增（繁體中文／Français 本地化）、4 条改进，重点是 **Everything Service 连接安全 + IPC 安全（只接受同会话客户端）**、通配符改进、「多搜索合并 + 排序混合」崩溃修复。
3. **es.exe 并不随 Everything 主程序打包**（官方把 ES 列为下载页上的独立条目；1.4.1.1032 与 1.5.0.1424b 的官方 portable ZIP 实测只有 `Everything.exe` + `Everything.lng`）。所以「1.4.1.1032 的 es.exe / 1.5.0.1424b 的 es.exe」在打包层面并不存在——两者共用同一个独立发布的 ES。
4. **ES 当前版本**：官网下载页是 **1.1.0.38**，GitHub Releases／Changes.txt 已到 **1.1.1.39**（2026-10-16）。二者都 ≥ 1.1.0.37，**dsh-es 的版本要求继续满足**。
5. **命令行开关没有破坏性变化**：dsh-es 用到的全部开关（`-get-result-count`、`-viewport-offset`、`-viewport-count`、`-sort`、`/ad`、`/a-d`、`-name`、`-path-column`、`-json`、`-size-format`、`-date-format`、列开关）在 ES 1.1.0.37 与 1.1.0.38 的帮助里都存在；**1.1.0.38 只新增两个 journal 过滤开关，没有删除或改名任何一个**。
6. **ES 对 1.4／1.5 都兼容**：ES 1.1.0.31a（2025-09-05）明确「added Everything 1.5 support」，1.1.0.37 在其之后。所以升级到 Everything 1.5 不会让现有 es.exe 失效。
7. **对 dsh-es 的判断：无破坏性影响，不需要改代码。** 需要留意 3 个行为差异（自然排序、IPC 同会话限制、索引重建期），见 §5.3；另有 2 处**文档措辞**与实际不符，建议修正（§5.5）。

---

## 1. 版本与证据来源

| 项目 | 版本 | 通道 | 发布日期 | 官方来源 |
|---|---|---|---|---|
| Everything | 1.4.1.1032 | 正式版（稳定） | 2026-01-23（周五） | [Changes.txt](https://www.voidtools.com/Changes.txt) |
| Everything | 1.5.0.1424b | Beta | 2026-10-15 | 论坛发布帖 `[1424b]` + [下载页](https://www.voidtools.com/downloads/) |
| ES（es.exe） | 1.1.0.38 | 官网下载项 | 2026-09-13（周日） | [下载页](https://www.voidtools.com/downloads/) + [es/Changes.txt](https://github.com/voidtools/es) |
| ES（es.exe） | 1.1.1.39 | GitHub Releases | 2026-10-16（周五） | 同上（**下载页尚未更新到此版本**） |

两个 Everything 版本都仍在官网下载页提供（1.4.1.1032 为「下载 Everything 1.4.1.1032」，1.5.0.1424b 为「下载 Everything 1.5.0.1424b Beta」），即 1.5 至今仍未转正式版。**【官方】**

---

## 2. Everything 1.4.1.1032 的更新

### 2.1 官方原文（Changes.txt，逐字）

```text
Friday, 23 January 2026: Version 1.4.1.1032
	fixed a security issue with launching files ending with a dot (.)
	fixed an issue with the msi installer not stopping Everything.
```

### 2.2 中文释义

| 类型 | 内容 | 对使用者的实际含义 |
|---|---|---|
| 修复（安全） | 修掉「启动以点号（`.`）结尾的文件」时的安全问题 | 双击／命令行启动 `xxx.` 这类畸形文件名不再触发该问题；属于防御性修补，日常搜索不受影响 |
| 修复（安装器） | MSI 安装器未停止 Everything | 用 `.msi` 覆盖安装／升级时不再出现「旧实例没退、文件被占用」 |

### 2.3 上下文：1.4 线已进入维护期

同文件里 1.4.1.1026 → 1.4.1.1032 的条目全部是安全修补、安装器修补、本地化更新与 shell 扩展兼容性，没有新增功能：

| 版本 | 日期 | 性质 |
|---|---|---|
| 1.4.1.1026 / 1027 | 2024-08 / 2025-05 | 本地化、DLL 劫持加固 |
| 1.4.1.1028 | 2025-06-20 | 右键菜单异常崩溃修复 |
| 1.4.1.1029 | 2025-10-13 | 证书问题、shell 扩展兼容 |
| 1.4.1.1030 | 2025-11-04 | **服务安全**（DACL、服务连接校验） |
| 1.4.1.1031 | 2026-01-22 | MSI 服务启停、shell 扩展兼容 |
| 1.4.1.1032 | 2026-01-23 | 点号文件名安全、MSI 停止服务 |

**【官方】** 由此可见：1.4 不会再有功能演进，新功能只在 1.5。

---

## 3. Everything 1.5.0.1424b（Beta）的更新

### 3.1 官方原文（论坛 `[1424b] 15th October 2026`，逐字）

```text
[1424b] 15th October 2026
fixed a crash with combining multiple searches when using sort mixing.
fixed an issue with formatting dates.
fixed an issue with MP3 files showing the year as 0.
fixed an issue with search history being added twice when opening a bookmark.
fixed an issue with pinning Everything to the Taskbar from the Start menu.
fixed an issue with the old localized Everything 1.4 folder context item showing after installing 1.5.
fixed an issue with reconnecting to the Everything Service when disconnected.
added localization support for 繁體中文 and Français.
improved Everything Service connection security. Everything clients now check the Everything Service is trusted.
improved Everything IPC security. Everything now only accepts IPC connections from clients in the same session.
improved the beta installer. Everything 1.5a is removed from startup and the Everything 1.5a Service is uninstalled.
improved wildcards.
```

### 3.2 中文释义（按类型分组）

**修复（7 条）**

| 内容 | 含义 |
|---|---|
| 多个搜索合并 + 排序混合时的崩溃 | 1.5 的「多搜索合并」（combining multiple searches）与「排序混合」（sort mixing，文件与文件夹混排）同时使用时崩溃 |
| 日期格式化问题 | 日期显示／格式化异常 |
| MP3 文件的年份显示为 0 | 属性（property）读取年份字段的缺陷 |
| 打开书签时搜索历史被加两次 | 书签与搜索历史联动缺陷 |
| 从开始菜单固定到任务栏失败 | 任务栏固定（pinning）问题 |
| 装了 1.5 后仍显示 1.4 的本地化文件夹右键菜单项 | 旧 shell 扩展残留 |
| 与 Everything Service 断线后无法重连 | 服务连接恢复 |

**新增（1 条）**：繁體中文、Français 本地化支持。

**改进（4 条）**

| 内容 | 含义 |
|---|---|
| Everything Service 连接安全：客户端现在校验 Service 是否可信 | 与 1.4.1.1030 的服务校验同一条演进线：只有 voidtools 签名的 `Everything.exe` 能连服务，1.5 里客户端侧也加校验 |
| Everything IPC 安全：只接受**同一会话**内的客户端连接 | 跨会话（例如另一个登录会话／提权隔离场景）的 IPC 客户端连不上 |
| Beta 安装器：移除 1.5a 自启动、卸载 1.5a 服务 | 从 1.5a Alpha 升级到 Beta 时的清理 |
| 通配符（wildcards）改进 | 搜索语法层面，见 §4 |

### 3.3 上下文：1421b–1424b 的演进主线

短短两个月内的连续 beta 都在同几处收尾，说明 1.5 的重构重心：

| 版本 | 日期 | 主线 |
|---|---|---|
| 1420b | 2026-08-10 | 文件／文件夹混合 + 排序 |
| 1421b | 2026-08-13 | `index-frn:` 崩溃、MSI 安装器、**多搜索合并** |
| 1422b | 2026-08-13 | 多搜索合并 |
| 1423b | 2026-08-13 | HTTP Server 通配符 DoS、多搜索合并、搜索历史、Türkçe 本地化 |
| 1424b | 2026-10-15 | 多搜索合并 + 排序混合崩溃、日期、IPC／服务安全、通配符 |

**【官方】**「多搜索合并」「排序混合」「IPC 安全」是 1.5 独有的新机制——1.4 根本没有这两个概念。

---

## 4. 1.5 与 1.4 的差别（按功能点分组）

官方把 1.5 的差别列为两组：`What's New`（16 项）与 `Improvements`（11 项），见论坛发布帖与官方 [What's New](https://www.voidtools.com/support/everything/whats_new/) 页。下表按**功能点**重排，并对照 1.4 的官方 What's New 列表。

### 4.1 索引与属性

| 功能点 | 1.4 | 1.5 | 来源 |
|---|---|---|---|
| 属性索引 | 只索引**大小／日期／属性**（1.4 的 What's New：Size, Dates and Attributes Indexing） | **任意属性（property）**的索引、搜索、显示与排序 | 【官方】What's New |
| 属性搜索 | 无 | 可按属性名搜索／显示／排序（如 `length`、`width`、`height`） | 【官方】命令行文档：`-sort`／`-<property-name>`／`-add-columns`「Requires Everything 1.5」 |
| 虚拟目录 | 无 | 索引虚拟文件夹（Index virtual folders） | 【官方】 |
| 卷支持 | NTFS／ReFS 等（1.4 新增 ReFS） | **FAT 索引**（FAT indexing） | 【官方】 |
| 硬链接 | 无专项 | 硬链接跟踪（Hard link tracking） | 【官方】Improvements |
| 重复文件 | 无内置 | Find duplicates | 【官方】 |

### 4.2 搜索语法与行为

| 功能点 | 1.4 | 1.5 | 来源 |
|---|---|---|---|
| 搜索速度 | 基准 | 更快（Faster searching） | 【官方】 |
| 加权搜索 | 无 | Weighted searches | 【官方】Improvements |
| 忽略标点／空白 | 无 | Ignore Punctuation／Ignore white space | 【官方】Improvements |
| 前缀／后缀匹配 | 无 | Prefix and suffix search options | 【官方】Improvements |
| 分解字符串匹配 | 无 | Decomposition string matching | 【官方】 |
| 通配符 | 基准 | 1424b 再次「improved wildcards」 | 【官方】1424b |
| 正则锚定 | —（README 记录：1.4 上锚定模式可能静默返回空） | 是否修复**【未确认】** | — |
| 结果省略 | 无 | Omit results | 【官方】 |

### 4.3 排序

| 功能点 | 1.4 | 1.5 | 来源 |
|---|---|---|---|
| 排序速度 | 1.4 的 What's New：Fast Sorting | 更快，且支持任意属性排序 | 【官方】 |
| 自然排序 | 字典序 | **Natural sort**（`item2` 排在 `item10` 之前） | 【官方】What's New |
| 文件／文件夹混排 | 不混排 | Mix files and folders（可开关） | 【官方】 |

### 4.4 索引变更记录（Index Journal）

| 功能点 | 1.4 | 1.5 | 来源 |
|---|---|---|---|
| 变更日志查询 | 无 | Index Journal（`-j`／`-journal` 系列） | 【官方】ES 1.1.0.31a「added Journal support」+ 1.5 命令行文档 Journal 整节标「Requires Everything 1.5」 |
| 变更位置／动作过滤 | 无 | `-get-journal-id`／`-get-journal-pos`／`-action-filter`／`-watch` 等 | 【官方】命令行文档 |

> 这是 1.4→1.5 里**唯一直接落在 es.exe 上**的大块能力（ES 侧在 1.1.0.31a 引入，1.1.0.38 又加了 `-added-filename-only`／`-removed-filename-only`）。dsh-es 不使用。

### 4.5 命令行（ES / es.exe）

| 功能点 | 1.4 时代 | 1.5 时代 | 来源 |
|---|---|---|---|
| ES 版本线 | 1.1.0.x | 1.1.0.31a 起支持 Everything 1.5；1.1.1.39 起支持多会话 | 【官方】es/Changes.txt |
| 任意属性排序 | 仅 12 个固定字段 | 另支持任意 `property-name`（`-sort length`） | 【官方】命令行文档 |
| 任意属性列 | 仅固定列 | `-<property-name>`、`-add-columns`、`-set-column-colors`、`-set-column-widths` | 【官方】同上，均标「Requires Everything 1.5」 |
| 混排 | 无 | `-sort-mix`／`-no-sort-mix` | 【官方】ES 1.1.0.38 |
| 书签／筛选器宏 | 无 | ES 可引用 Everything 书签与筛选器宏 | 【官方】同上，标「Requires Everything 1.5」 |
| 其余既有开关 | — | `/ad`、`/a-d`、`-get-result-count`、`-viewport-offset`、`-viewport-count`、`-json`、`-name`、`-path-column`、`-size-format`、`-date-format` **均未改动** | 【官方】命令行文档 + 【实测】两个 ES 版本 `-help` 对比 |

### 4.6 界面与工作流

| 功能点 | 1.4 | 1.5 | 来源 |
|---|---|---|---|
| 主题 | 亮色 | Dark mode | 【官方】 |
| 标签页／Findbar／Sessions／文件夹侧栏 | 无 | 4 项新 UI 构件 | 【官方】What's New |
| 撤销 | 无 | Undo System | 【官方】 |
| 后台更新 | 无（更新会重启／打断） | Update in background | 【官方】 |
| 筛选器／书签 | 旧结构 | Filter rework、Bookmarks rework | 【官方】Improvements |
| 设置迁移 | 无内置 | Import and Export Settings | 【官方】 |

### 4.7 服务、安全与稳定性

| 功能点 | 1.4 | 1.5 | 来源 |
|---|---|---|---|
| 服务连接校验 | 1.4.1.1030 起服务侧校验（只有签名 exe 能连） | 1.5 再加**客户端侧**校验（客户端检查 Service 可信） | 【官方】1424b + Changes.txt |
| IPC 会话隔离 | 无 | 只接受**同会话**客户端 | 【官方】1424b |
| 服务重连 | — | 1424b 修复断线重连 | 【官方】1424b |
| HTTP Server | 1.4 有，2023 年修过 DoS | 1423b 修通配符复杂查询 DoS、读写权限错误 | 【官方】1423b／Changes.txt |
| 插件机制 | 无 | Plugin support（HTTP／ETP／Server 拆成插件，1421b 起有 MSI） | 【官方】Improvements + 下载页插件区 |

---

## 5. 对本项目 dsh-es 的影响

dsh-es 的调用面（见 `lib/core.js`：`buildCountArgv`／`buildSearchArgv`）很小：两次 es.exe 进程——一次 `-get-result-count` 求总数，一次 `-viewport-offset/-viewport-count` + `-json` 取窗口。因此影响面就落在「这些开关在 1.4／1.5 的 ES 上是否照旧」。

### 5.1 es.exe 版本要求核对

**先纠正一个前提（重要）**：es.exe **不是** Everything 主程序的一部分。

| 证据 | 结论 |
|---|---|
| 官方下载页把 [Command-line Interface] 列为独立下载项，条目名 `ES-1.1.0.38.x64.zip` 等 | ES 独立发布 【官方】 |
| 官方 CLI 文档 Requirements 只写「Everything must be installed and running」 | 不承诺随安装包附带 【官方】 |
| `Everything-1.4.1.1032.x64.zip` 解包：仅 `everything.exe`（2272424 B）+ `Everything.lng` | **不含 es.exe** 【实测】 |
| `Everything-1.5.0.1424b.x64.zip` 解包：仅 `Everything.exe`（5146280 B）+ `Everything.lng` | **不含 es.exe** 【实测】 |
| 本机 scoop：`everything-np 1.4.1.1030`（主程序）与 `everything-cli 1.1.0.37`（ES）是两个独立包 | 印证分包 【实测】 |
| 1.4.1.1032 与 1.5.0.1424b 的 `Setup.exe` 是否附带 es.exe | **【未确认】**（安装包载荷压缩，字节扫描查不到 `es.exe`／`Everything.exe` 明文，无法据此下结论） |

**那么「1.4.1.1032 和 1.5.0.1424b 的 es.exe 是否仍满足 ≥ 1.1.0.37」怎么答：**

| 判断项 | 结论 | 依据 |
|---|---|---|
| 两个 Everything 版本各自「附带的 es.exe」 | 打包层面不存在 | 【实测】portable ZIP 不含 es.exe |
| 它们实际共用的 ES 版本 | 官网下载页 = **1.1.0.38**；GitHub Releases = **1.1.1.39** | 【官方】 |
| 是否满足 dsh-es 的「≥ 1.1.0.37」 | **满足**（1.1.0.38 > 1.1.0.37，1.1.1.39 更高） | 【官方】+【实测】`-version` |
| 用户现有的 1.1.0.37 是否还能用 | **能**：1.1.0.31a 已「added Everything 1.5 support」，1.1.0.37 在其之后 | 【官方】es/Changes.txt |
| 1.1.0.37 能否连 Everything 1.5 的 IPC | 官方无逐版本兼容表，按 1.1.0.31a 的说明推定可用；多会话场景建议升级 | 【官方】+ 推断，见 §5.3 R1 |

本机实测（当前环境：Everything 1.4.1.1030 + ES 1.1.0.37）：

- `es.exe -version` → `1.1.0.37`；`es.exe -get-everything-version` → `1.4.1.1030`。
- 用下载的 `ES-1.1.0.38` 对运行中的 1.4.1.1030 执行 dsh-es 形状的 argv，全部 `exit=0`，输出字段与 `parseRows` 的期望一致：

```text
es.exe -viewport-offset 0 -viewport-count 3 -name -path-column -json ext:ts
→ [{"name":"...","path":"..."}, ...]                        exit=0
es.exe -viewport-offset 500 -viewport-count 2 -name -path-column -json ext:ts
→ 第 501/502 条                                          exit=0
es.exe -get-result-count ext:ts
→ 275683                                                 exit=0
es.exe -viewport-offset 0 -viewport-count 1 -name -path-column -attributes -size -size-format 1 -date-modified -date-format 1 -json ext:ts
→ attributes:32, size:777, date_modified:"2026-07-05T20:24:30"  exit=0
```

→ ES **新版本对老 Everything（1.4）向后兼容**，dsh-es 的解析路径不变。

### 5.2 命令行开关逐项核对

| 开关 | dsh-es 用途 | ES 1.1.0.37 | ES 1.1.0.38 | 1.5 官方 CLI 文档 | 变化 |
|---|---|---|---|---|---|
| `-get-result-count` | 求 `total` | ✓（ES 1.1.0.12 起） | ✓ | ✓ 未标 1.5 | **无** |
| `-viewport-offset` / `-viewport-count` | 服务端分页，避免拉前缀 | ✓ | ✓ | ✓ 未标 1.5 | **无** |
| `-sort <field[-ascending\|-descending]>` | 排序 | ✓ 12 个字段 | ✓ 同 12 个 | ✓ 形式不变；新增「任意 property，Requires Everything 1.5」 | **只增不减**（字段集合扩大） |
| `/ad` / `/a-d` | `type=folder/file` | ✓ | ✓ | ✓ 未标 1.5 | **无** |
| `-name` + `-path-column` | 拼接完整路径 | ✓ | ✓ | ✓ 未标 1.5 | **无** |
| `-json` | 结构化输出 | ✓ | ✓ | ✓ 未标 1.5 | **无**（官方未标变化；1.5 侧字段集【未确认】） |
| `-size-format 1` | 字节而非人性化字符串 | ✓ | ✓ | ✓ 未标 1.5 | **无** |
| `-date-format 1` | ISO-8601 | ✓ | ✓ | ✓ 未标 1.5 | **无** |
| `-size` / `-attributes` / `-date-created\|modified\|accessed` | 列输出 | ✓ | ✓ | ✓ 未标 1.5 | **无** |

**ES 1.1.0.37 → 1.1.0.38 的全部差异**（两个官方 `-help` 输出取开关集合后求差，127 → 129 个开关）**【实测】**：

```text
仅 1.1.0.38 新增：-added-filename-only, -removed-filename-only
仅 1.1.0.37 独有：无
```

其余差异全是帮助文本措辞（`-journal` 参数名写作 `[filename-filter]` 等）。**没有任何 dsh-es 依赖的开关被删除或改名。**

### 5.3 需要注意的行为差异（不影响代码，影响语义／运维）

| 编号 | 差异 | 对 dsh-es 的具体表现 | 处置 |
|---|---|---|---|
| R1 | 1424b 收紧 IPC：**只接受同会话客户端**；ES 1.1.1.39 才「added support for multiple sessions」 | 若 Everything 与 es.exe 分处不同会话（提权／多用户／远程会话混合），es.exe 可能连不上，而 dsh-es 会把这类失败经 `esErrorText` 报成「Everything 索引未运行（退出码 8）」 | 用 1.5 时把 ES 升到 **≥ 1.1.1.39**；出现该报错先排查会话，而不是简单“启动 Everything” |
| R2 | 1.5 引入 **Natural sort** | `sort=name` 的窗口顺序与 1.4 不同（`item2` 现在排在 `item10` 前）。`total` 不变，但按 `offset` 维护的游标在跨版本时不可比 | 文档里注明：换大版本后分页游标需重新开始 |
| R3 | 1.5 有「后台更新」「索引重建」与属性索引 | 升级 1.5 后首次建库／重建期间，`total` 可能偏小或结果暂缺 | 升级后先跑一次 `es.exe -get-result-count ""` 观察索引是否就绪；【未确认】具体表现 |
| R4 | 1.5 改动搜索语义：通配符改进、忽略标点／空白、前缀后缀、加权搜索 | 同一 `query` 在 1.4／1.5 下命中集合可能不同；README 里「1.4 上 `regex:` 锚定可能静默返回空」这类 1.4 专属说明需要在新版本上复核 | 文档加一句「语法语义以所运行的 Everything 版本为准」 |
| R5 | `-json` 在 1.5 下是否新增字段【未确认】 | dsh-es 只读 `path`/`name`/`attributes`/`size`/`date_*`，多出字段会被忽略（推断，无害） | 无需处理 |

### 5.4 未确认项（官方资料查不到，不作结论）

| 编号 | 未确认内容 | 为什么 |
|---|---|---|
| U1 | 1.4.1.1032／1.5.0.1424b 的 **Setup.exe** 是否附带 es.exe | 安装包载荷压缩，字节扫描无明文；官方文档也未声明 |
| U2 | `-json`／`-viewport-offset`／`-viewport-count`／`-name`／`-path-column` 的**引入版本** | `es/Changes.txt` 没有记录这些条目（只记录到 `-get-result-count` = 1.1.0.12）。README 的「1.1.0.37 起」**没有官方依据**，只是保守下界 |
| U3 | Everything 1.5 下 `-json` 的字段集合是否与 1.4 完全一致 | 官方未说明；未在 1.5 实机验证 |
| U4 | 1.5 升级／重建索引期间 es.exe 的返回表现 | 需实机升到 1.5 才能验证 |
| U5 | `regex:` 锚定模式在 1.5 是否已修复 | 官方 Changes 未提 |
| U6 | `-sort file-list-file-name`（dsh-es 现用名）在 1.5 下是否真正生效 | 官方列名是 **`filelist-filename`**；实测 `-sort file-list-file-name` 也 `exit=0`（ES 不校验未知属性名），但未验证排序是否真的按该字段执行，见 §5.5 |

### 5.5 建议动作（本文不改代码，仅记录）

| 编号 | 建议 | 理由 |
|---|---|---|
| A1 | README「es.exe：随 Everything 附带」「1.1.0.37 起（随 Everything 1.4 附带）」改为「ES 是独立下载项；1.1.0.31a 起支持 Everything 1.5；建议 ≥ 1.1.0.38（多会话场景 1.1.1.39）」 | 与官方分发方式不符（§5.1 实测） |
| A2 | 核对 `lib/core.js` 的 `SORT_FIELDS` 中 `file-list-file-name`：官方列名是 `filelist-filename` | ES `-help`（1.1.0.37／1.1.0.38）与 1.5 CLI 文档都写 `filelist-filename`；现名能否生效【未确认】（U6） |
| A3 | 在 README「限制与坑」补一条：Everything 1.5 下为自然排序、IPC 限同会话 | 给使用者一个跨版本排查线索（§5.3 R1/R2） |
| A4 | 若准备支持 1.5，补一条依赖真实 es.exe 的冒烟测试（当前 `test/**` 全是纯函数测试，跑不到 es.exe） | 1.5 转正式版时能提前发现 `-json` 形状变化 |

---

## 6. 复现方式

### 6.1 官方资料

| 内容 | 地址 |
|---|---|
| 1.4 全部版本的 Changes | <https://www.voidtools.com/Changes.txt> |
| 1.5 全部 beta 的发布帖（`#changes` 锚点） | <https://www.voidtools.com/forum/viewtopic.php?f=12&t=9787#changes>（打印视图：`?t=9787&view=print`） |
| 1.5 与 1.4 的功能总览 | <https://www.voidtools.com/support/everything/whats_new/> |
| ES 命令行文档（含「Requires Everything 1.5」标注） | <https://www.voidtools.com/support/everything/command_line_interface/> |
| ES 变更记录 | <https://github.com/voidtools/es/blob/master/Changes.txt>（`-help` 里也是这套措辞） |
| 下载与版本 | <https://www.voidtools.com/downloads/> |

### 6.2 本机验证命令

```powershell
# 现有环境
es.exe -version                  # → 1.1.0.37
es.exe -get-everything-version   # → 1.4.1.1030

# 官方产物对照（下载到 %TEMP%\ev-verify）
Expand-Archive Everything-1.4.1.1032.x64.zip -DestinationPath e14
Expand-Archive Everything-1.5.0.1424b.x64.zip -DestinationPath e15
Expand-Archive ES-1.1.0.38.x64.zip            -DestinationPath es38
Get-ChildItem e14,e15 -Recurse -File | Select Name,Length   # 只有 Everything.exe + Everything.lng
.\es38\es.exe -version                                      # → 1.1.0.38

# 开关集合求差（比较两个 -help 输出的开关行）
Compare-Object (es.exe -help) (.\es38\es.exe -help)
```

---

## 7. 一句话回答

- **1.4.1.1032**：2 条修复（点号结尾文件的安全问题、MSI 不停止 Everything）——维护版，无新功能。
- **1.5.0.1424b**：12 条（7 修复 / 1 新增本地化 / 4 改进），核心是服务与 IPC 安全、通配符、多搜索合并 + 排序混合的崩溃。
- **1.5 vs 1.4**：属性索引、Index Journal、自然排序、FAT／虚拟目录、重复文件、暗色模式、标签页、插件化、加权搜索等新能力；1.4 停在「安全 + 安装器」修补。
- **对 dsh-es**：**无破坏性影响，不需要改代码**。es.exe 本来就不随 Everything 打包，当前 ES（1.1.0.38／1.1.1.39）都 ≥ 1.1.0.37；dsh-es 依赖的 `-get-result-count`、`-viewport-offset`、`-viewport-count`、`-sort`、`/ad`、`/a-d`、`-json`、`-name`、`-path-column`、`-size-format`、`-date-format` 在两个 ES 版本与 1.5 文档里都原样存在，1.1.0.38 只多了两个 journal 开关。要留意的只是**语义与运维**层面：自然排序、IPC 同会话限制、1.5 搜索语义变化。

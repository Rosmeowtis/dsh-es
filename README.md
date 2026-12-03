# dsh-es

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 加一个全盘文件名搜索工具 `es_search`，底层用 [Everything](https://www.voidtools.com/) 的索引，通过它的命令行客户端 `es.exe` 查询。

## 为什么需要它

harness 自带的 `glob` / `grep` 被限制在工作区内，跨盘、跨目录找文件只能靠猜路径。Everything 已经在这些卷上建好了完整索引，`es_search` 只是把索引查询包装成一个模型工具：问「这台机器上哪里有 …」，一次调用就能拿到结果。

## 依赖

- Windows，且 **Everything 正在运行**（索引在它手里，`es.exe` 只是客户端）。
- `es.exe`（ES）：Everything 官方的**独立**命令行客户端，不在 Everything 安装包里，需要单独下载。默认按 `PATH` 上的 `es.exe` 查找，否则在设置页的「es.exe 路径」里指定绝对路径。
- ES 版本：1.1.0.31a 起支持 Everything 1.5；建议 ≥ 1.1.0.38（Everything 与 es.exe 不在同一会话时用 1.1.1.39，见 [版本差异](docs/everything-1.5-vs-1.4.md)）。插件用到的 `-json` / `-viewport-offset` / `-name` / `-path-column` 在 1.1.0.37 上可用，官方 Changes 未记录引入版本，把 1.1.0.37 当保守下界即可。

## 安装

```sh
dsh plugin --profile web add dsh-es
```

在本仓库里改代码时，改成装当前目录：

```sh
pnpm install
dsh plugin --profile web add .
```

然后重启该 profile（例如 `dsh web`）。重启是必须的：bundle 层在启动时组装。`dsh plugin add` 会自动记录依赖并把 `dsh-es` 加进 profile 的 `dsh.profile.bundles`，因为本包声明了 `dsh.bundle.patch`。

不启动也能验证组装结果：

```sh
dsh --profile web --dump-config
```

输出里应能看到 `es-search` 这一行，且其 `config` 有 `executable`、`windowSize` 与 `timeoutMs` 三项。

## 配置

默认值在 [`cordis.patch.yml`](cordis.patch.yml)。需要覆盖时，在 profile 自己的 `cordis.patch.yml` 里重写这一行（它最后生效）：

```yaml
- id: es-search
  config:
    executable: 'C:/Program Files/Everything/es.exe'
    windowSize: 50
    timeoutMs: 60000
```

| 键 | 默认值 | 含义 | 生效 |
|---|---|---|---|
| `executable` | `es.exe` | `es.exe` 的路径：只是 `PATH` 上的名字也可以。 | 下一次调用 |
| `windowSize` | `100` | 每次调用最多返回多少条（1–1000）。 | 下一次调用 |
| `timeoutMs` | `30000` | 单次调用的时间预算（1000–300000 毫秒）；属性或内容类全盘查询可以调大。 | 下一次调用 |

三项都是 **volatile** 字段（DSH 的 Host 只接受 volatile 路径的写入，也只服务含 volatile 字段的配置项），所以设置页能改、改完不需要重启。

### 设置页

侧边栏 **插件 → 已安装插件 → 查看 Everything 文件搜索**，三个输入框（es.exe 路径、每次返回条数、调用超时）加一个「保存配置」。保存只提交改动过的字段；每一项都会校验（路径非空、条数 1–1000、超时 1000–300000）。保存后写入该 profile 的 settings 文档，并对下一次 `es_search` 立即生效，**无需重启**。

## 参数

| 参数 | 类型 | 默认值 | 备注 |
|---|---|---|---|
| `query` | string，必填 | — | Everything 查询语法。 |
| `offset` | int | `0` | 0 基偏移量：从全部命中的第 `offset` 条开始返回该窗口；窗口大小由设置页的 `windowSize` 决定（默认 100），不再能用参数指定。 |
| `style` | `posix` \| `msys` \| `wsl` | `posix` | 返回路径的风格。 |
| `sort` | string | `null`（不传） | `es.exe -sort` 的字段名（`name`、`path`、`size`、`extension`、`date-modified`、`run-count` 等 12 个）；省略或传 `null` 就用索引默认顺序。 |
| `order` | `ascending` \| `descending` | 不传 | 排序方向，需配合 `sort`；省略则用该字段在 Everything 里的默认方向。 |
| `type` | `all` \| `folder` \| `file` | `all` | 搜索类型：无开关 / `/ad` / `/a-d`。 |
| `columns` | string[] | `["path"]` | 要返回的列：`path`（总是返回）、`dir`、`size`、`created`、`modified`、`accessed`。未请求的列不会出现在输出里。 |

调用示例：

```json
{ "query": "ext:md handbook", "offset": 100, "style": "msys", "sort": "date-modified", "order": "descending", "type": "file" }
{ "query": "ext:zip size:>1gb", "columns": ["path", "size", "modified", "dir"] }
```

## 输出

工具返回一个“总数 + 窗口”结构，窗口里是**行记录**（模型看到的是格式化后的 JSON）：

```json
{
  "total": 36984,
  "count": 2,
  "offset": 0,
  "rows": [
    { "path": "D:/ros/x/a.md" },
    { "path": "D:/ros/y/b.md" }
  ]
}
```

请求更多列时，同一形状里多出对应字段（未请求的列不会出现）：

```json
{
  "total": 2,
  "count": 1,
  "offset": 0,
  "rows": [
    { "path": "D:/ros/Downloads/风暴之城.zip", "dir": false, "size": 262617651, "modified": "2026-05-31T18:56:43" }
  ]
}
```

| 字段 | 类型 | 出现条件 | 含义 |
|---|---|---|---|
| `path` | string | 总是 | 完整路径，按 `style` 转换。 |
| `dir` | boolean | 请求 `dir` | 是否文件夹（文件夹的 `size` 通常是 0，用这个字段区分）。 |
| `size` | integer \| null | 请求 `size` | **字节数**；索引没有该值时为 null。 |
| `created` / `modified` / `accessed` | string \| null | 请求对应列 | 本机**本地时间**的 ISO-8601（`YYYY-MM-DDTHH:MM:SS`，不带时区偏移）；未知为 null。 |

- `total` 是查询命中总数。
- `count` 是本次返回的行数，最多为 `windowSize`。
- `offset` 是本次窗口的 0 基偏移量，即 `rows[0]` 在完整结果中的位置；下一页用 `offset + count` 继续。
- 没有命中时 `rows` 为空数组，`total` / `count` / `offset` 都是 `0`。
- `offset` 超出末尾时会被夹到 `total`（返回空窗口，`count` 为 `0`），不会重复上一窗口。
- 窗口：先从 `es.exe` 取总数（`-get-result-count`），再用 es.exe 自己的视口开关（`-viewport-offset` / `-viewport-count`）取这一页；`offset >= total` 时不再跑取结果那一次。
- 每次调用最多 spawn 两次 `es.exe`：一次取总数，一次取窗口。
- 输出格式固定为 `rows`：不会因为“只要 path”而切换成 `paths` 数组。实测（1000 条真实路径、DeepSeek tokenizer）`.rows[].path` 比 `.paths[]` 只多约 7%–8% token（每行 `{"path":…}` 的外壳约 3 token），换一个稳定、自描述的返回类型是划算的。
- 工具改写了查询或给出提醒时，同一个对象里会多出 `notes`（没有改写时不出现）：例如 `location:` 被换成 `path:`、含空格的 `path:"…"` 被换成 `-path` 开关、`attributes:` 被换成 `/a` 开关。这一条让“写法失效”变成可解释的结果，而不是静默的空列表。

### token 开销参考

| 窗口 | `.paths[]` | `.rows[].path` | 行内附加列（实测 100 行） |
|---|---|---|---|
| 10 行 | 356 | 388（+9.0%） | — |
| 100 行 | 3771 | 4074（+8.0%） | `+size` 798 · `+modified` 1701 · `+dir` 499 |
| 1000 行 | 41223 | 44235（+7.3%） | — |

窗口越大占用上下文越多；默认 `windowSize` 为 100，深翻或宽窗口请先用 `size:` / `dm:` / `path:` 收窄。

### 路径风格

| `style` | 示例 |
|---|---|
| `posix`（默认） | `D:/ros/x/a.md` |
| `msys` | `/d/ros/x/a.md` |
| `wsl` | `/mnt/d/ros/x/a.md` |

UNC 路径在任何风格下都是 `//server/share/x`。

## 查询语法

语法按三级披露：工具描述里是最容易写错的那几条，随包的短速查表 [`docs/quick-help.md`](docs/quick-help.md)（一屏、高频场景），全量函数与边界情况在 [`docs/full-search-syntax.md`](docs/full-search-syntax.md)（含「旧版会忽略的写法」表）。

工具描述里给出的是安装后这两个文件的**绝对路径**：插件运行时用 `import.meta.url` 解析出包内 `docs/quick-help.md` 与 `docs/full-search-syntax.md` 的真实位置，所以模型拿到的是可直接读取的路径，而不是相对路径。文件缺失时描述里会自动省略对应那一句，不会指向不存在的文件。

几条最常用的：

| 写法 | 含义 |
|---|---|
| `*.zip`、`report?.docx` | 通配符，只匹配文件名。 |
| `ext:md handbook` | 按扩展名 + 文件名过滤（空格 = AND）。 |
| `!draft` | 反选，排除带 `draft` 的项。 |
| `size:>1gb` | 体积大于 1 GB。 |
| `dm:today` / `dc:thisweek` | 修改时间 / 创建时间。 |
| `path:D:/ros/proj` | 路径包含该片段。 |
| `parent:D:/projects report` | 限定在该目录下。 |
| `case:READ ME.txt` | 区分大小写。 |
| `regex:^package\.json$` | 正则整名匹配（元字符要转义）：**精确文件名用它**。不加 `regex:` 的 `package.json` 是模糊匹配。 |
| `!path:node_modules` | 排除该目录及其子项；裸写 `!node_modules` 不会排除子项。 |
| `path:"C:/Program Files (x86)"` | 目录名含空格用双引号；工具会把它转成 es.exe 的 `-path` 开关（引号本身经 es.exe 传参不会保留）。 |

## 限制与坑

- **es.exe 是独立下载项，不随 Everything 附带**；插件依赖 `-json`、`-viewport-offset` / `-viewport-count`、`-name` / `-path-column`，1.1.0.37 起可用，建议 ≥ 1.1.0.38。老版本会以退出码 4 失败，插件会把错误换成“es.exe 可能过旧，请升级”的提示。
- **较新版本的语法在较旧的 Everything 上会静默失败**：`whole:`、`location:`、`ancestor:`、`empty:`、`child-count:` 等不报错，只会返回 0 或全量。工具会把能改写的改写掉（`whole:`→`wfn:`、`location:`→`path:`），改不动的在 `notes` 里说明；对照表见 [quick-help](docs/quick-help.md)。
- **引号与空格**：查询文本里的引号经 es.exe 传参会变成字面字符；含空格的目录写成 `path:"C:/Program Files (x86)"` 交给本工具（内部转 `-path` 开关）即可，单引号无效。同一查询只能用一次这样的写法。
- **超时**由设置页的 `timeoutMs` 控制（默认 30 秒，1000–300000）：属性过滤、`content:`、哈希类查询要读磁盘或内容，全盘执行会很慢，先用 `path:` 收窄。
- **连续超时会快速失败**：同一进程里连续两次超时后，工具在 60 秒内直接返回「Everything 的 IPC 队列可能卡住，请重启 Everything」，而不是让每次调用都等满预算。用 pwsh 直接跑 `es.exe`（尤其是 `-n` 很大的请求）很容易把队列堵住。
- **是索引事实，不是实时扫描。** 刚创建的文件可能还没进索引；Everything 会从 NTFS USN 日志很快补上。体积和时间也来自索引，可能比文件系统晚一拍。
- **Everything 必须运行。** 否则 `es.exe` 以退出码 8 退出（`Everything IPC window not found`），插件会把这句本地化后回给会话。`es.exe` 缺失、以及其他非 0 退出码同样会带原文回会话（按系统 locale 输出中文或英文）。
- **时间是本机本地时间，不带时区偏移。** 与资源管理器看到的一致；跨时区比对请自行换算。
- **不支持 `dupe:` 系列操作符**（`dupe:`、`dupe-from:`、`dupe-count:`、`dupe-min:`、`dupe-max:`）。全量尺寸/哈希比对太慢，`query` 里出现即被直接拒绝并报错；需要找重名文件时用 `sort=name` 翻页读出名称自行分组，或用 pwsh 的 `Group-Object`。
- **不传 `sort` 时，窗口顺序由索引决定。** 多次调用之间索引若发生变动，窗口与窗口之间可能出现轻微重排；需要稳定顺序就显式给 `sort`（可再加 `order`）。
- **工作区外的命中仍受后续工具沙箱限制。** 搜索能列出它们，不代表 `read` / `edit` 能打开。
- 只有 Everything 索引了的卷才有结果（NTFS 默认建索引，exFAT/网络共享需自行加入）。
- **跨大版本的行为差异**（Everything 1.5 的自然排序、IPC 只接受同会话客户端等）见 [docs/everything-1.5-vs-1.4.md](docs/everything-1.5-vs-1.4.md)；换大版本后分页游标要重新开始。

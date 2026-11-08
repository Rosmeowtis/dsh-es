## 结论与发现

以下结论均来自本次 60 次运行（20 用例 × 3 轮，每轮独立新会话）的原始日志。

### 1. syntax 文档触发率：41.7%，且呈「按需失败后补救」形态

- 全部 60 次运行中 25 次查阅了 `docs/search-syntax.md`（41.7%）；仅统计正常完成的 51 次为 35.3%。
- basic 37.9% / advanced 31.8%，两类之间没有明显差异 —— 触发的不是「难度」，而是「第一次查询没拿到想要的结果」。
- 查阅时机：先查后搜只有 3 次，搜完再查 15 次。文档实际承担的是**排障手册**，不是前置语法参考。
- 用例级差异极大：`b01-name`、`b08-wildcard`、`b10-case`、`a05-wholeword`、`a07-hidden`、`a09-combo` 三轮全触发；`b02-ext`、`b05-size`、`b06-path`、`b07-latest`、`a01-multiext`、`a04-empty-file`、`a08-depth` 一次都没触发。

### 2. 模型经常绕开文档，直接去翻 `es.exe -h`

- 60 次运行里 48 次调用了 `pwsh`，其中 9 次是直接执行 `es.exe -h` / `es.exe -help` 打印 Everything 自己的帮助（`b03-folder-r1` 连翻 4 次分页帮助）。
- `a07-hidden-r1` 还去读了 `cordis.patch.yml` 找 es.exe 的绝对路径。
- 说明「如以上语法无法满足需求，则参阅 <路径>」这条提示的优先级不够，模型更信任底层工具的 `-h`。

### 3. 调用次数普遍偏高，试错成本大

- 平均每次运行 7.4 次 `es_search`，最高 43 次（`b09-exclude-r2`）；单用例均值最高是 `a05-wholeword`（24.0）。
- 平均单次运行 74 秒，最长触到 180 秒上限。
- 典型试错链（`b01-name-r1`，10 次）：`package.json` → `regex:^package\.json$` → 排除 `$Recycle.Bin` 的 4 次不同写法 → `location:` / `ancestor:` → 放弃。

### 4. 精确文件名匹配是最大痛点

- `query: "README.md"` / `"package.json"` 走的是模糊匹配，`BATCH_SCRIPT_README.md`、`*-readme.md` 都会混进来；模型只能自己推出 `regex:^name$` 这个写法，而它并不在工具描述里。
- 另外 `$RECYCLE.BIN`、`node_modules` 的结果污染严重，模型要额外多花 2–5 次调用做排除，而且排除写法试了 `!$Recycle.Bin`、`!path:$Recycle.Bin`、`!location:node_modules`、`!path:"C:\Program Files"` 等 4 种才有一个生效。

### 5. `es_search` 有 30 秒超时，重查询会互相挤占

- 9/60 次运行整体超时（15%），直接原因是 `es_search` 工具本身报 `tool call timed out after 30000ms`，连锁同一会话里的后续查询也失败。
- 触发超时的查询类型：`attributes:h`、`path:len:>200`、`folder:`、`location:Windows ext:exe` —— 全盘扫描类。但一旦 Everything 的 IPC 队列被堵住，紧随其后的 `ext:mp4`、`size:>100mb` 这种轻查询也会超时。
- `a07-hidden` 三轮全部超时（14.7 次调用/轮）。

### 6. 工具不匹配时，模型会直接弃用工具

- `a06-dupes` 3 轮中有 2 轮完全没调用 `es_search`（`no-es-call`），改用 `pwsh` 自己遍历目录。
- `a03-empty-folder` 的后两轮同样零调用：`type:folder` 无法表达「空文件夹」，模型判断工具帮不上忙就走了。
- 这两类需求（重名统计、空目录）是当前参数面覆盖不到的。

### 7. 对 dsh-es 的改进建议（按性价比排序）

1. **把精确匹配做成一等参数**：加 `exact: true`（内部转 `regex:^<name>$`），或在描述里直接给出 `regex:^name$` 的写法 —— 这是 10 个用例反复踩的坑。
2. **在描述里补默认排除的写法**：明确 `!path:$Recycle.Bin`、`!path:node_modules` 的正确语法，减少 3–5 次无效尝试。
3. **超时与并发**：给 `es.exe` 调用加总量预算或并发闸门，避免一次全盘扫描拖垮后续轻查询；30 秒超时对 `attributes:`、`path:len:` 这类查询偏短。
4. **文档引用方式**：`参阅 <绝对路径>` 的命中率不如模型自己去翻 `-h`，可考虑在 description 里内联 2–3 条最易错的语法（精确匹配、排除、大小写），把长文档留给真正的疑难。
5. **补能力缺口**：重名统计、空目录检索，`es_search` 目前无对应参数（需要 `parent:`/`child:`/`empty:` 之类的语义）。

### 8. 评测期间仓库被改动过（重要口径说明）

- 14:34 有提交 `refactor: es_search 输出改为与 glob 同构的 {root, paths} 结构` 落到本仓库，而 estest 通过 `link:` 直接引用本目录，因此**前半程运行用的是旧版纯文本输出，后半程用的是新版 JSON 输出**。
- 按首次 `es_search` 结果的实际格式给每次运行打标：text（旧版）31 次，查阅率 32.3%；json（新版）29 次，查阅率 51.7%。
- 工具描述本身（包含 `docs/search-syntax.md` 的路径提示）两版一致，变化的只是结果渲染；但 JSON 输出更容易让模型发现字段名与实际不符，从而转向读文档。
- 因此本报告的 41.7% 是两版实现的混合口径，**结论应按上表分组阅读**，不应作为单一版本的绝对值。

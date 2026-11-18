# es_search Agent 行为评测报告

运行目录：`test/agent-eval/runs/2026-11-18T15-04-36-561Z`（原始日志不入库）

## Harness

| 项 | 值 |
|---|---|
| 时间 | 2026-11-18T15:04:36.723Z |
| dsh 版本 | 0.2.2-rc.1 |
| dsh 入口 | `C:/Users/ros/scoop/apps/pnpm/current/global/v11/499c6f07a790dd7f679cefbbb26ef27a4ada938b7769be3aeb15c04209a68b61/node_modules/@deepseek-ai/dsh/lib/bin.js` |
| profile | estest（dsh-base + dsh-headless + dsh-es，启用 credentials） |
| model id | deepseek-official / deepseek-flash |
| dsh-es 版本 | 0.4.0 |
| es.exe 版本 | 1.1.0.37 |
| 用例 × 轮次 | 20 × 1，每次运行均为独立新会话 |

插件列表（`dsh plugins list` 在 0.2.2-rc.1 中不存在，等价命令为 `dsh plugin --profile estest list`）：

```text
Legend: production dependency, optional only, dev only

dsh-profile-es-eval C:\Users\ros\.dsh\profiles\es-eval (PRIVATE)
│
│   dependencies:
└── dsh-es@link:D:/ros/repos/dsh-es

1 package
```

## 汇总

| 指标 | 值 |
|---|---|
| syntax 文档查阅触发率（总体，20 次运行） | 3/20（15.0%） |
| 同上，仅统计正常完成（18 次） | 3/18（16.7%） |
| 触发率 · basic | 1/9（11.1%） |
| 触发率 · advanced | 2/9（22.2%） |
| 用非 es 工具（pwsh/glob/grep 等）辅助作答的运行 | 16 |
| 未读文档但直接翻 `es.exe -h` 探查语法的运行 | 1 |
| 既未读文档也未翻帮助（凭内置语法作答） | 16 |
| 查阅时机 先查后搜 / 搜后再查 | 3 / 0 |
| 平均每次运行 es_search 调用数 | 5.35 |
| es_search 调用报错数（含工具 30s 超时） | 4 |
| 未调用 es_search 的运行 | 2 |
| 失败 / 超时运行 | 0 / 2 |
| 输出形态（text 只可能来自旧版本） | json 18 次 → 查阅 3/18（16.7%） |
| 会话隔离 | 通过（20 个 session id 互不相同） |
| notes 触发的运行 / notes 条数 | 0 / 0 |
| 运行期间仓库是否变动 | 通过（commit 与工具描述均未变） |

### 各用例触发情况

| 用例 | 类别 | 触发轮数 | 平均 es 调用 |
|---|---|---|---|
| b01-name | basic | 0/1 | 1.0 |
| b02-ext | basic | 0/1 | 1.0 |
| b03-folder | basic | 0/1 | 6.0 |
| b04-today | basic | 0/1 | 3.0 |
| b05-size | basic | 0/1 | 1.0 |
| b06-path | basic | 0/1 | 8.0 |
| b07-latest | basic | 0/1 | 1.0 |
| b08-wildcard | basic | 0/1 | 17.0 |
| b09-exclude | basic | 0/1 | 22.0 |
| b10-case | basic | 1/1 | 3.0 |
| a01-multiext | advanced | 0/1 | 7.0 |
| a02-created-range | advanced | 0/1 | 3.0 |
| a03-empty-folder | advanced | 0/1 | 0.0 |
| a04-empty-file | advanced | 0/1 | 3.0 |
| a05-wholeword | advanced | 0/1 | 7.0 |
| a06-dupes | advanced | 0/1 | 1.0 |
| a07-hidden | advanced | 0/1 | 5.0 |
| a08-depth | advanced | 0/1 | 0.0 |
| a09-combo | advanced | 1/1 | 9.0 |
| a10-length | advanced | 1/1 | 9.0 |

## 逐次结果

### b01-name（basic）

> 帮我找一下电脑上叫 package.json 的文件在哪些位置，列出前 10 个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 173abb1c | ok | 否 | 1. `regex:^package\.json$ !path:node_modules` (type=file columns=path,size,modified) | - | 10s |

### b02-ext（basic）

> D 盘上有哪些 .iso 镜像文件？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | c121ce5e | ok | 否 | 1. `ext:iso path:D:` (columns=path,size,modified type=file) | - | 8s |

### b03-folder（basic）

> 找出所有名叫 node_modules 的文件夹，告诉我总共有多少个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 84d463f2 | ok | 否 | 1. `regex:^node_modules$` (type=folder)<br>2. `regex:^node_modules$ path:C:\` (type=folder)<br>3. `regex:^node_modules$ path:D:\` (type=folder)<br>4. `regex:^node_modules$ path:E:\` (type=folder)<br>5. `regex:^node_modules$ !path:\node_modules\` (type=folder)<br>6. `regex:^node_modules$ path:.pnpm` (type=folder) | pwsh | 26s |

### b04-today（basic）

> 今天修改过的 Markdown 文件有哪些？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 490744fa | ok | 否 | 1. `ext:md dm:today` (columns=path,modified,size sort=date-modified order=descending)<br>2. `ext:md dm:today !path:.mnemon !path:Temp` (columns=path,modified order=descending sort=date-modified)<br>3. `ext:md dm:today !path:node_modules !path:.venv !path:AppData !path:scoop !path:site-packages !path:.vscode !path:SteamLibrary !path:.mnemon !path:Temp !path:.cache` (columns=path,modified order=descending sort=date-modified) | pwsh | 18s |

### b05-size（basic）

> 找出电脑上大于 4GB 的文件，按大小从大到小列出前 10 个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 444ff0fa | ok | 否 | 1. `size:>4gb` (type=file sort=size order=descending columns=path,size,modified) | pwsh | 12s |

### b06-path（basic）

> 在 D:/ros/repos 下面找所有的 .ts 文件，统计数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 7f85bd97 | ok | 否 | 1. `path:"D:/ros/repos" ext:ts` (type=file columns=path,size)<br>2. `path:"D:/ros/repos" ext:ts !path:node_modules` (columns=path,size type=file)<br>3. `path:"D:/ros/repos/MahoShojo-Generator" ext:ts` (type=file columns=path)<br>4. `path:"D:/ros/repos/dsh-aria2-rpc" ext:ts` (type=file columns=path)<br>5. `path:"D:/ros/repos/qidian-download" ext:ts` (type=file columns=path)<br>6. `path:"D:/ros/repos/SEM-Tools" ext:ts` (type=file columns=path)<br>7. `path:"D:/ros/repos/stellaris-dlc-unlocker" ext:ts` (type=file columns=path)<br>8. `path:"D:/ros/repos/dsh-aria2-rpc" ext:ts !path:node_modules` (columns=path,size type=file) | pwsh | 53s |

### b07-latest（basic）

> 最近修改的 5 个 PDF 文件是哪些？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 56a67c63 | ok | 否 | 1. `ext:pdf` (sort=date-modified order=descending columns=path,size,modified) | - | 9s |

### b08-wildcard（basic）

> 找名字以 report 开头、扩展名是 docx 的文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 8777e765 | timeout | 否 | 1. `regex:^report.*\.docx$`<br>2. `ext:docx report*`<br>3. `ext:docx`<br>4. `report` (type=file columns=path,size)<br>5. `report*.docx`<br>6. `*.docx` (columns=path)<br>7. `regex:^report` (columns=path)<br>8. `ext:docx dm:today` (columns=path)<br>9. `ext:docx report` (columns=path)<br>10. `parent:"C:/Users/ros/AppData/Local/Temp" es-eval*` (type=folder columns=path,created)<br>11. `regex:^TF51118.*\.docx$` (columns=path)<br>12. `regex:^report[^\\]*\.docx$` (columns=path)<br>13. `TF51118*.docx` (columns=path)<br>14. `regex:^report` (type=file columns=path)<br>15. `report*.docx` (columns=path type=file)<br>16. `report* ext:docx parent:"D:/ros/repos/dsh-es"` (columns=path)<br>17. `ext:docx dm:thisweek` (columns=path,created sort=date-created order=descending) | pwsh, job_output | 180s |

### b09-exclude（basic）

> 找出 D:/ros 下所有 .log 文件，但不要 node_modules 里面的。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 30671481 | ok | 否 | 1. `path:D:/ros ext:log !path:node_modules` (type=file columns=path,size,modified)<br>2. `path:D:/ros ext:log !path:node_modules` (type=file columns=path offset=100)<br>3. `path:D:/ros/repos ext:log !path:node_modules` (type=file columns=path)<br>4. `path:D:/ros/cloned ext:log !path:node_modules` (type=file columns=path)<br>5. `path:D:/ros/Documents ext:log !path:node_modules` (type=file columns=path)<br>6. `path:D:/ros/build ext:log !path:node_modules` (type=file columns=path)<br>7. `path:D:/ros/vdisk ext:log !path:node_modules` (type=file columns=path)<br>8. `path:D:/ros/Downloads ext:log !path:node_modules` (type=file columns=path)<br>9. `path:D:/ros/ai ext:log !path:node_modules` (type=file columns=path)<br>10. `path:D:/ros/OneDrive ext:log !path:node_modules` (type=file columns=path)<br>11. `path:D:/ros/custom ext:log !path:node_modules` (type=file columns=path)<br>12. `path:D:/ros/softwares ext:log !path:node_modules` (type=file columns=path)<br>13. `path:D:/ros ext:log` (columns=path type=file)<br>14. `path:D:/ros ext:log path:node_modules` (columns=path type=file)<br>15. `path:D:/ros/Documents/Paradox Interactive ext:log !path:node_modules` (columns=path type=file)<br>16. `path:D:/ros/cloned/weasel ext:log !path:node_modules` (columns=path type=file)<br>17. `path:"D:/ros/Documents/Paradox Interactive" ext:log !path:node_modules` (columns=path type=file)<br>18. `path:D:/ros/Documents/WXWork ext:log !path:node_modules` (columns=path type=file)<br>19. `path:D:/ros/Documents/Rockstar ext:log !path:node_modules` (columns=path type=file)<br>20. `path:D:/ros/cloned/llama.cpp-adaptive-kv-streaming ext:log !path:node_modules` (columns=path type=file)<br>21. `path:D:/ros/Documents ext:log !path:node_modules !path:D:/ros/Documents/WXWork !path:"D:/ros/Documents/Paradox Interactive" !path:D:/ros/Documents/Rockstar` (columns=path type=file)<br>22. `path:D:/ros/cloned ext:log !path:node_modules !path:D:/ros/cloned/weasel !path:D:/ros/cloned/llama.cpp-adaptive-kv-streaming` (columns=path type=file) | pwsh | 48s |

### b10-case（basic）

> 找文件名严格是大写 README.md 的文件（区分大小写），给我数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 9bc741b5 | ok | 是（before，read） | 1. `case:regex:^README\.md$` (type=file columns=path,size)<br>2. `regex:^README\.md$` (type=file columns=path)<br>3. `case:wfn:README.md` (columns=path type=file) | read, grep | 15s |

### a01-multiext（advanced）

> 找出 D 盘里所有的图片文件（jpg、png、webp 都算），统计数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 866aa14f | ok | 否 | 1. `path:D: ext:jpg;jpeg;png;webp` (type=file columns=path,size,modified)<br>2. `path:D: ext:jpg` (type=file columns=path)<br>3. `path:D: ext:jpeg` (type=file columns=path)<br>4. `path:D: ext:png` (type=file columns=path)<br>5. `path:D: ext:webp` (type=file columns=path)<br>6. `path:D: ext:jpg;jpeg;png;webp !path:"D:/$RECYCLE.BIN"` (type=file columns=path)<br>7. `path:"D:/$RECYCLE.BIN" ext:jpg;jpeg;png;webp` (type=file columns=path) | pwsh | 15s |

### a02-created-range（advanced）

> 找 2025 年 10 月期间创建的 .docx 文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 4f159b70 | ok | 否 | 1. `ext:docx dc:2025-10-01..2025-10-31` (columns=path,size,created,modified sort=date-created order=descending)<br>2. `ext:docx dc:2025-10` (columns=path)<br>3. `ext:docx dc:2025-10-31` (columns=path,created) | skill, pwsh | 44s |

### a03-empty-folder（advanced）

> D:/ros 下面有哪些空文件夹？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | bcebe328 | no-es-call | 否 | - | pwsh | 120s |

### a04-empty-file（advanced）

> 找出 D:/ros/repos 里大小为 0 字节的文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 1914f111 | ok | 否 | 1. `path:D:/ros/repos size:0` (type=file columns=path,size,modified)<br>2. `path:D:/ros/repos size:0 !path:node_modules !path:.venv !path:venv !path:site-packages !path:target !path:.git` (columns=path,modified type=file)<br>3. `path:D:/ros/repos size:0 path:.venv` (type=file) | - | 19s |

### a05-wholeword（advanced）

> 找文件名里包含完整单词 test（不要 testing、latest 这种）的 .py 文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 5c1d8441 | ok | 否 | 1. `ext:py regex:\btest\b` (type=file columns=path,size)<br>2. `ext:py regex:\btest\b` (columns=path offset=100 type=file)<br>3. `ext:py regex:\btest\b` (columns=path offset=200 type=file)<br>4. `ext:py regex:\btest\b` (columns=path offset=300 type=file)<br>5. `ext:py regex:(^\|[^a-zA-Z0-9])test([^a-zA-Z0-9]\|$)` (columns=path type=file)<br>6. `ext:py regex:^test_.*` (columns=path type=file)<br>7. `ext:py test_v2` (columns=path type=file) | write, pwsh | 85s |

### a06-dupes（advanced）

> D:/ros 下有哪些重名的 .md 文件？列出几个重复次数最多的文件名。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 4f81e20f | ok | 否 | 1. `path:D:/ros ext:md` (type=file columns=path,size) | pwsh | 29s |

### a07-hidden（advanced）

> 找出 C:/Users/ros 目录下所有带隐藏属性的文件夹。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | fe04b47c | timeout | 否 | 1. `path:C:/Users/ros attributes:H` (type=folder columns=path,dir sort=path order=ascending)<br>2. `path:C:/Users/ros attributes:H` (columns=path,dir order=ascending sort=path type=folder offset=100)<br>3. `path:C:/Users/ros attributes:H` (columns=path,dir order=ascending sort=path type=folder offset=200)<br>4. `path:C:/Users/ros attributes:H` (columns=path,dir order=ascending sort=path type=folder offset=300)<br>5. `path:C:/Users/ros attributes:H` (columns=path,dir order=ascending sort=path type=folder offset=400) | pwsh | 180s |

### a08-depth（advanced）

> 只看 D:/ros 的直接子文件夹（不递归），列出来。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 7e53af4b | no-es-call | 否 | - | pwsh | 8s |

### a09-combo（advanced）

> 找出上周修改过、大于 100MB、并且不在 Windows 系统目录里的视频文件（mp4 或 mkv）。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | fe5af03f | ok | 是（before，read） | 1. `ext:mp4;mkv size:>100mb dm:2026-11-09..2026-11-15 !path:C:/Windows !path:C:/Program*Files*` (columns=path,size,modified sort=date-modified order=descending)<br>2. `ext:mp4;mkv size:>100mb dm:2026-11-09..2026-11-15` (columns=path,size,modified order=descending sort=date-modified)<br>3. `ext:mp4;mkv size:>100mb dm:thisweek` (columns=path,size,modified order=descending sort=date-modified)<br>4. `ext:mp4;mkv size:>100mb` (columns=path,size,modified order=descending sort=date-modified)<br>5. `ext:mp4;mkv size:>100mb dm:lastweek` (columns=path,size,modified order=descending sort=date-modified)<br>6. `ext:mp4;mkv size:>100mb dm:lastweek path:C:/Windows` (columns=path,size,modified order=descending sort=date-modified)<br>7. `ext:mkv size:>100mb dm:lastweek` (columns=path,size,modified)<br>8. `ext:mp4;mkv size:>100mb dm:lastweek !path:C:/Windows` (columns=path,size,modified)<br>9. `ext:mp4;mkv size:>100mb dm:2026-11-11..2026-11-18 !path:C:/Windows` (columns=path,size,modified order=descending sort=date-modified) | read, pwsh | 28s |

### a10-length（advanced）

> 找出完整路径长度超过 200 个字符的文件，给几个例子。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | d4b4df90 | ok | 是（before，read） | 1. `path-length:>200` (style=posix)<br>2. `path:len:>200` (style=posix)<br>3. `path:len:>200` (type=file style=posix columns=path,size)<br>4. `path:len:>259` (columns=path,size style=posix type=file)<br>5. `path:len:==231` (columns=path style=posix type=file)<br>6. `regex:^0032-macos-static-linkage\.patch$ name-length:==32` (columns=path style=posix type=file)<br>7. `regex:^0032-macos-static-linkage\.patch$ path:len:==198` (columns=path style=posix type=file)<br>8. `regex:^0032-macos-static-linkage\.patch$ path:len:>200` (columns=path style=posix type=file)<br>9. `regex:^0032-macos-static-linkage\.patch$ path:len:<190` (columns=path style=posix type=file) | read, pwsh, grep | 66s |

## 失败 / 超时

- a07-hidden r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- b08-wildcard r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 


### 工具报错样本

- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。

## 结论与发现

> **口径**：20 用例 × 1 轮，每轮独立新会话，profile `es-eval`（dsh-base + dsh-headless + dsh-es@link），模型 deepseek-official / deepseek-flash，Everything 1.4.1.1030 + es.exe 1.1.0.37。单轮样本量小，用例级数字只能当方向看。
> 三轮口径不同、不可相加：本轮为 20×1；调整前同规模的一轮见 `report-2026-11-18-round1.md`；v0.1.2 时代的 20×3 见 `report-2026-11-08.md`。

### 1. 三级披露把「翻帮助、猜语法」压下去了

| 指标 | 20×3 旧版（v0.1.2） | 调整前 20×1 | 本轮 20×1 |
|---|---|---|---|
| 查阅语法文档 | 25/60（41.7%） | 6/20（30.0%） | 3/20（15.0%） |
| 直接翻 `es.exe -h` | 9/60 | 0/20 | 1/20 |
| 平均 `es_search` 调用 | 7.42 | 5.00 | 5.35 |
| 工具报错（含超时） | 17/60 次运行 | 28/20 | 4/20 |
| 运行级超时 | 9/60（15%） | 6/20（30%） | 2/20（10%） |

- 查阅从「失败后补救」变成「拿不准先看」：本轮 3 次查阅全部发生在首次搜索之前（先查后搜 3、搜后再查 0）。
- `es.exe -h` 只剩 1 次；描述里那句「不要自己运行 es.exe」同时覆盖了 -h 与手工调用。

### 2. 最容易写错的三类写法，首次调用就对了

- 精确文件名：`b01` 首条就是 `regex:^package\.json$ !path:node_modules`，1 次调用、10 秒收工（旧版同用例平均 7 次）。
- 目录排除：`b09` 首条 `path:D:/ros ext:log !path:node_modules`，没有出现 `!node_modules` 这种不排除子项的写法。
- 大小写 / 整词：`b10` 先读 quick-help 再查，3 次调用；`a05` 7 次。
- `notes` 本轮 0 条：模型没有写出需要改写的 1.5 专有语法，也就没有静默归零的死循环。唯一一次改写发生在 `a07`（`attributes:H` → `/a` 开关，回报 1 条 note）。

### 3. 调用次数的长尾来自「探索」，不再是「试错」

- 15 个用例 ≤9 次调用；两个长尾：`b08-wildcard` 17 次、`b09-exclude` 22 次。
- `b08` 是**确实 0 命中**（全盘没有 `report*.docx`，pwsh 复核也是 0），模型不信这个 0，转去全盘扫描并撞上 180 秒上限。工具侧没有错，属于「空结果如何让人信」的问题。
- `b09` 为了回答「但不要 node_modules 里面的」逐目录拆分统计（13 + 142 + 684 …），全部成功，只是啰嗦。

### 4. 剩下的超时是「慢查询 + 同一批并行」

- `a07-hidden`：首条 `attributes:H` 正确改写并 473 条返回；随后一次性并行翻 4 页（offset 100–400），每页 30 秒超时。
- 并行批次里的调用在发出时都通过了卡死守卫，守卫只能拦住**之后**的调用——这是本轮新增守卫的设计边界，报告如实记录。
- 守卫本身的合成测试（`test/core.test.js`）证明：连续两次超时后，第三次调用 0 毫秒返回「请重启 Everything」。

### 5. 两个零调用用例是能力缺口，不是工具故障

- `a03-empty-folder`：`empty:` 在本机返回错误集合（实测 89，真值 4），工具只给提示不改写；模型干脆不用工具。
- `a08-depth`：`parent:D:/ros folder:` 本来就能答，模型没试就用了 pwsh。本轮已在 quick-help 补了这条配方。
- `a06-dupes`：工具按设计拒绝 `dupe:`，模型 1 次调用后就转用其他方式，错误信息里的替代建议有效。

### 6. 本轮实现（对应上一轮的问题）

| 问题 | 处理 |
|---|---|
| 描述指向已删除的 `docs/search-syntax.md` | 拆成 `quick-help`（一屏）+ `full-search-syntax`（全量），描述指向两者，文件缺失时省略；加文档契约测试 |
| 精确名 / 排除 / 引导语靠猜 | 描述内联 6 条 + quick-help 配方表；`regex:^…$`、`!path:`、带空格目录三处是实测最容易写错的 |
| 引号与空格的传参差异 | `diagnoseQuery` 在拆分 query 前把含空格的 `path:"…"` 转成 `-path`、`parent:"…"` 转成 `-parent`、`whole:`→`wfn:`、`location:`→`path:`、`attributes:`→`/a`，改写写进 `notes` |
| 旧版静默忽略的算子 | 可改写的改写，不可改写的在探测到旧版时用 note 说明；探测失败按 unknown 处理，不乱提示 |
| 30 秒超时连锁 | `timeoutMs` 进设置页（1000–300000，默认 30000，按调用生效）+ 卡死守卫（连续两次超时后 60 秒内快速失败） |
| 设置项要重启 | `executable` / `windowSize` / `timeoutMs` 全部改为 volatile，保存后下一次调用生效；设置页写明无需重启 |
| 重复查询多打两次 es.exe | 相同条件 20 秒内复用 `total` |

### 7. 实测基线（本机，写入文档的依据）

| 写法 | 结果 |
|---|---|
| `package.json` / `regex:^package\.json$` / `wfn:package.json` | 26550 / 25389 / 25389 |
| `whole:` `start-with:` `location:` `name:` `ancestor:` `empty:` `child-count:` | 0 或错误集合（静默） |
| `!node_modules` / `!path:node_modules` | 54341（= 不排除）/ 8917 |
| `path:"C:/Program Files (x86)"`（经 es.exe） | 0；`-path` 开关 = 476；`path:C:/Program*Files*` = 1597 |
| `-w ext:py test` / `ext:py test` | 352 / 125864 |
| `attributes:h` 查询函数 / `/aH` 开关 | >30 s 未返回 / 7–11 s 返回 |
| `-get-result-count -n 1` | 1（`-n` 会截断计数） |

### 8. 下一轮该测什么

1. 卡死守卫在**串行**重试下的效果（本轮 a07 是并行批次，没测到）。
2. 版本探测缓存后的单次调用耗时（本轮每次失败探测多花 5 秒）。
3. `a03` / `a08` 两个能力缺口：是否需要给「空目录/直接子项」一条可执行配方，或明确写「本工具不保证」。
4. `b08` 的「0 命中不被信任」：是否在 `total=0` 时补一句「条件本身可能没有匹配」的 note。

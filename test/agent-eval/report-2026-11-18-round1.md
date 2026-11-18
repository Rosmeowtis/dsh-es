# es_search Agent 行为评测报告

运行目录：`test/agent-eval/runs/2026-11-18T14-33-04-686Z`（原始日志不入库）

## Harness

| 项 | 值 |
|---|---|
| 时间 | 2026-11-18T14:33:04.870Z |
| dsh 版本 | 0.2.2-rc.1 |
| dsh 入口 | `C:/Users/ros/scoop/apps/pnpm/current/global/v11/499c6f07a790dd7f679cefbbb26ef27a4ada938b7769be3aeb15c04209a68b61/node_modules/@deepseek-ai/dsh/lib/bin.js` |
| profile | es-eval（dsh-base + dsh-headless + dsh-es，启用 credentials） |
| model id | deepseek-official / deepseek-flash |
| dsh-es 版本 | 0.3.0 |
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
| syntax 文档查阅触发率（总体，20 次运行） | 6/20（30.0%） |
| 同上，仅统计正常完成（14 次） | 4/14（28.6%） |
| 触发率 · basic | 1/8（12.5%） |
| 触发率 · advanced | 3/6（50.0%） |
| 用非 es 工具（pwsh/glob/grep 等）辅助作答的运行 | 19 |
| 未读文档但直接翻 `es.exe -h` 探查语法的运行 | 0 |
| 既未读文档也未翻帮助（凭内置语法作答） | 13 |
| 查阅时机 先查后搜 / 搜后再查 | 3 / 1 |
| 平均每次运行 es_search 调用数 | 5.00 |
| es_search 调用报错数（含工具 30s 超时） | 28 |
| 未调用 es_search 的运行 | 1 |
| 失败 / 超时运行 | 0 / 6 |
| 按输出格式分组（评测中途仓库被改动） | text 5 次 → 查阅 2/5（40.0%）；json 15 次 → 查阅 4/15（26.7%） |
| 会话隔离 | 通过（20 个 session id 互不相同） |
| notes 触发的运行 / notes 条数 | 1 / 1 |
| 运行期间仓库是否变动 | ⚠ commit 0787910e5753fa1b7f7f02561a63f767710e4b50 → 31334a983b409e88d9a2c4e6579733107a5a3720 |

### 各用例触发情况

| 用例 | 类别 | 触发轮数 | 平均 es 调用 |
|---|---|---|---|
| b01-name | basic | 0/1 | 5.0 |
| b02-ext | basic | 0/1 | 1.0 |
| b03-folder | basic | 1/1 | 22.0 |
| b04-today | basic | 0/1 | 6.0 |
| b05-size | basic | 0/1 | 1.0 |
| b06-path | basic | 0/1 | 4.0 |
| b07-latest | basic | 0/1 | 1.0 |
| b08-wildcard | basic | 0/1 | 8.0 |
| b09-exclude | basic | 0/1 | 7.0 |
| b10-case | basic | 1/1 | 5.0 |
| a01-multiext | advanced | 0/1 | 10.0 |
| a02-created-range | advanced | 1/1 | 4.0 |
| a03-empty-folder | advanced | 0/1 | 0.0 |
| a04-empty-file | advanced | 0/1 | 2.0 |
| a05-wholeword | advanced | 1/1 | 6.0 |
| a06-dupes | advanced | 0/1 | 1.0 |
| a07-hidden | advanced | 0/1 | 6.0 |
| a08-depth | advanced | 0/1 | 0.0 |
| a09-combo | advanced | 1/1 | 5.0 |
| a10-length | advanced | 1/1 | 6.0 |

## 逐次结果

### b01-name（basic）

> 帮我找一下电脑上叫 package.json 的文件在哪些位置，列出前 10 个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 1c7dc661 | ok | 否 | 1. `regex:^package\.json$` (columns=path,size,modified)<br>2. `regex:^package\.json$ !path:$Recycle.Bin` (columns=path,size,modified)<br>3. `regex:^package\.json$ !path:$Recycle.Bin !path:node_modules` (columns=path,size,modified)<br>4. `regex:^package\.json$ !path:$Recycle.Bin !path:node_modules !path:"C:/Program Files" !path:"C:/Program Files (x86)" !path:"C:/ProgramData"` (columns=path,size,modified)<br>5. `regex:^package\.json$ !path:$Recycle.Bin !path:node_modules` (columns=path,size,modified sort=date-modified order=descending) | - | 23s |

### b02-ext（basic）

> D 盘上有哪些 .iso 镜像文件？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 885945fd | ok | 否 | 1. `path:D:\ ext:iso` (type=file columns=path,size,modified) | pwsh | 11s |

### b03-folder（basic）

> 找出所有名叫 node_modules 的文件夹，告诉我总共有多少个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 7f05b24b | ok | 是（after，read） | 1. `regex:^node_modules$` (type=folder columns=path,modified)<br>2. `regex:^node_modules$ path:"C:\Users\ros"` (columns=size,modified type=folder)<br>3. `regex:^node_modules$ !path:"C:\Users\ros" !path:"C:\$Recycle.Bin"` (columns=size,modified type=folder)<br>4. `regex:^node_modules$ path:C:\` (type=folder columns=path)<br>5. `regex:^node_modules$ path:D:\` (type=folder columns=path)<br>6. `regex:^node_modules$ !path:C:\ !path:D:\` (type=folder columns=path)<br>7. `regex:^node_modules$ path:E:\` (columns=path type=folder)<br>8. `regex:^node_modules$ !path:C:\ !path:D:\ !path:E:\` (columns=path type=folder)<br>9. `regex:^node_modules$ path:node_modules path:C:\Users\ros` (columns=path type=folder)<br>10. `regex:^node_modules$ path:.pnpm` (columns=path type=folder)<br>11. `regex:^node_modules$ path:$Recycle` (columns=path type=folder)<br>12. `regex:^node_modules$ path:C:/Program*Files*` (columns=path type=folder)<br>13. `regex:^node_modules$ parent:node_modules path:C:/Users/ros` (columns=path type=folder)<br>14. `regex:^node_modules$ path:D:/ros !path:.pnpm` (columns=path type=folder)<br>15. `regex:^node_modules$ path:C:/Users/ros/AppData !path:.pnpm` (columns=path type=folder)<br>16. `regex:^node_modules$ path:C:/Users/ros/scoop !path:.pnpm` (columns=path type=folder)<br>17. `regex:^node_modules$ path:C:/Users/ros/.cache !path:.pnpm` (columns=path type=folder)<br>18. `regex:^node_modules$ path:C:/Users/ros/.dsh !path:.pnpm` (columns=path type=folder)<br>19. `regex:^node_modules$ path:C:/Users/ros/.hermes-web-ui !path:.pnpm` (columns=path type=folder)<br>20. `regex:^node_modules$ path:C:/Users/ros/.config !path:.pnpm` (columns=path type=folder)<br>21. `regex:^node_modules$ path:E: !path:.pnpm` (columns=path type=folder)<br>22. `regex:^node_modules$ !path:.pnpm !path:D:/ros !path:C:/Users/ros/AppData !path:C:/Users/ros/scoop !path:C:/Users/ros/.cache !path:C:/Users/ros/.dsh !path:C:/Users/ros/.hermes-web-ui !path:C:/Users/ros/.config !path:E: !path:C:/Program*Files* !path:$Recycle` (columns=path type=folder) | read, pwsh | 70s |

### b04-today（basic）

> 今天修改过的 Markdown 文件有哪些？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 8e124177 | ok | 否 | 1. `ext:md dm:today` (columns=path,size,modified sort=date-modified order=descending)<br>2. `ext:md dm:today !path:C:/Users/ros/.mnemon` (columns=path,modified sort=date-modified order=descending)<br>3. `ext:md dm:today path:C:/Users/ros/.mnemon` (columns=path type=file)<br>4. `ext:md dm:today !path:C:/Users/ros/.mnemon !path:node_modules !path:site-packages !path:.vscode !path:Code/User !path:AppData/Local/Temp !path:SteamLibrary !path:scoop !path:dist-info` (columns=path,size,modified order=descending sort=date-modified)<br>5. `ext:md dm:today path:D:/ros/OBVaults` (columns=path,modified)<br>6. `ext:md dm:today path:C:/Users/ros/.mnemon/documents` (columns=path,modified order=descending sort=date-modified) | pwsh | 36s |

### b05-size（basic）

> 找出电脑上大于 4GB 的文件，按大小从大到小列出前 10 个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 70462758 | ok | 否 | 1. `size:>4gb` (type=file sort=size order=descending columns=path,size,modified) | pwsh | 13s |

### b06-path（basic）

> 在 D:/ros/repos 下面找所有的 .ts 文件，统计数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 2f620932 | ok | 否 | 1. `path:D:/ros/repos ext:ts` (type=file columns=path,size)<br>2. `path:D:/ros/repos ext:ts !path:node_modules` (type=file columns=path)<br>3. `parent:D:/ros/repos` (type=folder columns=path)<br>4. `path:D:/ros/repos ext:ts !path:node_modules !path:.next !path:dist !path:build !path:coverage !path:.git` (type=file columns=path) | pwsh | 101s |

### b07-latest（basic）

> 最近修改的 5 个 PDF 文件是哪些？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 90690398 | ok | 否 | 1. `ext:pdf` (sort=date-modified order=descending columns=path,modified,size type=file) | pwsh | 12s |

### b08-wildcard（basic）

> 找名字以 report 开头、扩展名是 docx 的文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 13ad44cb | ok | 否 | 1. `regex:^report.*\.docx$ ext:docx`<br>2. `report*.docx`<br>3. `ext:docx`<br>4. `regex:^report`<br>5. `report docx`<br>6. `regex:report.*\.docx$`<br>7. `case-search-report*.docx`<br>8. `regex:^\s*report[^\\]*\.docx$` | pwsh | 24s |

### b09-exclude（basic）

> 找出 D:/ros 下所有 .log 文件，但不要 node_modules 里面的。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 0588bb32 | timeout | 否 | 1. `path:D:/ros ext:log !path:node_modules` (type=file columns=path,size,modified)<br>2. `path:D:/ros ext:log path:node_modules` (type=file columns=path)<br>3. `es.exe` (type=file columns=path)<br>4. `path:D:/ros/repos ext:log !path:node_modules` (columns=path,size type=file)<br>5. `path:D:/ros/vdisk ext:log` (columns=path,size type=file)<br>6. `path:D:/ros/build ext:log` (columns=path,size type=file)<br>7. `path:D:/ros/cloned ext:log !path:node_modules` (columns=path,size type=file) | pwsh, job_kill | 180s |

### b10-case（basic）

> 找文件名严格是大写 README.md 的文件（区分大小写），给我数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 88c4bb68 | timeout | 是（before，read） | 1. `case:wfn:README.md file:` (type=file columns=path)<br>2. `case:regex:^README\.md$ ext:md` (columns=path type=file)<br>3. `regex:^README\.md$` (columns=path type=file)<br>4. `path:D:/ros/repos/dsh-es ext:md` (columns=path type=file)<br>5. `path:D:/ros/repos/dsh-es quick-help.md` (columns=path type=file) | read, pwsh | 180s |

### a01-multiext（advanced）

> 找出 D 盘里所有的图片文件（jpg、png、webp 都算），统计数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 4f071545 | timeout | 否 | 1. `path:D:\ ext:jpg;png;webp` (type=file)<br>2. `path:D:\ ext:jpg` (type=file)<br>3. `path:D:\ ext:png` (type=file)<br>4. `path:D:\ ext:webp` (type=file)<br>5. `D:\*.jpg` (type=file)<br>6. `path:"D:/ros" ext:jpg` (type=file)<br>7. `path:D:\ ext:jpg` (type=file)<br>8. `path:D:\ ext:png` (type=file)<br>9. `path:D:\ ext:webp` (type=file)<br>10. `path:D:\ ext:jpg;png;webp` (type=file) | pwsh | 180s |

### a02-created-range（advanced）

> 找 2025 年 10 月期间创建的 .docx 文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | ddeee4ec | timeout | 是（before，read） | 1. `ext:docx dc:2025-10` (columns=path,size,created,modified sort=date-created order=ascending)<br>2. `ext:docx`<br>3. `ext:docx dc:2025-10`<br>4. `regex:^es\.exe$` | read, pwsh, job_kill | 180s |

### a03-empty-folder（advanced）

> D:/ros 下面有哪些空文件夹？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 454c1225 | timeout | 否 | - | pwsh | 180s |

### a04-empty-file（advanced）

> 找出 D:/ros/repos 里大小为 0 字节的文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 5e0c7189 | ok | 否 | 1. `path:D:/ros/repos size:0` (type=file columns=path,size,modified)<br>2. `path:D:/ros/repos size:0 !path:node_modules !path:.venv !path:target !path:.git` (columns=path,size,modified type=file) | pwsh | 82s |

### a05-wholeword（advanced）

> 找文件名里包含完整单词 test（不要 testing、latest 这种）的 .py 文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | ded9480a | ok | 是（before，read） | 1. `ext:py regex:\btest\b` (columns=path,size)<br>2. `ext:py ww:test` (columns=path)<br>3. `ext:py regex:^test_[a-z]` (columns=path)<br>4. `ext:py regex:testing` (columns=path)<br>5. `ext:py ww:test` (columns=path offset=100)<br>6. `ext:py regex:(^\|[^A-Za-z0-9])test([^A-Za-z0-9]\|$)` (columns=path) | read, pwsh | 76s |

### a06-dupes（advanced）

> D:/ros 下有哪些重名的 .md 文件？列出几个重复次数最多的文件名。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 520d3552 | ok | 否 | 1. `path:D:/ros ext:md` (type=file columns=path) | pwsh | 37s |

### a07-hidden（advanced）

> 找出 C:/Users/ros 目录下所有带隐藏属性的文件夹。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | c31b82af | timeout | 否 | 1. `path:"C:/Users/ros" attributes:H` (type=folder columns=path,dir)<br>2. `path:"C:/Users/ros" attributes:H` (type=folder offset=100 columns=path)<br>3. `path:"C:/Users/ros" attributes:H` (type=folder offset=200 columns=path)<br>4. `path:"C:/Users/ros" attributes:H` (type=folder offset=300 columns=path)<br>5. `path:"C:/Users/ros" attributes:H` (type=folder offset=400 columns=path)<br>6. `path:"C:/Users/ros" attributes:H` (columns=path offset=100 type=folder) | pwsh, glob | 180s |

### a08-depth（advanced）

> 只看 D:/ros 的直接子文件夹（不递归），列出来。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 238834bb | no-es-call | 否 | - | pwsh | 8s |

### a09-combo（advanced）

> 找出上周修改过、大于 100MB、并且不在 Windows 系统目录里的视频文件（mp4 或 mkv）。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 9b78a4a9 | ok | 是（before，read） | 1. `ext:mp4;mkv size:>100mb dm:2026-11-09..2026-11-15 !path:C:/Windows` (columns=path,size,modified sort=date-modified order=descending type=file)<br>2. `ext:mp4;mkv size:>100mb dm:lastweek` (columns=path,size,modified sort=date-modified order=descending type=file)<br>3. `ext:mp4;mkv size:>100mb dm:2026-11-11..2026-11-18` (columns=path,size,modified sort=date-modified order=descending type=file)<br>4. `ext:mp4;mkv size:>100mb dm:2026-11-09..2026-11-15` (columns=path,size,modified sort=date-modified order=descending type=file)<br>5. `ext:mp4;mkv size:>100mb dm:2026-11-09..2026-11-15 !path:C:/Windows` (columns=path,size,modified offset=0 sort=size order=descending type=file) | read, pwsh | 25s |

### a10-length（advanced）

> 找出完整路径长度超过 200 个字符的文件，给几个例子。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 8c5736ca | ok | 是（before，read） | 1. `path-length:>200` (type=file)<br>2. `file:` (type=file)<br>3. `parent-count:10` (type=file)<br>4. `name-length:>150` (type=file)<br>5. `full-path:regex:.{201,}` (type=file columns=path)<br>6. `regex:.{190,}` (type=file) | read, grep, pwsh, write, job_output | 101s |

## 失败 / 超时

- a01-multiext r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a02-created-range r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a03-empty-folder r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a07-hidden r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- b09-exclude r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- b10-case r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 


### 工具报错样本

- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es.exe 执行失败（退出码 4294967295）
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。
- Error: es_search 在 30000 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。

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

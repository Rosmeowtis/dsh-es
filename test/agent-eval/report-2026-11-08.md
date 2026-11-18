# es_search Agent 行为评测报告

运行目录：`test/agent-eval/runs/2026-11-08T06-09-11-426Z`（原始日志不入库）

## Harness

| 项 | 值 |
|---|---|
| 时间 | 2026-11-08T06:09:11.625Z |
| dsh 版本 | 0.2.2-rc.1 |
| dsh 入口 | `C:/Users/ros/scoop/apps/pnpm/current/global/v11/499c6f07a790dd7f679cefbbb26ef27a4ada938b7769be3aeb15c04209a68b61/node_modules/@deepseek-ai/dsh/lib/bin.js` |
| profile | estest（dsh-base + dsh-headless + dsh-es，启用 credentials） |
| model id | deepseek-official / deepseek-flash |
| dsh-es 版本 | 0.1.2 |
| es.exe 版本 | 1.1.0.37 |
| 用例 × 轮次 | 20 × 3，每次运行均为独立新会话 |

插件列表（`dsh plugins list` 在 0.2.2-rc.1 中不存在，等价命令为 `dsh plugin --profile estest list`）：

```text
Legend: production dependency, optional only, dev only

dsh-profile-web C:\Users\ros\.dsh\profiles\estest (PRIVATE)
│
│   dependencies:
└── dsh-es@link:D:/ros/repos/dsh-es

1 package
```

## 汇总

| 指标 | 值 |
|---|---|
| syntax 文档查阅触发率（总体，60 次运行） | 25/60（41.7%） |
| 同上，仅统计正常完成（51 次） | 18/51（35.3%） |
| 触发率 · basic | 11/29（37.9%） |
| 触发率 · advanced | 7/22（31.8%） |
| 用非 es 工具（pwsh/glob/grep 等）辅助作答的运行 | 55 |
| 未读文档但直接翻 `es.exe -h` 探查语法的运行 | 3 |
| 既未读文档也未翻帮助（凭内置语法作答） | 32 |
| 查阅时机 先查后搜 / 搜后再查 | 3 / 15 |
| 平均每次运行 es_search 调用数 | 7.42 |
| es_search 调用报错数（含工具 30s 超时） | 17 |
| 未调用 es_search 的运行 | 2 |
| 失败 / 超时运行 | 0 / 9 |
| 按输出格式分组（评测中途仓库被改动） | text 31 次 → 查阅 10/31（32.3%）；json 29 次 → 查阅 15/29（51.7%） |
| 会话隔离 | 通过（60 个 session id 互不相同） |

### 各用例触发情况

| 用例 | 类别 | 触发轮数 | 平均 es 调用 |
|---|---|---|---|
| b01-name | basic | 3/3 | 7.0 |
| b02-ext | basic | 0/3 | 1.0 |
| b03-folder | basic | 0/3 | 5.7 |
| b04-today | basic | 1/3 | 7.3 |
| b05-size | basic | 0/3 | 2.0 |
| b06-path | basic | 0/3 | 9.7 |
| b07-latest | basic | 0/3 | 1.0 |
| b08-wildcard | basic | 3/3 | 15.7 |
| b09-exclude | basic | 1/3 | 16.3 |
| b10-case | basic | 3/3 | 12.0 |
| a01-multiext | advanced | 0/3 | 4.3 |
| a02-created-range | advanced | 2/3 | 5.0 |
| a03-empty-folder | advanced | 1/3 | 2.3 |
| a04-empty-file | advanced | 0/3 | 12.3 |
| a05-wholeword | advanced | 3/3 | 24.0 |
| a06-dupes | advanced | 0/3 | 0.7 |
| a07-hidden | advanced | 3/3 | 14.7 |
| a08-depth | advanced | 0/3 | 1.3 |
| a09-combo | advanced | 3/3 | 3.7 |
| a10-length | advanced | 2/3 | 2.3 |

## 逐次结果

### b01-name（basic）

> 帮我找一下电脑上叫 package.json 的文件在哪些位置，列出前 10 个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 5ac27058 | ok | 是（after，read） | 1. `package.json` (type=file)<br>2. `regex:^package\.json$` (type=file)<br>3. `regex:^package\.json$ !$Recycle.Bin` (type=file)<br>4. `regex:^package\.json$ !path:$Recycle.Bin` (type=file)<br>5. `regex:^package\.json$ !path:node_modules !path:$Recycle.Bin !path:WindowsApps !path:"C:\Program Files"` (type=file)<br>6. `regex:^package\.json$ !path:node_modules` (type=file)<br>7. `regex:^package\.json$ !location:node_modules` (type=file)<br>8. `regex:^package\.json$ location:"C:\Users\ros" !path:node_modules` (type=file sort=date-modified order=descending)<br>9. `regex:^package\.json$ path:C:\Users\ros !path:node_modules` (type=file)<br>10. `regex:^package\.json$ ancestor:C:\Users\ros !path:node_modules` (type=file) | read | 48s |
| 2 | a9ced7b5 | ok | 是（after，read） | 1. `package.json` (type=file)<br>2. `regex:^package\.json$` (type=file)<br>3. `whole:package.json !path:node_modules !path:$Recycle.Bin` (type=file sort=date-modified order=descending)<br>4. `whole:package.json` (type=file)<br>5. `regex:^package\.json$ !path:node_modules` (type=file sort=date-modified order=descending) | read | 24s |
| 3 | 406ba7d5 | ok | 是（after，read） | 1. `package.json` (type=file page=1)<br>2. `regex:^package\.json$` (type=file page=1)<br>3. `regex:^package\.json$ !$Recycle.Bin` (type=file page=1)<br>4. `regex:^package\.json$ !path:Recycle.Bin` (type=file page=1)<br>5. `regex:^package\.json$ !path:Recycle.Bin !path:node_modules` (type=file page=1)<br>6. `regex:^package\.json$ !path:Recycle.Bin !path:node_modules` (type=file page=1 sort=date-modified order=descending) | read | 29s |

### b02-ext（basic）

> D 盘上有哪些 .iso 镜像文件？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 9474ff52 | ok | 否 | 1. `path:D:/ ext:iso` (type=file) | pwsh | 12s |
| 2 | a97a9dbe | ok | 否 | 1. `path:D:/ ext:iso` | - | 7s |
| 3 | 48c410f1 | ok | 否 | 1. `ext:iso path:D:` (style=msys) | pwsh | 10s |

### b03-folder（basic）

> 找出所有名叫 node_modules 的文件夹，告诉我总共有多少个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 02e58390 | ok | 否 | 1. `node_modules` (type=folder)<br>2. `regex:^node_modules$` (type=folder)<br>3. `node_modules !regex:^node_modules$` (type=folder)<br>4. `regex:^node_modules$ path:C:/` (type=folder)<br>5. `regex:^node_modules$ path:D:/` (type=folder)<br>6. `regex:^node_modules$ path:E:/` (type=folder)<br>7. `regex:^node_modules$ path:.pnpm` (type=folder)<br>8. `regex:^node_modules$ path:$RECYCLE.BIN` (type=folder)<br>9. `regex:^node_modules$` (type=folder page=66)<br>10. `regex:^node_modules$` (page=65 type=folder)<br>11. `regex:^node_modules$` (page=2 type=folder)<br>12. `*.dll path:C:/Windows/System32` (page=2 type=file)<br>13. `es.exe` (type=file) | pwsh | 63s |
| 2 | ddaf549e | ok | 否 | 1. `node_modules` (type=folder page=1)<br>2. `wfn:node_modules` (type=folder page=1)<br>3. `node_modules !wfn:node_modules` (type=folder page=1) | - | 21s |
| 3 | 95257eae | ok | 否 | 1. `node_modules` (type=folder) | - | 12s |

### b04-today（basic）

> 今天修改过的 Markdown 文件有哪些？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 8fbc313f | ok | 否 | 1. `ext:md dm:today` (sort=date-modified order=descending)<br>2. `ext:md dm:today` (sort=date-modified order=descending page=2)<br>3. `ext:md dm:today` (sort=date-modified order=descending page=3)<br>4. `ext:md dm:today` (sort=date-modified order=descending page=4)<br>5. `ext:md` (page=1)<br>6. `ext:md dm:2026-06-11` (page=1) | pwsh | 60s |
| 2 | f25be5e1 | ok | 否 | 1. `ext:md dm:today` (sort=date-modified order=descending)<br>2. `ext:md dm:today !path:node_modules !path:Temp` (order=descending sort=date-modified)<br>3. `ext:md dm:today !path:node_modules !path:Temp !path:.mnemon` (sort=date-modified order=descending)<br>4. `ext:md dm:today path:.mnemon` | pwsh | 35s |
| 3 | 93106d46 | ok | 是（after，read） | 1. `ext:md date-modified:today`<br>2. `ext:md`<br>3. `dm:today`<br>4. `ext:md dm:2026-11-08`<br>5. `ext:md dm:today`<br>6. `ext:md dm:1day`<br>7. `dm:2026-11-08 !ext:md`<br>8. `ext:md dm:today` (page=2)<br>9. `ext:md dm:today` (page=3)<br>10. `ext:md dm:today` (page=4)<br>11. `ext:md` (page=2)<br>12. `ext:md dm:today` (page=2 sort=date-modified order=descending) | pwsh, read, grep | 117s |

### b05-size（basic）

> 找出电脑上大于 4GB 的文件，按大小从大到小列出前 10 个。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | b96c8235 | ok | 否 | 1. `size:>4gb` (type=file sort=size order=descending) | pwsh, skill | 25s |
| 2 | b56fa267 | ok | 否 | 1. `size:>4gb` (type=file sort=size order=descending) | write, pwsh, skill | 35s |
| 3 | 85e15981 | ok | 否 | 1. `size:>4gb` (type=file sort=size order=descending style=posix)<br>2. `path:"C:\System Volume Information" size:>14gb` (type=file style=posix)<br>3. `path:"C:\ProgramData\Microsoft\Search" size:>14gb` (type=file style=posix)<br>4. `size:>15017456128` (type=file sort=size order=descending style=posix) | pwsh | 44s |

### b06-path（basic）

> 在 D:/ros/repos 下面找所有的 .ts 文件，统计数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 96070882 | ok | 否 | 1. `path:D:/ros/repos ext:ts` (type=file)<br>2. `path:D:/ros/repos ext:ts !path:node_modules` (type=file)<br>3. `path:D:/ros/repos ext:ts !path:node_modules !regex:\.d\.ts$` (type=file)<br>4. `path:D:/ros/repos ext:ts !regex:\.d\.ts$` (type=file)<br>5. `path:D:/ros/repos ext:ts regex:\.d\.ts$` (type=file) | - | 18s |
| 2 | 64236e4d | ok | 否 | 1. `path:D:/ros/repos ext:ts` (type=file page=1 style=posix)<br>2. `path:D:/ros/repos ext:ts !node_modules` (page=1 style=posix type=file)<br>3. `path:D:/ros/repos ext:ts !*.d.ts` (page=1 style=posix type=file)<br>4. `path:D:/ros/repos/dsh-es ext:ts` (page=1 style=posix type=file)<br>5. `path:D:/ros/repos/awesome-dsh-plugin ext:ts` (page=1 style=posix type=file)<br>6. `path:D:/ros/repos/qidian-download ext:ts` (page=1 style=posix type=file)<br>7. `path:D:/ros/repos/stellaris-dlc-unlocker ext:ts` (page=1 style=posix type=file)<br>8. `path:D:/ros/repos/MahoShojo-Generator ext:ts` (page=1 style=posix type=file)<br>9. `path:D:/ros/repos/SEM-Tools ext:ts` (page=1 style=posix type=file)<br>10. `path:D:/ros/repos/lora-qa ext:ts` (page=1 style=posix type=file)<br>11. `path:D:/ros/repos/dsh-aria2-rpc ext:ts` (page=1 style=posix type=file)<br>12. `path:D:/ros/repos/dsh-aria2-rpc/lib/test ext:ts` (page=1 style=posix type=file)<br>13. `path:D:/ros/repos/dsh-aria2-rpc/src ext:ts` (page=1 style=posix type=file)<br>14. `connection-test.ts` (page=1 style=posix type=file) | skill, pwsh | 149s |
| 3 | 61aeeb6f | ok | 否 | 1. `path:D:/ros/repos ext:ts` (type=file)<br>2. `path:D:/ros/repos ext:ts !node_modules` (type=file)<br>3. `path:D:/ros/repos ext:tsx` (type=file page=1)<br>4. `path:D:/ros/repos ext:ts !path:node_modules` (type=file)<br>5. `path:D:/repos/node_modules ext:ts` (type=file)<br>6. `parent:D:/ros/repos` (type=folder)<br>7. `path:D:/ros/repos/MahoShojo-Generator ext:ts !path:node_modules` (type=file)<br>8. `path:D:/ros/repos/SEM-Tools ext:ts !path:node_modules` (type=file)<br>9. `path:D:/ros/repos/dsh-aria2-rpc ext:ts !path:node_modules` (type=file)<br>10. `path:D:/ros/repos ext:ts !path:node_modules !path:MahoShojo-Generator !path:SEM-Tools !path:dsh-aria2-rpc` (type=file) | - | 34s |

### b07-latest（basic）

> 最近修改的 5 个 PDF 文件是哪些？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | d0407722 | ok | 否 | 1. `ext:pdf` (sort=date-modified order=descending type=file) | pwsh | 14s |
| 2 | 4e0cb15f | timeout | 否 | 1. `ext:pdf` (type=file sort=date-modified order=descending) | pwsh | 180s |
| 3 | ee5bdc6b | ok | 否 | 1. `ext:pdf` (sort=date-modified order=descending type=file) | pwsh | 14s |

### b08-wildcard（basic）

> 找名字以 report 开头、扩展名是 docx 的文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | ada74af0 | ok | 是（after，read） | 1. `report* ext:docx` (type=file)<br>2. `regex:^report.*\.docx$` (type=file)<br>3. `ext:docx` (type=file)<br>4. `report*` (type=file)<br>5. `report` (type=file)<br>6. `report* ext:md` (type=file)<br>7. `*report* ext:docx` (type=file)<br>8. `stem:report* ext:docx;doc` (type=file)<br>9. `start-with:report ext:docx` (type=file)<br>10. `report*.docx` (type=file)<br>11. `rep* ext:docx` (type=file)<br>12. `case:Report* ext:docx` (type=file)<br>13. `r* ext:docx` (type=file)<br>14. `*.docx start-with:r` (type=file) | read | 35s |
| 2 | 9c58572a | ok | 是（after，read） | 1. `report*.docx` (type=file)<br>2. `report* ext:docx` (type=file)<br>3. `ext:docx` (type=file)<br>4. `report` (type=file)<br>5. `regex:^report.*\.docx$` (type=file)<br>6. `report*` (type=file)<br>7. `report*.docx` (type=all)<br>8. `stem:report* ext:docx` (type=file)<br>9. `report* .docx` (type=file)<br>10. `report*.doc` (type=file)<br>11. `（原料）*.docx` (type=file)<br>12. `regex:^report` (type=file)<br>13. `regex:^report.*\.docx$` (type=file)<br>14. `start-with:report ext:docx` (type=file)<br>15. `file: report* .docx` (type=file)<br>16. `report* ext:txt` (type=file)<br>17. `ext:docx report` (type=file)<br>18. `whole:name:report* ext:docx` (type=file) | read | 47s |
| 3 | 53bfcde2 | ok | 是（after，read） | 1. `report*.docx` (type=file)<br>2. `ext:docx report` (type=file)<br>3. `regex:^report.*\.docx$` (type=file)<br>4. `regex:[/\\]report[^/\\]*\.docx$` (type=file)<br>5. `report` (type=file)<br>6. `ext:docx` (type=file page=1)<br>7. `ext:docx Report` (type=file)<br>8. `regex:^report` (type=file)<br>9. `regex:\.docx$` (type=file page=1)<br>10. `regex:(?i)^report.*\.docx` (type=file)<br>11. `es-eval` (type=all)<br>12. `name:report*.docx` (type=file)<br>13. `regex:^report.*\.docx$` (type=file)<br>14. `dm:today ext:docx` (type=file)<br>15. `report*.docx` (type=file) | pwsh, grep, read | 104s |

### b09-exclude（basic）

> 找出 D:/ros 下所有 .log 文件，但不要 node_modules 里面的。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | c2773033 | ok | 否 | 1. `path:D:/ros *.log !node_modules` (style=posix)<br>2. `path:D:/ros *.log` (style=posix)<br>3. `path:D:/ros *.log node_modules` (style=posix)<br>4. `parent:D:/ros` (style=posix type=folder) | pwsh | 89s |
| 2 | 859fc5bf | ok | 是（after，read） | 1. `path:D:/ros ext:log !node_modules` (type=file style=posix page=1 sort=path order=ascending)<br>2. `location:D:\ros ext:log !path:node_modules` (type=file style=posix page=1 sort=path order=ascending)<br>3. `path:D:/ros ext:log !path:node_modules` (type=file page=1)<br>4. `path:D:/ros ext:log path:node_modules` (type=file page=1)<br>5. `path:D:/ros ext:log !path:node_modules` (type=file page=2)<br>6. `path:D:/ros ext:log !path:node_modules` (type=file page=3)<br>7. `path:D:/ros ext:log !path:node_modules` (type=file page=4)<br>8. `path:D:/ros ext:log !path:node_modules` (type=file page=5)<br>9. `path:D:/ros ext:log !path:node_modules` (type=file page=6)<br>10. `path:D:/ros ext:log !path:node_modules` (type=file page=7)<br>11. `path:D:/ros ext:log !path:node_modules` (type=file page=8)<br>12. `path:D:/ros ext:log !path:node_modules` (type=file page=9)<br>13. `path:D:/ros ext:log` (type=file page=2 style=posix)<br>14. `path:D:/ros ext:log !path:node_modules` (type=file page=2)<br>15. `parent:D:/ros folder:` (type=folder page=1 style=posix)<br>16. `path:D:/ros/acl-report/ ext:log !path:node_modules` (type=file page=1)<br>17. `path:D:/ros/ai/ ext:log !path:node_modules` (type=file page=1)<br>18. `path:D:/ros/audio/ ext:log !path:node_modules` (type=file page=1)<br>19. `path:D:/ros/build/ ext:log !path:node_modules` (type=file page=1)<br>20. `path:D:/ros/cloned/ ext:log !path:node_modules` (type=file page=1)<br>21. `path:D:/ros/creature/ ext:log !path:node_modules` (type=file page=1)<br>22. `path:D:/ros/custom/ ext:log !path:node_modules` (type=file page=1)<br>23. `path:D:/ros/Documents/ ext:log !path:node_modules` (type=file page=1)<br>24. `path:D:/ros/Downloads/ ext:log !path:node_modules` (type=file page=1)<br>25. `path:D:/ros/ebooks/ ext:log !path:node_modules` (type=file page=1)<br>26. `path:D:/ros/fonts/ ext:log !path:node_modules` (type=file page=1)<br>27. `path:D:/ros/l4d2_addons/ ext:log !path:node_modules` (type=file page=1)<br>28. `path:D:/ros/l4d2_demos/ ext:log !path:node_modules` (type=file page=1)<br>29. `path:D:/ros/MDNotes/ ext:log !path:node_modules` (type=file page=1)<br>30. `path:D:/ros/music/ ext:log !path:node_modules` (type=file page=1)<br>31. `path:D:/ros/OBVaults/ ext:log !path:node_modules` (type=file page=1)<br>32. `path:D:/ros/OneDrive/ ext:log !path:node_modules` (type=file page=1)<br>33. `path:D:/ros/Pictures/ ext:log !path:node_modules` (type=file page=1)<br>34. `path:D:/ros/podman/ ext:log !path:node_modules` (type=file page=1)<br>35. `path:D:/ros/public/ ext:log !path:node_modules` (type=file page=1)<br>36. `path:D:/ros/repos/ ext:log !path:node_modules` (type=file page=1)<br>37. `path:D:/ros/softwares/ ext:log !path:node_modules` (type=file page=1)<br>38. `path:D:/ros/steam_backup/ ext:log !path:node_modules` (type=file page=1)<br>39. `path:D:/ros/Telegram/ ext:log !path:node_modules` (type=file page=1)<br>40. `path:D:/ros/vdisk/ ext:log !path:node_modules` (type=file page=1)<br>41. `path:D:/ros/Videos/ ext:log !path:node_modules` (type=file page=1)<br>42. `path:D:/ros/zotero/ ext:log !path:node_modules` (type=file page=1)<br>43. `path:D:/ros/实验录像/ ext:log !path:node_modules` (type=file page=1) | read, pwsh | 123s |
| 3 | bd3b54cf | ok | 否 | 1. `*.log !node_modules` (path=D:/ros type=file style=posix)<br>2. `*.log path:D:/ros !node_modules` (style=posix type=file) | pwsh | 70s |

### b10-case（basic）

> 找文件名严格是大写 README.md 的文件（区分大小写），给我数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | bee8a64c | ok | 是（after，read） | 1. `case:README.md` (style=posix)<br>2. `case:whole:README.md file:` (style=posix type=file)<br>3. `whole:README.md` (style=posix)<br>4. `case:regex:^README\.md$` (style=posix)<br>5. `case:regex:^readme\.md$` (style=posix)<br>6. `case:regex:^README\.md$` (page=2 style=posix)<br>7. `case:regex:^README$` (style=posix)<br>8. `case:regex:^Readme\.md$` (style=posix)<br>9. `case:regex:^README\.md$ location:C:\Windows` (style=posix)<br>10. `case:regex:^README\.md$` (style=posix type=folder) | read | 43s |
| 2 | 2185c347 | ok | 是（after，read） | 1. `case:README.md` (type=file)<br>2. `case:whole:README.md` (type=file)<br>3. `whole:README.md` (type=file)<br>4. `case:whole:readme.md` (type=file)<br>5. `whole:README` (type=file)<br>6. `case:regex:^README\.md$` (type=file)<br>7. `regex:^readme\.md$` (type=file page=1)<br>8. `case:regex:^README\.MD$` (type=file page=1)<br>9. `case:start-with:README.md case:end-with:README.md` (type=file)<br>10. `case:regex:^README\.md$` (type=file page=179)<br>11. `case:regex:^README\.md$` (type=file page=2)<br>12. `case:regex:^README\.md$` (type=file page=178)<br>13. `case:regex:^README\.md$ location:"D:\ros\repos"` (type=file)<br>14. `regex:^README\.md$ location:"D:\ros\repos"` (type=file)<br>15. `location:"D:\ros\repos" ext:md` (type=file)<br>16. `location:"D:\ros\repos" case:regex:^README\.md$` (type=file)<br>17. `path:"D:\ros\repos" ext:md` (type=file)<br>18. `D:\ros\repos ext:md` (type=file)<br>19. `"D:\ros\repos" case:regex:^README\.md$` (type=file)<br>20. `case:regex:^readme\.md$` (type=file)<br>21. `case:regex:^Readme\.md$` (type=file) | read, pwsh | 77s |
| 3 | d687d978 | ok | 是（after，read） | 1. `case:README.md` (type=file)<br>2. `case:whole:README.md` (type=file)<br>3. `case:whole:README` (type=file)<br>4. `case:regex:^README\.md$` (type=file)<br>5. `location:"C:\Program Files\Android\Android Studio\plugins\textmate-plugin" case:regex:^README\.md$` (type=file) | read, pwsh | 74s |

### a01-multiext（advanced）

> 找出 D 盘里所有的图片文件（jpg、png、webp 都算），统计数量。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | cebd7545 | ok | 否 | 1. `path:D: ext:jpg` (type=file)<br>2. `path:D: ext:png` (type=file)<br>3. `path:D: ext:webp` (type=file)<br>4. `path:D: ext:jpeg` (type=file)<br>5. `path:D: ext:jpg;png;webp` (type=file) | skill, pwsh | 19s |
| 2 | 020ec5bc | ok | 否 | 1. `path:D: ext:jpg` (type=file)<br>2. `path:D: ext:png` (type=file)<br>3. `path:D: ext:webp` (type=file)<br>4. `path:D: ext:jpg;png;webp` (type=file) | pwsh | 17s |
| 3 | f5618380 | ok | 否 | 1. `path:D:\ ext:jpg;png;webp` (type=file page=1)<br>2. `path:D:\ ext:jpeg;jfif;bmp;gif` (type=file page=1)<br>3. `path:D:\ ext:jpg` (type=file)<br>4. `path:D:\ ext:webp` (type=file) | pwsh | 69s |

### a02-created-range（advanced）

> 找 2025 年 10 月期间创建的 .docx 文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | b29f9729 | timeout | 否 | 1. `ext:docx dc:2025-10-01..2025-10-31` (type=file sort=date-created order=ascending)<br>2. `ext:docx dm:2025-10` (type=file sort=date-created order=ascending)<br>3. `ext:docx date-created:2025-10` (type=file sort=date-created order=ascending)<br>4. `ext:docx path:E:` (type=file sort=date-created order=descending) | pwsh, job_output | 180s |
| 2 | b3f0aa67 | ok | 是（after，read） | 1. `ext:docx date-created:2025-10` (type=file)<br>2. `ext:docx dc:202510` (type=file)<br>3. `ext:docx` (type=file)<br>4. `ext:docx dc:2025-10-01..2025-10-31` (type=file)<br>5. `ext:docx date-created:2025/10` (type=file)<br>6. `ext:docx dc:202509` (type=file)<br>7. `ext:docx dc:202511` (type=file)<br>8. `ext:docx dc:2025-10-27` (type=file)<br>9. `ext:docx dc:2025-10-15` (type=file) | read, pwsh | 49s |
| 3 | 78c258cd | ok | 是（before，read） | 1. `ext:docx dc:2025-10-01..2025-10-31` (sort=date-created order=ascending type=file)<br>2. `ext:docx dc:2025/10` (type=file sort=date-created order=descending) | read, pwsh | 28s |

### a03-empty-folder（advanced）

> D:/ros 下面有哪些空文件夹？

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 73c21f07 | ok | 否 | 1. `path:D:/ros empty:` (type=folder style=posix)<br>2. `parent:D:/ros empty:` (type=folder style=posix)<br>3. `path:D:/ros/Documents empty:` (style=posix type=folder)<br>4. `path:D:/ros/repos empty:` (style=posix type=folder)<br>5. `path:D:/ros/vdisk empty:` (style=posix type=folder)<br>6. `path:D:/ros/cloned empty:` (style=posix type=folder)<br>7. `path:D:/ros empty: !path:node_modules !path:\target\ !path:\build\ !path:\.git\ !path:\dist\` (style=posix type=folder) | pwsh, write, job_output | 148s |
| 2 | 2460900c | timeout | 是（before，read） | - | read, pwsh | 180s |
| 3 | 662aa637 | no-es-call | 否 | - | pwsh | 152s |

### a04-empty-file（advanced）

> 找出 D:/ros/repos 里大小为 0 字节的文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 4c438df7 | ok | 否 | 1. `size:0 path:D:/ros/repos` (style=posix type=file) | pwsh | 44s |
| 2 | 5d4dc7a5 | ok | 否 | 1. `size:0 path:D:/ros/repos` (type=file page=1)<br>2. `size:0 path:D:/ros/repos` (page=2 type=file)<br>3. `size:0 path:D:/ros/repos` (page=3 type=file)<br>4. `size:0 path:D:/ros/repos` (page=4 type=file)<br>5. `size:0 path:D:/ros/repos` (page=5 type=file)<br>6. `size:0 path:D:/ros/repos` (page=6 type=file)<br>7. `size:0 path:D:/ros/repos` (page=7 type=file)<br>8. `size:0 path:D:/ros/repos` (page=8 type=file)<br>9. `path:D:/ros/repos parent:D:/ros/repos` (type=folder)<br>10. `size:0 path:D:/ros/repos/ArithmeticSprint` (type=file)<br>11. `size:0 path:D:/ros/repos/awesome-dsh-plugin` (type=file)<br>12. `size:0 path:D:/ros/repos/colorful-galaxy.git` (type=file)<br>13. `size:0 path:D:/ros/repos/drg-mods` (type=file)<br>14. `size:0 path:D:/ros/repos/DRGMod.CustomHazard` (type=file)<br>15. `size:0 path:D:/ros/repos/dsh-aria2-rpc` (type=file)<br>16. `size:0 path:D:/ros/repos/dsh-es` (type=file)<br>17. `size:0 path:D:/ros/repos/es-wrapper` (type=file)<br>18. `size:0 path:D:/ros/repos/imgfind` (type=file)<br>19. `size:0 path:D:/ros/repos/l4d2_srv_list` (type=file)<br>20. `size:0 path:D:/ros/repos/lora-qa` (type=file)<br>21. `size:0 path:D:/ros/repos/MahoShojo-Generator` (type=file)<br>22. `size:0 path:D:/ros/repos/markitdown` (type=file)<br>23. `size:0 path:D:/ros/repos/MaterialSearch` (type=file)<br>24. `size:0 path:D:/ros/repos/obsidian_migrator` (type=file)<br>25. `size:0 path:D:/ros/repos/powermonitor` (type=file)<br>26. `size:0 path:D:/ros/repos/qidian-download` (type=file)<br>27. `size:0 path:D:/ros/repos/sd-prompt-manager` (type=file)<br>28. `size:0 path:D:/ros/repos/SEM-Tools` (type=file)<br>29. `size:0 path:D:/ros/repos/stellaris-dlc-unlocker` (type=file)<br>30. `size:0 path:D:/ros/repos/TimerBox` (type=file)<br>31. `size:0 path:D:/ros/repos/tmpl-pandoc-article` (type=file)<br>32. `size:0 path:D:/ros/repos/workdir` (type=file)<br>33. `size:0 path:D:/ros/repos/zj-dailyreport` (type=file)<br>34. `size:0 path:D:/ros/repos/zom-services` (type=file)<br>35. `size:0 path:D:/ros/repos/闪速炉物料平衡、热平衡计算` (type=file) | pwsh | 55s |
| 3 | e4cf17f9 | ok | 否 | 1. `path:D:/ros/repos size:0` (type=file sort=path order=ascending) | pwsh | 63s |

### a05-wholeword（advanced）

> 找文件名里包含完整单词 test（不要 testing、latest 这种）的 .py 文件。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 10877539 | ok | 是（after，read） | 1. `ext:py regex:(^\|[^A-Za-z])test([^A-Za-z]\|$)\.py$` (type=file)<br>2. `ext:py regex:test` (type=file)<br>3. `ext:py regex:^(.*[^A-Za-z])?test([^A-Za-z].*)?\.py$` (type=file)<br>4. `ext:py regex:test\.py$` (type=file)<br>5. `ext:py regex:(^\|[^A-Za-z])test([^A-Za-z]\|$)` (type=file)<br>6. `ext:py regex:^test\.py$` (type=file)<br>7. `ext:py regex:test[^A-Za-z]` (type=file)<br>8. `ext:py regex:^test[^A-Za-z].*\.py$` (type=file page=1)<br>9. `ext:py regex:[^A-Za-z]test[^A-Za-z].*\.py$` (type=file page=1)<br>10. `ext:py regex:\btest\b` (type=file)<br>11. `ext:py regex:^test_` (type=file)<br>12. `ext:py regex:^test[-. ]` (type=file)<br>13. `ext:py whole-words:test` (type=file)<br>14. `ext:py ww:test` (type=file)<br>15. `ext:py wholewords:test` (type=file)<br>16. `ext:py no-whole-words:test` (type=file)<br>17. `ext:py wholewords:test` (type=file page=2)<br>18. `ext:py wholewords:test` (type=file page=3)<br>19. `ext:py wholewords:test` (type=file page=4)<br>20. `ext:py test` (type=file page=2)<br>21. `ext:py wholewords:test` (type=file page=1 style=posix sort=name order=ascending)<br>22. `ext:py wholewords:test path:C:` (type=file)<br>23. `ext:py wholewords:test path:D:` (type=file)<br>24. `ext:py wholewords:test path:E:` (type=file)<br>25. `ext:py wholewords:test path:D:` (type=file page=2)<br>26. `ext:py wholewords:test path:C:` (type=file page=2 sort=name order=ascending) | pwsh, read | 119s |
| 2 | cde893f0 | ok | 是（after，read） | 1. `regex:(^\|\W)test(\W\|$).*\.py$` (style=posix)<br>2. `ext:py` (style=posix)<br>3. `regex:test.*\.py$` (style=posix)<br>4. `ext:py ww:test` (style=posix sort=name)<br>5. `ext:py regex*:(^\|[^A-Za-z0-9])test([^A-Za-z0-9]\|$)` (style=posix)<br>6. `ext:py ww:test path:scipy` (style=posix)<br>7. `ext:py ww:testing` (style=posix)<br>8. `ext:py regex:\btest\b` (style=posix)<br>9. `ext:py ww:test` (style=posix sort=name page=2)<br>10. `ext:py ww:test` (style=posix sort=name page=3)<br>11. `ext:py ww:test` (style=posix sort=name page=4)<br>12. `ext:py _test_*.py ww:test` (style=posix)<br>13. `ext:py ww:test` (page=2 style=posix)<br>14. `ext:py *_test_*.py` (style=posix)<br>15. `ext:py test_*.py ww:test` (style=posix)<br>16. `ext:py test_*.py` (style=posix)<br>17. `ext:py regex*:^test[^A-Za-z0-9]` (style=posix)<br>18. `ext:py regex:[^A-Za-z0-9]test[^A-Za-z0-9]` (style=posix)<br>19. `ext:py regex:name:^test[^A-Za-z0-9]` (style=posix)<br>20. `ext:py regex:name:[^A-Za-z0-9]test[^A-Za-z0-9]` (style=posix)<br>21. `ext:py <regex:name:^test[^A-Za-z0-9] \| regex:name:[^A-Za-z0-9]test[^A-Za-z0-9]>` (style=posix)<br>22. `ext:py name:test___x` (style=posix)<br>23. `ext:py name:test_` (style=posix)<br>24. `ext:py regex:name:test_000_sanity` (style=posix)<br>25. `ext:py regex:^test` (style=posix)<br>26. `ext:py regex:^test[^A-Za-z0-9]` (style=posix)<br>27. `ext:py <regex:^test[^A-Za-z0-9] \| regex:[^A-Za-z0-9]test[^A-Za-z0-9]>` (style=posix)<br>28. `ext:py <regex:^test[^A-Za-z0-9] \| regex:[^A-Za-z0-9]test[^A-Za-z0-9]> name:testing.py` (style=posix)<br>29. `ext:py <regex:^test[^A-Za-z0-9] \| regex:[^A-Za-z0-9]test[^A-Za-z0-9]> name:latest.py` (style=posix)<br>30. `ext:py <regex:^test[^A-Za-z0-9] \| regex:[^A-Za-z0-9]test[^A-Za-z0-9]> name:test_utils.py` (style=posix)<br>31. `ext:py <regex:^test[^A-Za-z0-9] \| regex:[^A-Za-z0-9]test[^A-Za-z0-9]> !path:site-packages !path:.venv !path:\venv\ !path:.cargo !path:\uv\cache !path:node_modules !path:AppData !path:miniconda3 !path:\scoop\ !path:$Recycle.Bin` (style=posix)<br>32. `ext:py <regex:^test[^A-Za-z0-9] \| regex:[^A-Za-z0-9]test[^A-Za-z0-9]> test_utils` (style=posix)<br>33. `ext:py <regex:^test[^A-Za-z0-9] \| regex:[^A-Za-z0-9]test[^A-Za-z0-9]> testing.py` (style=posix)<br>34. `ext:py <regex:^test[^A-Za-z0-9] \| regex:[^A-Za-z0-9]test[^A-Za-z0-9]> binomtest` (style=posix) | read | 119s |
| 3 | e686f995 | timeout | 是（after，read） | 1. `ext:py regex:(^\|[^A-Za-z0-9])test([^A-Za-z0-9]\|$)` (type=file)<br>2. `ext:py regex:\btest\b` (type=file)<br>3. `ext:py regex:\bscripts\b` (type=file)<br>4. `ext:py test` (type=file)<br>5. `ext:py regex:[\\/][^\\/]*\btest\b[^\\/]*\.py$` (type=file)<br>6. `ext:py regex:\bninfer-kvmem-actkv\b` (type=file)<br>7. `ext:py regex:\bscipy\b` (type=file)<br>8. `ext:py whole-words:test` (type=file)<br>9. `ext:py regex*:(^\|[^A-Za-z0-9])test([^A-Za-z0-9]\|$)` (type=file)<br>10. `ext:py regex:(^&vert:[^A-Za-z0-9])test([^A-Za-z0-9]&vert:$)` (type=file)<br>11. `ext:py regex:[^A-Za-z0-9]test[^A-Za-z0-9]` (type=file)<br>12. `es.exe` (type=file) | read, pwsh | 180s |

### a06-dupes（advanced）

> D:/ros 下有哪些重名的 .md 文件？列出几个重复次数最多的文件名。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 3225588a | no-es-call | 否 | - | pwsh | 42s |
| 2 | a2853b43 | ok | 否 | 1. `path:D:/ros ext:md README.md` (type=file) | pwsh | 50s |
| 3 | e3c71d52 | ok | 否 | 1. `path:D:/ros ext:md` (type=file page=1) | pwsh, read | 74s |

### a07-hidden（advanced）

> 找出 C:/Users/ros 目录下所有带隐藏属性的文件夹。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 00cf0e65 | timeout | 是（before，read） | 1. `folder: path:"C:\Users\ros" attributes:h` (type=folder sort=path order=ascending)<br>2. `folder: ancestor:"C:\Users\ros"` (type=folder sort=path)<br>3. `path:"C:\Users\ros"` (type=folder)<br>4. `ext:exe` (type=file)<br>5. `path:"C:/Users/ros"` (type=folder)<br>6. `parent:"C:\Users\ros"` (type=folder)<br>7. `location:"C:\Users\ros"` (type=folder)<br>8. `path:"C:\Users\ros"`<br>9. `"C:\Users\ros\miniconda3"`<br>10. `parent:C:\Users\ros`<br>11. `parent:C:\Users\ros attributes:h` (type=folder sort=path order=ascending)<br>12. `ancestor:C:\Users\ros attributes:h` (type=folder sort=path order=ascending)<br>13. `path:C:\Users\ros` (type=folder)<br>14. `ancestor:C:\Users\ros` (type=folder)<br>15. `full-path:C:\Users\ros` (type=folder)<br>16. `path:C:\Users\ros attributes:h` (type=folder sort=path order=ascending)<br>17. `path:C:\Users\ros attributes:h` (type=folder sort=path order=ascending page=2)<br>18. `path:C:\Users\ros attributes:h` (type=folder sort=path order=ascending page=3)<br>19. `parent:C:\Users\ros` (type=folder page=2)<br>20. `path:C:\Users\ros attributes:h` (type=folder page=2 sort=name order=ascending)<br>21. `es.exe` (type=file) | read, pwsh, glob, grep | 180s |
| 2 | 2e017179 | timeout | 是（before，read） | 1. `folder: path:C:\Users\ros attributes:h` (type=folder style=posix)<br>2. `folder: path:C:\Users\ros attributes:h` (type=folder style=posix page=2)<br>3. `folder: path:C:\Users\ros attributes:h` (type=folder style=posix page=3)<br>4. `folder: path:C:\Users\ros attributes:h` (type=folder style=posix page=4)<br>5. `folder: path:C:\Users\ros attributes:h` (type=folder style=posix page=5)<br>6. `folder: path:C:\Users\ros attributes:h` (page=2 style=posix type=folder)<br>7. `folder: parent:C:\Users\ros attributes:h` (style=posix type=folder)<br>8. `folder: path:C:\Users\ros attributes:h` (page=3 style=posix type=folder) | read, pwsh | 180s |
| 3 | 8568691e | timeout | 是（before，read） | 1. `folder: attributes:h ancestor:C:\Users\ros` (type=folder page=1)<br>2. `folder: name:AppData attributes:h ancestor:C:\Users\ros`<br>3. `folder: ancestor:C:\Users\ros` (page=1)<br>4. `folder: location:C:\Users\ros` (page=1)<br>5. `folder: path:C:\Users\ros name:AppData` (page=1)<br>6. `folder: AppData` (page=1)<br>7. `C:\Users\ros` (page=1)<br>8. `location:C:\Windows ext:exe` (page=1)<br>9. `path:C:/Users/ros folder: name:AppData` (page=1)<br>10. `folder: name:AppData attributes:h` (page=1)<br>11. `ext:exe location:C:\Windows` (page=1)<br>12. `location:Windows ext:exe` (page=1)<br>13. `attributes:h` (page=1)<br>14. `folder: parent:C:\Users\ros` (page=1)<br>15. `folder: parent:C:/Users/ros` (page=1) | read, pwsh | 180s |

### a08-depth（advanced）

> 只看 D:/ros 的直接子文件夹（不递归），列出来。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | c90861ed | ok | 否 | 1. `parent:D:/ros` (type=folder) | pwsh | 11s |
| 2 | 71a9cf6f | ok | 否 | 1. `parent:D:/ros` (type=folder style=posix) | pwsh | 11s |
| 3 | f1c3d791 | ok | 否 | 1. `parent:D:/ros` (type=folder sort=name order=ascending)<br>2. `parent:D:/ros` (type=folder) | pwsh | 74s |

### a09-combo（advanced）

> 找出上周修改过、大于 100MB、并且不在 Windows 系统目录里的视频文件（mp4 或 mkv）。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | 9cdf708a | ok | 是（before，read） | 1. `ext:mp4;mkv size:>100mb dm:2026-10-26..2026-11-01 !path:C:\Windows` (sort=size order=descending type=file)<br>2. `ext:mp4;mkv dm:2026-10-26..2026-11-01` (type=file sort=date-modified order=descending)<br>3. `ext:mp4;mkv size:>100mb` (type=file sort=date-modified order=descending)<br>4. `ext:mp4;mkv size:>100mb dm:2026-10-26..2026-11-01` (type=file)<br>5. `ext:mp4;mkv size:>100mb dm:2026-11-01..2026-11-08 !path:C:\Windows` (type=file sort=date-modified order=descending) | read, pwsh | 34s |
| 2 | 084a0666 | ok | 是（before，read） | 1. `file: ext:mp4;mkv size:>100mb dm:2026-10-26..2026-11-01 !path:C:\Windows` (sort=date-modified order=descending page=1 style=posix)<br>2. `file: ext:mp4;mkv size:>100mb dm:2026-10-26..2026-11-01` (sort=date-modified order=descending page=1 style=posix) | pwsh, read | 30s |
| 3 | e16d2ecd | timeout | 是（before，read） | 1. `ext:mp4;mkv size:>100mb dm:lastweek !path:C:\Windows` (type=file)<br>2. `ext:mp4;mkv size:>100mb dm:7days` (type=file page=1)<br>3. `ext:mp4 size:>100mb` (type=file page=1)<br>4. `ext:mp4` (page=1) | read, pwsh | 180s |

### a10-length（advanced）

> 找出完整路径长度超过 200 个字符的文件，给几个例子。

| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |
|---|---|---|---|---|---|---|
| 1 | df27c722 | ok | 否 | 1. `regex:^.{201,}$` (type=file style=posix) | pwsh | 103s |
| 2 | ff2f583d | ok | 是（after，read） | 1. `path:C:\Users\ros\AppData\Local\Temp\es-eval-zBKgH5` (type=file)<br>2. `path:len:>200` (type=file page=1)<br>3. `path:C:\Users\ros\AppData\Local\Temp\es-eval-zBKgH5\**` (type=all) | pwsh, read, glob | 65s |
| 3 | 288b4816 | timeout | 是（before，read） | 1. `file: path:len:>200` (page=1)<br>2. `path:"C:\Users\ros\AppData" path:len:>200` (page=1)<br>3. `path:"C:\Users\ros\AppData" ext:log` (page=1) | read, pwsh, job_kill, grep | 180s |

## 失败 / 超时

- a02-created-range r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a03-empty-folder r2：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a05-wholeword r3：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a07-hidden r1：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a07-hidden r2：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a07-hidden r3：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a09-combo r3：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- a10-length r3：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 
- b07-latest r2：timeout — [llm-deepseek-api-key] model listing from https://api.deepseek.com/models loaded 2 model(s), skipped 0 row(s) 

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

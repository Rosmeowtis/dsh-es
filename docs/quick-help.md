# es_search 速查

工具描述里已写的不重复；这里是高频但描述装不下的场景。

## 参数

| 参数 | 说明 |
|---|---|
| `query` | 必填，Everything 查询语法。 |
| `offset` | 0 基起点；翻页用 `offset = 上次 offset + count`。 |
| `sort` / `order` / `type` | 排序字段与方向；`all` / `folder` / `file`。 |
| `columns` / `style` | 追加 `dir`、`size`、`created`、`modified`、`accessed`；路径 `posix` / `msys` / `wsl`。 |

## 常用配方

| 需求 | query |
|---|---|
| 精确文件名 | `regex:^package\.json$`（元字符要转义） |
| 前缀 / 后缀 | `report*` / `*_test.py` |
| 整词 / 区分大小写 | `ext:py ww:test` / `case:README.md` |
| 排除目录内容 | `ext:log path:D:/ros !path:node_modules` |
| 目录名含空格 | `path:"C:/Program Files (x86)"`；要排除它写 `!path:C:/Program*Files*` |
| 只看直接子项 | `parent:D:/ros folder:`（`parent:` 只按直接父目录匹配） |
| 时间 | `dm:today`、`dm:7days`、`dc:2025-10`、`dm:2026-10-26..2026-11-01` |
| 大小 / 空文件 | `size:>1gb` / `size:0` |

## 写法对照

| 不要写 | 改写 |
|---|---|
| `package.json`（模糊匹配） | `regex:^package\.json$` |
| `!node_modules`（不排除子项） | `!path:node_modules` |
| `attributes:h`（慢） | 先加 `path:` 收窄；工具会转成 `/a` 开关 |
| `whole:x` / `location:x` / `start-with:x` | `wfn:x` / `path:x` / `x*` |

## 三个坑

- 只认双引号，且只用在含空格的 `path:` / `parent:` 值上；单引号无效，裸空格会被拆成多个词。
- 同一查询只能用一次含空格的 `path:"…"`，第二个会退化成 `*` 通配。
- `empty:`、`exists:`、`child-count:` 等在较旧的 Everything 上会被静默忽略，返回 0 或全量。

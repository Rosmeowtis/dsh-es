/**
 * dsh-es: whole-disk filename search for DeepSeek Harness, backed by Everything's
 * `es.exe` index. Registers one model-facing tool, `es_search`, which counts the
 * matches with `-get-result-count` and then asks for one window of results,
 * sized by the settings page's `windowSize`.
 *
 * Every argv/parse/format decision lives in ./core.js as a pure function; this
 * module is only the harness seam — config, parameters, spawn, localization.
 *
 * @module dsh-es
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import z from '@deepseek-ai/schemastery';
import { defineTool } from '@deepseek-ai/dsh-tools';
import {
	WINDOW_SIZE,
	SORT_FIELDS,
	SORT_ORDERS,
	SEARCH_COLUMNS,
	DEFAULT_COLUMNS,
	buildCountArgv,
	buildSearchArgv,
	clearStall,
	diagnoseQuery,
	dupeMessage,
	esErrorText,
	findDupe,
	formatResult,
	languageFromLocale,
	normalizeColumns,
	parseCount,
	parseEverythingVersion,
	parseRows,
	recordStallTimeout,
	searchResult,
	stallRemaining,
	windowOffset,
} from './core.js';

export const name = 'es-search';
/** The tool registry and the process seam; nothing else is consumed. */
export const inject = ['tools', 'subprocess'];

/** Upper bound on `windowSize`: keeps one window inside the 1 MiB stdout cap. */
const MAX_WINDOW_SIZE = 1000;
/** One window of rows, at the largest allowed size, is far below this. */
const STDOUT_MAX_BYTES = 1 << 20;
const STDERR_MAX_BYTES = 64 << 10;
/** es.exe termination grace before the process tree is force-killed. */
const GRACE_MS = 2_000;
/** Default and maximum for the per-call budget: `timeoutMs` is edited live. */
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS = 300_000;
/**
 * The tool-level timeout is only a ceiling. The effective budget is applied per
 * call through an AbortSignal, so a settings-page edit takes effect on the next
 * search instead of needing a restart.
 */
const TOOL_TIMEOUT_MS = MAX_TIMEOUT_MS + 5_000;
/** The version probe is one cheap spawn; it must not hold up a search. */
const VERSION_TIMEOUT_MS = 5_000;
/** A repeated identical query reuses its total for this long. */
const TOTAL_CACHE_TTL_MS = 20_000;
const TOTAL_CACHE_MAX = 32;

/**
 * Deployment configuration. Every field is volatile: the settings page edits
 * them live, so a change applies to the next `es_search` call without a restart
 * (the Host only accepts writes to volatile paths, and only serves entries that
 * have at least one).
 */
export const Config = z.object({
	executable: z.string().min(1).default('es.exe').volatile(),
	windowSize: z.natural().min(1).max(MAX_WINDOW_SIZE).default(WINDOW_SIZE).volatile(),
	timeoutMs: z.natural().min(1000).max(MAX_TIMEOUT_MS).default(DEFAULT_TIMEOUT_MS).volatile(),
});

/**
 * The bundled syntax docs, resolved from this module rather than the cwd so
 * they stay readable after the plugin is installed as a package. The tool
 * description carries both absolute paths: `quick-help` is the short cheat
 * sheet for the next step, `full-search-syntax` the complete reference.
 */
const QUICK_HELP_DOC = fileURLToPath(new URL('../docs/quick-help.md', import.meta.url));
const FULL_SYNTAX_DOC = fileURLToPath(new URL('../docs/full-search-syntax.md', import.meta.url));

/** Both doc paths, exported so tests can pin them. */
export const DOC_PATHS = Object.freeze({ quickHelp: QUICK_HELP_DOC, fullSyntax: FULL_SYNTAX_DOC });

/**
 * The progressive-disclosure pointer appended to the tool description. A doc
 * that is missing from the installation is simply left out rather than
 * mentioned by a path that cannot be read.
 * @returns the trailing description line, or '' when neither doc shipped.
 */
function docLine() {
	const lines = [];
	if (existsSync(QUICK_HELP_DOC)) lines.push(`常用语法见 ${QUICK_HELP_DOC}`);
	if (existsSync(FULL_SYNTAX_DOC)) lines.push(`全量函数与边界见 ${FULL_SYNTAX_DOC}`);
	return lines.length === 0 ? '' : `${lines.join('；')}。`;
}

const DESCRIPTION_TEXT = [
	'使用 es_search 在 Windows 上按文件名全盘搜索（Everything 索引）。',
	'',
	'先看这几条，能避免大多数无效调用：',
	'- 精确文件名：query 用 regex:^文件名$，正则元字符要转义，如 regex:^package\\.json$；不加 regex 的 package.json 是模糊匹配，会混入 *-README.md。',
	'- 排除目录内容：写 !path:node_modules；裸写 !node_modules 不会排除其子项。',
	'- 目录名含空格：用双引号，如 path:"C:/Program Files (x86)"；不要写裸空格形式，也不要用单引号。',
	'- 不要自己运行 es.exe（含 es.exe -h）：外部调用会占住 Everything 的 IPC 队列，之后的查询会全部超时；语法直接看上面几条或下面的文档。',
	'- 返回 {total,count,offset,rows[,notes]}：total 是完整命中数（统计数量看它），count<=windowSize；翻页 offset = 上次 offset + count；notes 说明工具做过的改写或提醒。',
	'- 属性过滤（attributes:）很慢，先用 path: 或 ext: 收窄。',
	'',
	docLine(),
].join('\n').trimEnd();

/** The model-facing tool description, exported for tests and the eval harness. */
export const DESCRIPTION = DESCRIPTION_TEXT;

/** Session-facing failure texts, in the language the caller's session uses. */
const MESSAGES = {
	zh: {
		emptyQuery: 'es_search 需要一个非空的 query。',
		dashQuery: 'es_search 的 query 不能以 "-" 开头：es.exe 会把它当成命令行选项。请改用通配符，例如 "*-report.txt"。',
		badOffset: 'es_search 的 offset 必须是非负整数（从 0 开始，0 表示第一条结果）。',
		orderWithoutSort: 'es_search 的 order 需要同时给出 sort（排序字段），否则不会产生排序。',
		badColumn: (column) => `es_search 的 columns 含未知列名 "${column}"：可选 path、dir、size、created、modified、accessed。`,
		rowsUnparsable: (detail) => `es.exe 返回了列数据，但无法解析：${detail}。请确认 es.exe 支持 -json / -viewport-offset（1.1.0.37 起可用），必要时升级 es.exe。`,
		oldEsExe: (detail) => `es.exe 可能过旧：本工具需要支持 -json / -viewport-offset / -name / -path-column 的版本（1.1.0.37 起；ES 是独立下载项，不随 Everything 附带）。${detail}`,
		missingExecutable: (executable, detail) => `es_search 找不到 "${executable}"：请安装并运行 Everything，把 es.exe 加入 PATH，或在插件设置页的「es.exe 路径」里填写完整路径（${detail}）。`,
		spawnFailed: (executable, detail) => `es_search 无法启动 ${executable}：${detail}`,
		noOutput: 'es_search 没有从 es.exe 收到任何输出。',
		signalExit: (signal) => `es.exe 被信号 ${signal} 终止，未返回结果。`,
		lossy: 'es_search 收到的 es.exe 输出超过保留上限，结果可能不完整：请缩小查询范围（例如加上 path: 或更具体的通配符）。',
		cancelled: 'es_search 已取消。',
		timedOut: (ms) => `es_search 在 ${ms} 毫秒内没有拿到 es.exe 的结果：请用 path: 或更具体的条件缩小查询，或在设置页调大调用超时。`,
		attributesSlow: '属性过滤要遍历索引属性，通常要数秒到数十秒；建议同时给出 path: 收窄范围。',
		stalled: (seconds) => 'es_search 连续超时：Everything 的 IPC 队列可能卡住了（常见于外部直接运行 es.exe，或全盘属性/内容查询之后）。请重启 Everything；约 ' + seconds + ' 秒后可再试。',
		contentSlow: 'content:/哈希类查询要读文件内容，比索引查询慢几个数量级；建议先用 path: 或 ext: 收窄。',
	},
	en: {
		emptyQuery: 'es_search needs a non-empty query.',
		dashQuery: 'es_search query must not start with "-": es.exe reads that as a switch. Search for such a name with a wildcard instead, e.g. "*-report.txt".',
		badOffset: 'es_search offset must be a non-negative integer (0 or greater).',
		orderWithoutSort: 'es_search order needs sort (the field to sort by); on its own it sorts nothing.',
		badColumn: (column) => `es_search columns names an unknown column "${column}": path, dir, size, created, modified, accessed.`,
		rowsUnparsable: (detail) => `es.exe returned column data that could not be parsed: ${detail}. Make sure es.exe supports -json / -viewport-offset (1.1.0.37 and later), and upgrade Everything if needed.`,
		oldEsExe: (detail) => `es.exe may be too old: this tool needs -json / -viewport-offset / -name / -path-column (1.1.0.37 and later). ${detail}`,
		missingExecutable: (executable, detail) => `es_search could not find "${executable}": install and run Everything, put es.exe on PATH, or set the es.exe path on the plugin's settings page (${detail}).`,
		spawnFailed: (executable, detail) => `es_search could not start ${executable}: ${detail}`,
		noOutput: 'es_search got no captured output from es.exe.',
		signalExit: (signal) => `es.exe was terminated by ${signal} before returning results.`,
		lossy: 'es_search received more es.exe output than it retains, so results may be incomplete: narrow the query (e.g. add path: or a more specific wildcard).',
		cancelled: 'es_search was cancelled.',
		timedOut: (ms) => `es_search got no result from es.exe within ${ms} ms: narrow the query with path: or a more specific condition, or raise the call timeout on the settings page.`,
		attributesSlow: 'Attribute filtering walks the indexed attributes and usually takes seconds to tens of seconds; add path: to narrow it first.',
		stalled: (seconds) => 'es_search timed out repeatedly: the Everything IPC queue looks wedged (common after running es.exe outside this tool, or after a whole-disk attribute/content query). Restart Everything; try again in about ' + seconds + ' s.',
		contentSlow: 'content:/hash queries read file contents and are orders of magnitude slower than index queries; narrow with path: or ext: first.',
	},
};

/**
 * Read the live es.exe location. `executable` is volatile, so a path edited on
 * the settings page is resolved again by the next call.
 * @param config - the resolved `config` object.
 * @returns the configured es.exe name or absolute path.
 */
function readExecutable(config) {
	const field = config?.executable;
	const value = typeof field?.get === 'function' ? field.get() : field ?? 'es.exe';
	if (typeof value !== 'string' || value.trim() === '') throw new Error('dsh-es: config.executable must be a non-empty string');
	return value.trim();
}

/**
 * Read the live per-call budget. `timeoutMs` is volatile and applied as an
 * AbortSignal per call, so a settings-page edit needs no restart.
 * @param config - the resolved `config` object.
 * @returns the budget in milliseconds, an integer in [1000, MAX_TIMEOUT_MS].
 */
function readTimeoutMs(config) {
	const field = config?.timeoutMs;
	const value = typeof field?.get === 'function' ? field.get() : field ?? DEFAULT_TIMEOUT_MS;
	if (!Number.isInteger(value) || value < 1000 || value > MAX_TIMEOUT_MS) {
		throw new Error(`dsh-es: config.timeoutMs must be an integer between 1000 and ${MAX_TIMEOUT_MS}`);
	}
	return value;
}

/**
 * Read the live window size. `windowSize` is declared volatile, so `config`
 * carries a reference rather than a number and a settings-page edit takes
 * effect on the next call without restarting the plugin.
 * @param config - the resolved `config` object.
 * @returns rows per window, an integer in [1, MAX_WINDOW_SIZE].
 */
function readWindowSize(config) {
	const field = config?.windowSize;
	const value = typeof field?.get === 'function' ? field.get() : field ?? WINDOW_SIZE;
	if (!Number.isInteger(value) || value < 1 || value > MAX_WINDOW_SIZE) {
		throw new Error(`dsh-es: config.windowSize must be an integer between 1 and ${MAX_WINDOW_SIZE}`);
	}
	return value;
}

/**
 * Run es.exe once and return its complete stdout.
 *
 * Exit 0 means success even with zero results (es.exe reports "no matches" by
 * printing nothing); any other exit code is surfaced through `esErrorText` with
 * es.exe's own first line, which is how "Everything is not running" (exit 8)
 * reaches the model in its own language.
 *
 * @param ctx - the plugin context; execution uses its `subprocess` service.
 * @param executable - the configured es.exe name or absolute path.
 * @param argv - the es.exe arguments after the executable.
 * @param cwd - the working directory for the spawn.
 * @param signal - cancellation plus the per-call budget.
 * @param language - 'zh' or 'en', from the caller's resolved locale.
 * @returns es.exe's complete raw stdout.
 */
async function runEs(ctx, executable, argv, cwd, signal, language) {
	const messages = MESSAGES[language];
	if (signal.aborted) throw new Error(messages.cancelled);

	let resolved;
	try {
		resolved = await ctx.subprocess.resolveExecutable(executable);
	} catch (error) {
		throw new Error(messages.missingExecutable(executable, error.message));
	}

	let handle;
	try {
		handle = ctx.subprocess.spawn({
			argv: [resolved, ...argv],
			cwd,
			stdio: {
				stdin: 'ignore',
				stdout: { maxBytes: STDOUT_MAX_BYTES },
				stderr: { maxBytes: STDERR_MAX_BYTES },
			},
			graceMs: GRACE_MS,
			signal,
		});
	} catch (error) {
		throw new Error(messages.spawnFailed(executable, error.message));
	}

	let outcome;
	try {
		outcome = await handle.done;
	} catch (error) {
		if (signal.aborted) throw new Error(messages.cancelled);
		throw new Error(messages.spawnFailed(executable, error.message));
	}
	const stdout = handle.collected.stdout?.readFrom(0);
	const stderr = handle.collected.stderr?.readFrom(0);
	if (stdout === undefined || stderr === undefined) throw new Error(messages.noOutput);
	if (signal.aborted) throw new Error(messages.cancelled);
	if (outcome.exitCode === null) throw new Error(messages.signalExit(outcome.signal));
	if (outcome.exitCode !== 0) {
		const detail = `${stdout.text}${stderr.text}`.trim().split('\n')[0]?.trim() ?? '';
		const failure = new Error(esErrorText(outcome.exitCode, detail, language));
		// Exit 4 is how es.exe answers a switch it does not know; the tool body
		// turns that into the "upgrade es.exe" hint instead of a bare "Error 4".
		failure.exitCode = outcome.exitCode;
		throw failure;
	}
	if (stdout.lossy) throw new Error(messages.lossy);
	return stdout.text;
}

/** Cached version probes, keyed by the configured executable. */
const versionCache = new Map();

/**
 * Ask es.exe which Everything it talks to, once per configured executable.
 * The answer only decides whether the newer-only syntax warnings apply, so a
 * failed or unfamiliar probe reports `unknown` and never blocks a search.
 * @param ctx - the plugin context carrying the subprocess service.
 * @param executable - the configured es.exe name or absolute path.
 * @param cwd - the working directory for the spawn.
 * @param language - 'zh' or 'en', from the caller's resolved locale.
 * @returns '1.4', '1.5', or 'unknown'.
 */
async function readEverythingVersion(ctx, executable, cwd, language) {
	const cached = versionCache.get(executable);
	if (cached !== undefined) return cached;
	const probe = (async () => {
		try {
			const stdout = await runEs(ctx, executable, ['-get-everything-version'], cwd, AbortSignal.timeout(VERSION_TIMEOUT_MS), language);
			return parseEverythingVersion(stdout);
		} catch {
			// A failed probe is kept as 'unknown': retrying it on every call would
			// spend another five seconds each time, which is exactly what a wedged
			// Everything queue makes expensive.
			return 'unknown';
		}
	})();
	versionCache.set(executable, probe);
	return probe;
}

/** Totals of recent queries: paging asks for the same count over and over. */
const totalCache = new Map();

/** Consecutive timeouts seen in this process; a wedged IPC queue fails fast here. */
let stall = { consecutive: 0, blockedUntil: 0 };

/** @returns the cache key of one count query. */
function totalKey(query, options) {
	return JSON.stringify([query, options.sort ?? null, options.order ?? null, options.type ?? 'all', options.switches ?? []]);
}

/** @returns the cached total, or undefined when absent or stale. */
function readCachedTotal(key) {
	const entry = totalCache.get(key);
	if (entry === undefined) return undefined;
	if (Date.now() - entry.at > TOTAL_CACHE_TTL_MS) {
		totalCache.delete(key);
		return undefined;
	}
	return entry.total;
}

/** Store one total, dropping the oldest entry past the cap. */
function writeCachedTotal(key, total) {
	totalCache.set(key, { total, at: Date.now() });
	while (totalCache.size > TOTAL_CACHE_MAX) {
		const oldest = totalCache.keys().next().value;
		totalCache.delete(oldest);
	}
}

/**
 * Count one query, reusing a total from the last twenty seconds when the same
 * filters are asked again. Paging repeats the count verbatim, and a slow
 * attribute query costs seconds per spawn, so the reuse is worth the staleness.
 * @returns the total match count.
 */
async function readTotal(ctx, executable, query, options, cwd, signal, language) {
	const key = totalKey(query, options);
	const cached = readCachedTotal(key);
	if (cached !== undefined) return cached;
	const total = parseCount(await runEs(ctx, executable, buildCountArgv(query, options), cwd, signal, language));
	writeCachedTotal(key, total);
	return total;
}

/**
 * Register the `es_search` tool.
 * @param ctx - registrant context carrying the tool and subprocess registries.
 * @param config - the patch row's `config`.
 */
export function apply(ctx, config) {
	const language = languageFromLocale(Intl.DateTimeFormat().resolvedOptions().locale);
	const messages = MESSAGES[language];

	// This plugin ships its own settings page, so the generic schema page is off.
	ctx.inject(['settings'], (ready) => {
		ready.effect(() => ready.settings.configure({ auto: false }, ctx.fiber));
	});

	ctx.tools.register(defineTool({
		name: 'es_search',
		description: DESCRIPTION_TEXT,
		timeoutMs: TOOL_TIMEOUT_MS,
		isConcurrencySafe: () => true,
		parameters: {
			query: {
				type: 'string',
				required: true,
				description: 'Everything 查询语法：词、通配符 `*.zip`、`ext:md`、`size:>1gb`、`dm:today`、`path:`、`parent:` 等。',
			},
			offset: {
				type: 'integer',
				description: '结果偏移量（0 基）：从全部命中的第 offset 条开始返回；一次返回条数由设置页的 windowSize 决定（默认 100）。',
			},
			style: {
				type: 'string',
				enum: ['posix', 'msys', 'wsl'],
				description: '返回路径风格：posix `D:/x`、msys `/d/x`、wsl `/mnt/d/x`。',
			},
			sort: {
				oneOf: [
					{ type: 'string', enum: SORT_FIELDS },
					{ type: 'null' },
				],
				description: '排序字段；省略或传 null 时使用索引默认顺序。',
			},
			order: {
				type: 'string',
				enum: SORT_ORDERS,
				description: '排序方向：ascending 升序、descending 降序；省略则用该字段的默认方向，需配合 sort。',
			},
			type: {
				type: 'string',
				enum: ['all', 'folder', 'file'],
				description: '搜索类型：all 全部、folder 仅文件夹、file 仅文件。',
			},
			columns: {
				type: 'array',
				items: { type: 'string', enum: SEARCH_COLUMNS },
				default: DEFAULT_COLUMNS,
				description: '要返回的列，默认 ["path"]。path 总是返回；dir 标记文件夹；size 为字节数；created / modified / accessed 为本机本地 ISO-8601 时间。未请求的列不会出现在 rows 里。',
			},
		},
		output: {
			// A window of the total result list: position, size and rows, so code
			// callers can page with `offset = result.offset + result.count`. Every
			// row carries the requested columns only; `path` is always present, so
			// the shape never depends on which columns were asked for.
			schema: {
				type: 'object',
				additionalProperties: false,
				properties: {
					total: { type: 'integer', description: '查询命中总数。' },
					count: { type: 'integer', description: '本次返回的行数，最多为 windowSize。' },
					offset: { type: 'integer', description: '本次窗口在完整结果中的 0 基偏移量（首行所在位置）。' },
					notes: {
						type: 'array',
						items: { type: 'string' },
						description: '工具对查询做过的改写或提醒；没有改写时不出现。',
					},
					rows: {
						type: 'array',
						description: '本次窗口内的命中记录，按 es.exe 的顺序，已按 style 转换路径。',
						items: {
							type: 'object',
							additionalProperties: false,
							properties: {
								path: { type: 'string', required: true, description: '完整路径，已按 style 转换。' },
								dir: { type: 'boolean', description: '是否为文件夹（请求 dir 列时出现）。' },
								size: { oneOf: [{ type: 'integer' }, { type: 'null' }], description: '文件字节数；索引没有该值时为 null；文件夹通常为 0（请求 size 列时出现）。' },
								created: { oneOf: [{ type: 'string' }, { type: 'null' }], description: '创建时间，本机本地 ISO-8601（请求 created 列时出现）。' },
								modified: { oneOf: [{ type: 'string' }, { type: 'null' }], description: '修改时间，本机本地 ISO-8601（请求 modified 列时出现）。' },
								accessed: { oneOf: [{ type: 'string' }, { type: 'null' }], description: '访问时间，本机本地 ISO-8601（请求 accessed 列时出现）。' },
							},
						},
					},
				},
			},
			render: (_args, value) => [{ type: 'text', text: formatResult(value) }],
		},
		presentCall: (args) => ({
			card: 'generic',
			title: `Search Everything: ${args.query}`,
			kind: 'search',
		}),
		async execute(args, exec) {
			const rawQuery = args.query.trim();
			if (rawQuery === '') throw new Error(messages.emptyQuery);
			const dupe = findDupe(rawQuery);
			if (dupe !== null) throw new Error(dupeMessage(dupe, language));
			if (rawQuery.startsWith('-')) throw new Error(messages.dashQuery);
			const requested = args.offset ?? 0;
			if (!Number.isInteger(requested) || requested < 0) throw new Error(messages.badOffset);
			const sort = args.sort ?? null;
			const order = args.order ?? null;
			if (sort === null && order !== null) throw new Error(messages.orderWithoutSort);
			const type = args.type ?? 'all';
			const style = args.style ?? 'posix';
			const requestedColumns = args.columns ?? DEFAULT_COLUMNS;
			for (const column of requestedColumns) {
				if (!SEARCH_COLUMNS.includes(column)) throw new Error(messages.badColumn(column));
			}
			const columns = normalizeColumns(requestedColumns);
			const windowSize = readWindowSize(config);
			const timeoutMs = readTimeoutMs(config);
			const executable = readExecutable(config);
			const cwd = exec.agent?.session.header.cwd ?? '';

			// A wedged Everything queue would make every call wait out its whole budget;
			// after two timeouts in a row the guard reports the condition immediately.
			const stalled = stallRemaining(stall, Date.now());
			if (stalled > 0) throw new Error(messages.stalled(Math.ceil(stalled / 1000)));

			// The diagnosis runs before the query is split, so a quoted path is still
			// one token here and can be moved into an es.exe switch.
			const everythingVersion = await readEverythingVersion(ctx, executable, cwd, language);
			const diagnosis = diagnoseQuery(rawQuery, { language, everythingVersion });
			const query = diagnosis.query;
			const switches = diagnosis.switches;
			const notes = [...diagnosis.notes];
			const narrowed = /(^|\s)(path|parent):/i.test(query) || switches.includes('-path') || switches.includes('-parent');
			if (switches.some((item) => /^\/a/i.test(item)) && !narrowed) notes.push(messages.attributesSlow);
			if (/\b(content|md5|sha1|sha256|crc32|crc64):/i.test(query)) notes.push(messages.contentSlow);

			// The effective budget belongs to the call, not to the registration: the
			// settings page edits `timeoutMs` live, so every search gets its own deadline.
			const deadline = AbortSignal.timeout(timeoutMs);
			const signal = AbortSignal.any([exec.signal, deadline]);
			try {
				const total = await readTotal(ctx, executable, query, { sort, order, type, switches }, cwd, signal, language);
				const offset = windowOffset(requested, total);
				if (offset >= total) {
					stall = clearStall();
					return searchResult({ total, offset, rows: [], notes });
				}

				let stdout;
				try {
					stdout = await runEs(ctx, executable, buildSearchArgv(query, { sort, order, type, offset, limit: windowSize, columns, switches }), cwd, signal, language);
				} catch (error) {
					if (error.exitCode === 4) throw new Error(messages.oldEsExe(error.message));
					throw error;
				}
				let rows;
				try {
					rows = parseRows(stdout, style, columns);
				} catch (error) {
					throw new Error(messages.rowsUnparsable(error.message));
				}
				const result = searchResult({ total, offset, rows, notes });
				stall = clearStall();
				return result;
			} catch (error) {
				if (deadline.aborted && !exec.signal.aborted) {
					stall = recordStallTimeout(stall, Date.now());
					throw new Error(messages.timedOut(timeoutMs));
				}
				throw error;
			}
		},
	}));
}

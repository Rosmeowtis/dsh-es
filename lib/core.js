/**
 * Pure es.exe plumbing for the dsh-es plugin: argv assembly, result/count
 * parsing, path styling, windowing, and the localized text the tool returns.
 * No harness imports live here, so `npm test` can exercise all of it
 * without a profile install.
 * @module dsh-es/core
 */

/** Default rows per window; the settings page's `windowSize` overrides it (1-1000). */
export const WINDOW_SIZE = 100;

/** Every field es.exe documents for `-sort`. */
export const SORT_FIELDS = [
	'name',
	'path',
	'size',
	'extension',
	'date-created',
	'date-modified',
	'date-accessed',
	'attributes',
	'file-list-file-name',
	'run-count',
	'date-recently-changed',
	'date-run',
];

/**
 * Every value `order` accepts: the direction suffix carried by the field name
 * (`-sort name-descending`). Omitted order means es.exe's own default.
 */
export const SORT_ORDERS = ['ascending', 'descending'];

/**
 * Everything's dupe operators, case-insensitively: `dupe:`, `dupe-from:`, and
 * any other `dupe-…:` variant. `dupefoo:` is deliberately not a match — the
 * colon must follow the operator itself or one dashed suffix.
 */
const DUPE_OPERATOR = /\bdupe(?:-[a-z-]+)?:/i;

/** A token es.exe would read as a switch rather than as search text. */
const SWITCH_LIKE = /^[-/]/;

/** `\\?\UNC\server\share` / `\\?\C:\`: the extended-length prefixes es.exe may print. */
const EXTENDED_UNC = /^\\\\\?\\UNC\\/i;
const EXTENDED_PATH = /^\\\\\?\\/;

/** A styled drive path still starts with its letter, whatever the style. */
const DRIVE = /^([A-Za-z]):/;

/**
 * Whether a query asks for Everything's dupe matching, which this plugin
 * refuses: it compares size and hash across the whole index.
 * @param query - the model-supplied query.
 * @returns the offending operator text (`dupe:`, `dupe-from:`, …) or null.
 */
export function findDupe(query) {
	const found = DUPE_OPERATOR.exec(String(query ?? ''));
	return found === null ? null : found[0];
}

/**
 * Split a query into one es.exe argument per whitespace-separated token.
 *
 * es.exe joins its non-switch arguments into one Everything search string, but
 * it re-quotes every argument that contains a space. Handing it the whole query
 * as a single argument therefore makes Everything read `ext:jpg size:>1mb` as
 * the literal phrase `"ext:jpg size:>1mb"`, and every operator/AND term in it
 * stops working (count 0, no results). One token per argument keeps Everything's
 * own parsing in charge; a quoted phrase survives because its quote characters
 * ride along inside the split tokens.
 * @param query - Everything query syntax text.
 * @returns the search arguments, in query order.
 */
export function splitQuery(query) {
	return String(query ?? '')
		.split(/\s+/)
		.filter((token) => token !== '')
		.map((token) => (SWITCH_LIKE.test(token) ? `"${token}"` : token));
}

/**
 * The filesystem switch for one `type`; `all` (and any unknown value) means no
 * switch at all.
 * @param type - `all`, `folder`, or `file`.
 * @returns `/ad`, `/a-d`, or null.
 */
function typeSwitch(type) {
	return type === 'folder' ? '/ad' : type === 'file' ? '/a-d' : null;
}

/**
 * The `-sort` value for one field and direction: `name-descending`. Order is
 * optional, and an absent order leaves es.exe's default direction in place.
 * @param sort - an es.exe sort field, or null/undefined for index order.
 * @param order - `ascending`, `descending`, or null/undefined for the default.
 * @returns the sort value, or null when sorting is off.
 */
function sortSwitch(sort, order) {
	if (sort === null || sort === undefined) return null;
	return order === null || order === undefined ? sort : `${sort}-${order}`;
}

/**
 * Append the optional type and sort switches, in that order.
 * @param argv - the argv being assembled.
 * @param sort - an es.exe sort field, or null/undefined for index order.
 * @param order - `ascending`, `descending`, or null/undefined for the default.
 * @param type - `all`, `folder`, or `file`.
 */
function appendFilters(argv, sort, order, type) {
	const attribute = typeSwitch(type);
	if (attribute !== null) argv.push(attribute);
	const sorted = sortSwitch(sort, order);
	if (sorted !== null) argv.push('-sort', sorted);
}

/**
 * Build the es.exe argv for one window of results. es.exe only returns the
 * first `offset + limit` rows; the plugin drops the leading `offset` rows and
 * keeps the rest, because es.exe's own offset switches belong to its viewer,
 * not to a search result stream.
 *
 * Every value is its own argv element and no shell layer exists, so nothing is
 * quoted or interpolated.
 * @param query - Everything query syntax text.
 * @param options - window selection and filters.
 * @returns the argv after the executable.
 */
export function buildSearchArgv(query, options = {}) {
	const { sort, order, type, offset = 0, limit = WINDOW_SIZE } = options;
	const argv = ['-n', String(offset + limit)];
	appendFilters(argv, sort, order, type);
	argv.push(...splitQuery(query));
	return argv;
}

/**
 * Build the es.exe argv for one total count. `-n`/`-o` are absent because the
 * count must cover every match, not the requested page.
 * @param query - Everything query syntax text.
 * @param options - the same filters as the search, minus paging.
 * @returns the argv after the executable.
 */
export function buildCountArgv(query, options = {}) {
	const { sort, order, type } = options;
	const argv = [];
	appendFilters(argv, sort, order, type);
	argv.push('-get-result-count', ...splitQuery(query));
	return argv;
}

/**
 * es.exe `-get-result-count` stdout → the total. Anything but a non-negative
 * integer is an upstream failure, so the raw first line is carried into the
 * message instead of a misleading zero.
 * @param text - the complete raw stdout.
 * @returns the result count.
 */
export function parseCount(text) {
	const lines = String(text).split('\n');
	const raw = lines.find((line) => line.trim() !== '') ?? lines[0] ?? '';
	const cleaned = raw.replace(/^\uFEFF/, '').trim();
	if (/^\d+$/.test(cleaned)) return Number(cleaned);
	throw new Error(`es.exe returned an unparsable result count: ${raw.trim()}`);
}

/**
 * Windows path → the display style this plugin returns: forward slashes
 * everywhere, so no path ever carries a backslash through a tool-call escape
 * layer. `\\?\` prefixes are dropped, and a UNC share stays `//server/share`
 * in every style because MSYS and WSL accept that form as-is.
 * @param rawPath - one path as es.exe printed it.
 * @param style - `posix`, `msys`, or `wsl`.
 * @returns the display path.
 */
export function formatPath(rawPath, style) {
	const posix = String(rawPath).replace(EXTENDED_UNC, '\\\\').replace(EXTENDED_PATH, '').replace(/\\/g, '/');
	const drive = DRIVE.exec(posix);
	if (drive === null) return posix;
	const letter = drive[1].toLowerCase();
	const rest = posix.slice(2);
	if (style === 'msys') return `/${letter}${rest}`;
	if (style === 'wsl') return `/mnt/${letter}${rest}`;
	return posix;
}

/**
 * es.exe stdout → styled paths. One path per line, CRLF-terminated and UTF-8;
 * surrounding whitespace is NOT trimmed because a filename may legitimately
 * contain it.
 * @param text - the complete raw stdout.
 * @param style - `posix`, `msys`, or `wsl`.
 * @returns the de-duplicated paths, in the order es.exe printed them.
 */
export function parseResults(text, style = 'posix') {
	const results = [];
	const seen = new Set();
	for (const line of String(text).split('\n')) {
		const trimmed = line.endsWith('\r') ? line.slice(0, -1) : line;
		if (trimmed === '') continue;
		const path = formatPath(trimmed.startsWith('\uFEFF') ? trimmed.slice(1) : trimmed, style);
		if (seen.has(path)) continue;
		seen.add(path);
		results.push(path);
	}
	return results;
}

/**
 * Clamp a requested 0-based offset onto the result list, so a caller can ask
 * for item 999 of a 10-item result and get an empty window at the end rather
 * than a negative or repeated one.
 * @param offset - the requested 0-based offset.
 * @param total - the total match count from `-get-result-count`.
 * @returns the resolved offset, never past `total`.
 */
export function windowOffset(offset, total) {
	const wanted = Number.isInteger(offset) && offset > 0 ? offset : 0;
	return Math.min(wanted, Math.max(0, total));
}

/**
 * Cut one window out of the leading rows es.exe returned (`-n offset + size`).
 * This is where the offset is applied: the argument list never asks es.exe to
 * skip rows itself.
 * @param results - styled paths in es.exe order, starting at result 0.
 * @param offset - the resolved 0-based offset.
 * @param windowSize - maximum paths in the window.
 * @returns the window, at most `windowSize` paths.
 */
export function sliceWindow(results, offset, windowSize) {
	return results.slice(offset, offset + windowSize);
}

/**
 * The canonical value handed back to the session: the match total, the size and
 * position of this window, and the paths in it. `offset` is the 0-based index
 * of the first path in the complete result list, so `offset + count` is where
 * the next window starts.
 * @param total - every match es.exe counted.
 * @param offset - the resolved 0-based offset of this window.
 * @param results - the styled paths in this window.
 * @returns the structured tool output.
 */
export function searchResult({ total, offset, results }) {
	return { total, count: results.length, offset, paths: results };
}

/**
 * Pick the message language from a locale tag.
 * @param locale - a BCP 47 tag such as `zh-CN` or `en-US`.
 * @returns `zh` or `en`.
 */
export function languageFromLocale(locale) {
	return String(locale ?? '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

/**
 * The refusal shown when the query uses a dupe operator.
 * @param operator - the operator text, such as `dupe-from:`.
 * @param language - `zh` or `en`.
 * @returns the one-line message.
 */
export function dupeMessage(operator, language) {
	return language === 'zh'
		? `本工具不支持 dupe 相关功能（${operator} 会对全量文件做尺寸/哈希比对，耗时极长）。`
		: `dsh-es does not support the ${operator} operator: it compares size and hash across the whole index and is far too slow.`;
}

/** es.exe's way of saying it cannot reach a running Everything. */
const NOT_RUNNING = /not running|ipc window|error 8/i;

/**
 * es.exe's failure, localized to one line. `exitCode` is null when the process
 * died from a signal, in which case the message names the signal rather than
 * printing `null`; an empty `detail` drops the trailing colon instead of
 * leaving it dangling.
 * @param exitCode - the numeric exit code, or null for a signalled process.
 * @param detail - the first line es.exe printed, possibly empty.
 * @param language - `zh` or `en`.
 * @returns the one-line error message.
 */
export function esErrorText(exitCode, detail, language) {
	const problem = String(detail ?? '').trim();
	const code = exitCode ?? 'signal';
	if (NOT_RUNNING.test(problem)) {
		return language === 'zh'
			? `Everything 索引未运行：请先启动 Everything 再重试（es.exe 退出码 ${code}）。`
			: `Everything is not running. Start Everything, then search again (es.exe exit ${code}).`;
	}
	if (language === 'zh') return `es.exe 执行失败（退出码 ${code}）${problem === '' ? '' : `：${problem}`}`;
	return `es.exe failed (exit ${code})${problem === '' ? '' : `: ${problem}`}`;
}

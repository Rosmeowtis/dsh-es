/**
 * Pure es.exe plumbing for the dsh-es plugin: argv assembly, result/count
 * parsing, path styling, row shaping, windowing, and the localized text the tool
 * returns. No harness imports live here, so `npm test` can exercise all of it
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
 * The columns `columns` accepts. `path` is always returned; every other name
 * adds one display switch to the es.exe argument list and one field to each row.
 */
export const SEARCH_COLUMNS = ['path', 'dir', 'size', 'created', 'modified', 'accessed'];

/**
 * What `columns` means when the caller says nothing: the path alone. Metadata
 * costs tokens per row, and most searches only need the name.
 */
export const DEFAULT_COLUMNS = ['path'];

/** Characters a literal filename must escape before it is handed to `-r`. */
const REGEX_SPECIAL = /[\\^$.*+?()[\]{}|]/g;

/**
 * Escape every regex metacharacter so literal text can be handed to es.exe's
 * `-r` switch and match only itself. A filename with a space cannot be carried
 * as a query term at all, so this is how such a name is searched exactly.
 * @param text - the literal text.
 * @returns the escaped pattern body.
 */
export function escapeRegex(text) {
	return String(text ?? '').replace(REGEX_SPECIAL, '\\$&');
}

/**
 * Everything version → the syntax family the diagnosis adapts for. Only the
 * 1.5 boundary matters: 1.5 added `whole:`, `location:`, `empty:` and the rest,
 * all of which an older es.exe ignores without an error.
 * @param text - the output of `es.exe -get-everything-version`, or anything else.
 * @returns `1.4`, `1.5`, or `unknown` when the probe could not be read.
 */
export function parseEverythingVersion(text) {
	const match = /(\d+)\.(\d+)/.exec(String(text ?? ''));
	if (match === null) return 'unknown';
	const major = Number(match[1]);
	const minor = Number(match[2]);
	if (major > 1 || (major === 1 && minor >= 5)) return '1.5';
	return '1.4';
}

/** Consecutive per-call timeouts that mean the Everything IPC queue is wedged. */
export const STALL_LIMIT = 2;
/** How long a wedged queue is reported fast instead of retried for the full budget. */
export const STALL_HOLD_MS = 60_000;

/**
 * Fold one per-call timeout into the stall guard.
 *
 * A wedged Everything IPC queue does not fail fast: every call waits out its
 * whole budget. Two in a row is the signal, and the guard then turns the next
 * calls into one immediate, actionable error instead of minutes of waiting.
 * @param guard - the previous guard state (consecutive count and blockedUntil).
 * @param now - the current wall clock in milliseconds.
 * @returns the updated guard state.
 */
export function recordStallTimeout(guard, now) {
	const consecutive = (guard?.consecutive ?? 0) + 1;
	if (consecutive < STALL_LIMIT) return { consecutive, blockedUntil: guard?.blockedUntil ?? 0 };
	return { consecutive, blockedUntil: now + STALL_HOLD_MS };
}

/** @returns the guard state after a completed call, wedged or not. */
export function clearStall() {
	return { consecutive: 0, blockedUntil: 0 };
}

/**
 * How long the guard still blocks fast-failing calls.
 * @param guard - the guard state.
 * @param now - the current wall clock in milliseconds.
 * @returns milliseconds remaining, or 0 when calls may run.
 */
export function stallRemaining(guard, now) {
	const until = guard?.blockedUntil ?? 0;
	return until > now ? until - now : 0;
}

/**
 * Split a query into tokens while keeping a double-quoted phrase together, so
 * a quoted path stays intact long enough for `diagnoseQuery` to move it into an
 * es.exe switch. `splitQuery` runs afterwards, on the rewritten text.
 * @param query - Everything query syntax text.
 * @returns the tokens, quote characters included.
 */
export function tokenizeQuery(query) {
	const tokens = [];
	let current = '';
	let quoted = false;
	for (const character of String(query ?? '')) {
		if (character === '"') {
			quoted = !quoted;
			current += character;
			continue;
		}
		if (!quoted && /\s/.test(character)) {
			if (current !== '') tokens.push(current);
			current = '';
			continue;
		}
		current += character;
	}
	if (current !== '') tokens.push(current);
	return tokens;
}

/** Tool column name → the es.exe display switch that emits it (`path` needs none). */
const COLUMN_SWITCH = {
	dir: '-attributes',
	size: '-size',
	created: '-date-created',
	modified: '-date-modified',
	accessed: '-date-accessed',
};

/** Tool column name → the key es.exe prints for it in its `-json` layout. */
const COLUMN_JSON_KEY = {
	size: 'size',
	created: 'date_created',
	modified: 'date_modified',
	accessed: 'date_accessed',
};

/** The columns that carry a timestamp, so they all share `-date-format`. */
const DATE_COLUMNS = ['created', 'modified', 'accessed'];

/** Windows `FILE_ATTRIBUTE_DIRECTORY`: the bit Everything reports for folders. */
const DIRECTORY_ATTRIBUTE = 0x10;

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
 * Normalize a caller's column selection: `path` first and always present,
 * duplicates dropped, unknown names ignored (the tool's parameter enum already
 * rejects those before execution).
 * @param columns - the requested column names, in any order.
 * @returns the normalized selection, starting with `path`.
 */
export function normalizeColumns(columns) {
	const requested = Array.isArray(columns) ? columns : [];
	const normalized = ['path'];
	for (const column of requested) {
		if (column === 'path' || !SEARCH_COLUMNS.includes(column) || normalized.includes(column)) continue;
		normalized.push(column);
	}
	return normalized;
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
 * Build the es.exe argv for one window of results.
 *
 * Paging uses es.exe's own viewport switches, so the process returns exactly the
 * requested window: a deep page costs the same as the first one instead of
 * pulling `offset + limit` rows through the 1 MiB stdout cap, and the plugin
 * never slices a prefix itself.
 *
 * The path column needs both `-name` and `-path-column`: es.exe prints the
 * parent directory and the name separately, and `parseRows` joins them.
 *
 * Every value is its own argv element and no shell layer exists, so nothing is
 * quoted or interpolated.
 * @param query - Everything query syntax text.
 * @param options - window selection, filters, and the columns to emit.
 * @returns the argv after the executable.
 */
export function buildSearchArgv(query, options = {}) {
	const { sort, order, type, offset = 0, limit = WINDOW_SIZE, columns = DEFAULT_COLUMNS, switches = [] } = options;
	const requested = normalizeColumns(columns);
	const argv = ['-viewport-offset', String(offset), '-viewport-count', String(limit)];
	appendFilters(argv, sort, order, type);
	argv.push(...switches);
	argv.push('-name', '-path-column');
	for (const column of requested) {
		const display = COLUMN_SWITCH[column];
		if (display !== undefined) argv.push(display);
	}
	// Bytes, not a human-formatted string; ISO-8601, not the user's locale.
	if (requested.includes('size')) argv.push('-size-format', '1');
	if (requested.some((column) => DATE_COLUMNS.includes(column))) argv.push('-date-format', '1');
	argv.push('-json', ...splitQuery(query));
	return argv;
}

/**
 * Build the es.exe argv for one total count. Viewport and display switches are
 * absent because the count must cover every match, not the requested window.
 * @param query - Everything query syntax text.
 * @param options - the same filters as the search, minus paging.
 * @returns the argv after the executable.
 */
export function buildCountArgv(query, options = {}) {
	const { sort, order, type, switches = [] } = options;
	const argv = [...switches];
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
 * Rebuild the full path from the two pieces es.exe's `-json` layout prints:
 * `path` is the parent directory without a trailing separator (`D:` at a drive
 * root), `name` is the leaf.
 * @param parent - the parent directory es.exe printed.
 * @param name - the file or folder name es.exe printed.
 * @returns the joined Windows path.
 */
function joinPath(parent, name) {
	const directory = typeof parent === 'string' ? parent : '';
	const leaf = typeof name === 'string' ? name : '';
	if (directory === '') return leaf;
	if (leaf === '') return directory;
	return /[\\/]$/.test(directory) ? `${directory}${leaf}` : `${directory}\\${leaf}`;
}

/**
 * Everything's attributes bitmask → the folder flag. A missing or malformed
 * value is not a folder: the flag only claims what the index reported.
 * @param attributes - the numeric `attributes` field es.exe printed.
 * @returns whether the row is a folder.
 */
function isDirectory(attributes) {
	return typeof attributes === 'number' && Number.isFinite(attributes) && (attributes & DIRECTORY_ATTRIBUTE) !== 0;
}

/** A finite number, or null for everything the index could not report. */
function numberOrNull(value) {
	return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** A string, or null for everything the index could not report. */
function stringOrNull(value) {
	return typeof value === 'string' ? value : null;
}

/**
 * es.exe `-json` stdout → one row per hit, in es.exe order.
 *
 * The payload is a JSON array printed across lines (`[{…},\n{…}]`), or nothing
 * at all when the query matched no file. Each row carries the requested columns
 * only, in the canonical order `path`, `dir`, `size`, `created`, `modified`,
 * `accessed`; a column the index could not fill is null rather than missing.
 * @param text - the complete raw stdout.
 * @param style - `posix`, `msys`, or `wsl`.
 * @param columns - the requested columns (normalized by `normalizeColumns`).
 * @returns the de-duplicated rows, in the order es.exe printed them.
 */
export function parseRows(text, style, columns = DEFAULT_COLUMNS) {
	const requested = normalizeColumns(columns);
	const raw = String(text ?? '').replace(/^\uFEFF/, '').trim();
	if (raw === '') return [];
	let entries;
	try {
		entries = JSON.parse(raw);
	} catch (error) {
		throw new Error(`es.exe returned an unparsable column payload: ${error.message}`);
	}
	if (!Array.isArray(entries)) throw new Error('es.exe returned a column payload that is not an array');
	const rows = [];
	const seen = new Set();
	for (const entry of entries) {
		if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
		const path = formatPath(joinPath(entry.path, entry.name), style);
		if (path === '' || seen.has(path)) continue;
		seen.add(path);
		const row = { path };
		for (const column of requested) {
			if (column === 'path') continue;
			if (column === 'dir') {
				row.dir = isDirectory(entry.attributes);
				continue;
			}
			const value = entry[COLUMN_JSON_KEY[column]];
			row[column] = column === 'size' ? numberOrNull(value) : stringOrNull(value);
		}
		rows.push(row);
	}
	return rows;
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
 * The canonical value handed back to the session: the match total, the size and
 * position of this window, and its rows. `offset` is the 0-based index of the
 * first row in the complete result list, so `offset + count` is where the next
 * window starts.
 * @param total - every match es.exe counted.
 * @param offset - the resolved 0-based offset of this window.
 * @param rows - the rows in this window.
 * @returns the structured tool output.
 */
export function searchResult({ total, offset, rows, notes }) {
	const result = { total, count: rows.length, offset, rows };
	if (Array.isArray(notes) && notes.length > 0) result.notes = notes;
	return result;
}

/**
 * The model-facing text for one result: valid JSON, the envelope on one line and
 * one row per line. One row per line keeps a hundred-row window readable while
 * staying close to the compact encoding in tokens (pretty-printing the same
 * payload costs about 12% more).
 * @param result - the value `searchResult` produced.
 * @returns the rendered JSON text.
 */
export function formatResult(result) {
	const { total, count, offset, rows, notes } = result;
	const envelope = JSON.stringify({ total, count, offset }).slice(0, -1);
	// Notes only exist when the diagnosis changed or flagged something, so the
	// common result keeps exactly the shape it always had.
	const extra = Array.isArray(notes) && notes.length > 0 ? `,"notes":${JSON.stringify(notes)}` : '';
	if (rows.length === 0) return `${envelope}${extra},"rows":[]}`;
	const body = rows.map((row) => JSON.stringify(row)).join(',\n  ');
	return `${envelope}${extra},"rows":[\n  ${body}\n]}`;
}

/**
 * Query functions that only a newer Everything understands. An older es.exe
 * does not reject them: it reads them as literal text and the query quietly
 * returns nothing, which is the failure mode the diagnosis exists for.
 */
const NEWER_ONLY_FUNCTIONS = new Set([
	'empty',
	'exists',
	'file-exists',
	'folder-exists',
	'child-count',
	'child-file-count',
	'child-folder-count',
	'parent-count',
	'depth',
	'descendant',
	'descendant-file',
	'descendant-folder',
	'descendant-count',
	'descendant-file-count',
	'descendant-folder-count',
	'sibling',
	'sibling-file',
	'sibling-folder',
	'pinyin',
	'py',
	'pinyin-jian',
	'pyj',
	'pinyin-quan',
	'pyq',
	'soundex',
	'to-string',
	'to-integer',
	'to-number',
	'wildcards',
	'no-wildcards',
	'star-all',
	'all-strings',
	'multi-string',
]);

/** A query token shaped like `function:value`; the name is checked against the tables. */
const FUNCTION_TOKEN = /^([A-Za-z][A-Za-z0-9-]*):([\s\S]*)$/;

/** The short explanations a diagnosis carries back to the session. */
const DIAGNOSIS_TEXT = {
	zh: {
		pathRewrite: 'location:/ancestor: 并非所有 Everything 版本都支持，已按 path: 处理（匹配完整路径）。',
		nameRewrite: 'name: 并非所有版本都支持；普通词本身按文件名匹配，已去掉该前缀。',
		wholeRewrite: '已把 whole:/whole-filename: 改写为 wfn:（整名匹配）。',
		prefixRewrite: '已把 start-with:/prefix: 改写为通配前缀（如 report*）。',
		suffixRewrite: '已把 end-with:/suffix: 改写为通配后缀（如 *report）。',
		attributesSwitch: '文件属性已改走 es.exe 的 /a 开关（在 query 里写 attributes: 既慢又可能被忽略）。',
		quotedPathSwitch: '含空格的 path:"…" 已转成 -path 开关：查询文本里的引号经 es.exe 传参会变成字面字符。',
		quotedParentSwitch: '含空格的 parent:"…" 已转成 -parent 开关（斜杠已归一为反斜杠）。',
		quoteStripped: '查询文本里的引号不会被当作引号解析，已去掉。',
		oneSwitch: '同一次查询只能用一次 -path/-parent：第二个含空格目录已改成 * 通配，括号等符号可能需要手工处理。',
		negatedSpaced: '排除含空格的目录没有等价的开关：已改成 * 通配，括号等符号可能需要手工处理。',
		phrase: '短语里的空格已改成 * 通配（引号在 es.exe 传参层不生效）。',
		newerOnly: (name) => `${name}: 在较旧的 Everything 上会被静默忽略（结果可能为 0 或全量），请改用 path:/parent:/ext: 组合，或升级 Everything。`,
		regexStar: 'regex*: 在较旧的 Everything 上不可用，已按原样保留。',
	},
	en: {
		pathRewrite: 'location:/ancestor: is not supported by every Everything version; treated as path: (full-path match).',
		nameRewrite: 'name: is not supported by every version; a plain term already matches the name, so the prefix was dropped.',
		wholeRewrite: 'whole:/whole-filename: was rewritten to wfn: (whole-filename match).',
		prefixRewrite: 'start-with:/prefix: was rewritten to a wildcard prefix (e.g. report*).',
		suffixRewrite: 'end-with:/suffix: was rewritten to a wildcard suffix (e.g. *report).',
		attributesSwitch: 'The attribute filter moved to the es.exe /a switch (attributes: in the query is slow and may be ignored).',
		quotedPathSwitch: 'The spaced path:"…" became the -path switch: quote characters reach Everything literally through es.exe argument passing.',
		quotedParentSwitch: 'The spaced parent:"…" became the -parent switch (slashes normalised to backslashes).',
		quoteStripped: 'Quote characters are not read as quoting here and were removed.',
		oneSwitch: 'Only one -path/-parent can be used per query; the second spaced path fell back to * wildcards, so symbols such as brackets may still need manual handling.',
		negatedSpaced: 'A spaced directory cannot be excluded with an es.exe switch; it fell back to * wildcards, so symbols such as brackets may still need manual handling.',
		phrase: 'Spaces in the phrase became * wildcards (quotes do not survive es.exe argument passing).',
		newerOnly: (name) => `${name}: an older Everything silently ignores this (results may be 0 or the whole index); use path:/parent:/ext: combinations, or upgrade Everything.`,
		regexStar: 'regex*: is unavailable on an older Everything; the token was left as written.',
	},
};

/**
 * Turn a model-written query into one es.exe can actually carry, and explain
 * what changed.
 *
 * Three failure classes are handled here, all verified against es.exe:
 * quote characters become literal search text, a spaced `path:` value is split
 * by es.exe's argument parser, and functions of newer Everything versions are
 * read as literal text (returning nothing). Values that cannot be expressed
 * are rewritten to the nearest equivalent; whatever changes is reported
 * through `notes` so the session can see it instead of trusting a silent 0.
 *
 * @param query - the query text exactly as the caller wrote it.
 * @param options - `language` for the notes, `everythingVersion` to decide
 * whether the newer-only warning applies at all.
 * @returns the rewritten query, the switches extracted from it, and the notes.
 */
export function diagnoseQuery(query, options = {}) {
	const { language = 'en', everythingVersion = 'unknown' } = options;
	const text = DIAGNOSIS_TEXT[language];
	const notes = [];
	const switches = [];
	const tokens = [];
	let usedPath = false;
	let usedParent = false;
	let usedRegex = false;
	const note = (message) => {
		if (typeof message === 'string' && message !== '' && !notes.includes(message)) notes.push(message);
	};

	for (const raw of tokenizeQuery(query)) {
		let token = raw;
		let negated = false;
		if (token.length > 1 && token.startsWith('!')) {
			negated = true;
			token = token.slice(1);
		}
		const bang = negated ? '!' : '';

		if (token.startsWith('regex*:')) {
			tokens.push(bang + token);
			if (everythingVersion === '1.4') note(text.regexStar);
			continue;
		}

		const match = FUNCTION_TOKEN.exec(token);
		const name = match === null ? null : match[1].toLowerCase();
		const rest = match === null ? token : match[2];
		const quoted = rest.length >= 2 && rest.startsWith('"') && rest.endsWith('"');
		const inner = quoted ? rest.slice(1, -1) : rest;
		const spaced = /\s/.test(inner);

		if (name === 'path' || name === 'location' || name === 'ancestor') {
			if (name !== 'path') note(text.pathRewrite);
			if (quoted && spaced && !negated && !usedPath) {
				switches.push('-path', inner);
				usedPath = true;
				note(text.quotedPathSwitch);
				continue;
			}
			if (quoted && spaced) {
				tokens.push(`${bang}path:${inner.replace(/\s+/g, '*')}`);
				note(negated ? text.negatedSpaced : text.oneSwitch);
				continue;
			}
			// A quote around a space-free value changes nothing: strip it silently so a
			// habitually quoted path does not spend a note on every call.
			if (!quoted && rest.includes('"')) note(text.quoteStripped);
			tokens.push(`${bang}path:${inner.replace(/"/g, '')}`);
			continue;
		}

		if (name === 'parent') {
			if (quoted && spaced && !negated && !usedParent) {
				switches.push('-parent', inner.replace(/\//g, '\\'));
				usedParent = true;
				note(text.quotedParentSwitch);
				continue;
			}
			if (quoted && spaced) {
				tokens.push(`${bang}parent:${inner.replace(/\s+/g, '*')}`);
				note(negated ? text.negatedSpaced : text.oneSwitch);
				continue;
			}
			if (!quoted && rest.includes('"')) note(text.quoteStripped);
			tokens.push(`${bang}parent:${inner.replace(/"/g, '')}`);
			continue;
		}

		if (name === 'name') {
			note(text.nameRewrite);
			tokens.push(bang + (spaced ? inner.replace(/\s+/g, '*') : inner));
			if (spaced) note(text.phrase);
			continue;
		}

		if (name === 'whole' || name === 'whole-filename' || name === 'wfn') {
			if (name !== 'wfn') note(text.wholeRewrite);
			if (spaced && !negated && !usedRegex) {
				switches.push('-r', `^${escapeRegex(inner)}$`);
				usedRegex = true;
				continue;
			}
			if (spaced) {
				tokens.push(`${bang}wfn:${inner.replace(/\s+/g, '*')}`);
				note(text.oneSwitch);
				continue;
			}
			if (!quoted && rest.includes('"')) note(text.quoteStripped);
			tokens.push(`${bang}wfn:${inner.replace(/"/g, '')}`);
			continue;
		}

		if (name === 'start-with' || name === 'prefix') {
			note(text.prefixRewrite);
			tokens.push(`${bang}${inner.replace(/\s+/g, '*')}*`);
			continue;
		}

		if (name === 'end-with' || name === 'suffix') {
			note(text.suffixRewrite);
			tokens.push(`${bang}*${inner.replace(/\s+/g, '*')}`);
			continue;
		}

		if (name === 'attributes' || name === 'attrib' || name === 'attr') {
			const flags = inner.toUpperCase();
			note(text.attributesSwitch);
			if (/^[A-Z]+$/.test(flags)) {
				switches.push(`/a${negated ? '-' : ''}${flags}`);
				continue;
			}
			tokens.push(bang + token);
			continue;
		}

		if (name !== null && NEWER_ONLY_FUNCTIONS.has(name)) {
			tokens.push(bang + token);
			if (everythingVersion === '1.4') note(text.newerOnly(match[1]));
			continue;
		}

		if (quoted) {
			note(text.quoteStripped);
			tokens.push(bang + (name === null ? inner : `${match[1]}:${inner}`));
			continue;
		}
		if (token.includes('"')) {
			note(text.quoteStripped);
			tokens.push(bang + token.replace(/"/g, ''));
			continue;
		}
		tokens.push(bang + token);
	}

	return { query: tokens.join(' '), switches, notes };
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
		? `本工具不支持 dupe 相关功能（${operator} 会对全量文件做尺寸/哈希比对，耗时极长）。需要找重名文件时，改用 sort=name 翻页读出名称自行分组，或用 pwsh 的 Group-Object。`
		: `dsh-es does not support the ${operator} operator: it compares size and hash across the whole index and is far too slow. To find duplicate names, page through sort=name and group the names, or use pwsh Group-Object.`;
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

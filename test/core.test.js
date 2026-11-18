/**
 * Runnable check for dsh-es: pure argv/parse/style/window logic, plus one live
 * es.exe round trip that skips itself when Everything or es.exe is unavailable.
 * `npm test` (Node's test runner over the test directory).
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
	WINDOW_SIZE,
	SORT_FIELDS,
	SORT_ORDERS,
	SEARCH_COLUMNS,
	DEFAULT_COLUMNS,
	buildCountArgv,
	buildSearchArgv,
	diagnoseQuery,
	dupeMessage,
	escapeRegex,
	esErrorText,
	findDupe,
	formatPath,
	formatResult,
	languageFromLocale,
	normalizeColumns,
	parseCount,
	parseEverythingVersion,
	parseRows,
	clearStall,
	recordStallTimeout,
	searchResult,
	splitQuery,
	stallRemaining,
	STALL_HOLD_MS,
	tokenizeQuery,
	windowOffset,
} from '../lib/core.js';

test('sort vocabulary stays two orthogonal lists instead of a cross product', () => {
	assert.equal(SORT_FIELDS.length, 12);
	assert.equal(new Set(SORT_FIELDS).size, 12);
	assert.deepEqual(SORT_ORDERS, ['ascending', 'descending']);
	assert.equal(WINDOW_SIZE, 100);
});

test('column vocabulary keeps path mandatory and defaults to it alone', () => {
	assert.deepEqual(SEARCH_COLUMNS, ['path', 'dir', 'size', 'created', 'modified', 'accessed']);
	assert.deepEqual(DEFAULT_COLUMNS, ['path']);
	assert.equal(normalizeColumns(undefined)[0], 'path');
});

test('normalizeColumns puts path first, dedupes, and ignores unknown names', () => {
	assert.deepEqual(normalizeColumns(['size', 'path', 'size']), ['path', 'size']);
	assert.deepEqual(normalizeColumns(['modified', 'dir']), ['path', 'modified', 'dir']);
	assert.deepEqual(normalizeColumns([]), ['path']);
	assert.deepEqual(normalizeColumns(undefined), ['path']);
	assert.deepEqual(normalizeColumns('size'), ['path']);
	// The parameter enum rejects these before execution; the normalizer only
	// refuses to invent switches for a name it does not know.
	assert.deepEqual(normalizeColumns(['bogus', 'size']), ['path', 'size']);
});

test('findDupe reports the operator and leaves lookalikes alone', () => {
	assert.equal(findDupe('dupe:'), 'dupe:');
	assert.equal(findDupe('report.txt dupe:'), 'dupe:');
	assert.equal(findDupe('DUPE-FROM:C:\\ros'), 'DUPE-FROM:');
	assert.equal(findDupe('dupe-size:1'), 'dupe-size:');
	// Locked in: the colon must follow `dupe` or one dashed suffix, so these are
	// ordinary search text, not a dupe operator. `DUP-FROM:` has no `dupe` in it
	// either, and Everything does not read it as an operator.
	assert.equal(findDupe('DUP-FROM:'), null);
	assert.equal(findDupe('dupefoo:'), null);
	assert.equal(findDupe('xdupe:'), null);
	assert.equal(findDupe('ext:md handbook'), null);
	assert.equal(findDupe(''), null);
});

test('splitQuery gives es.exe one argument per token', () => {
	assert.deepEqual(splitQuery('ext:jpg size:>1mb'), ['ext:jpg', 'size:>1mb']);
	assert.deepEqual(splitQuery('  a\t b \n c  '), ['a', 'b', 'c']);
	assert.deepEqual(splitQuery(''), []);
	assert.deepEqual(splitQuery(undefined), []);
	// A phrase keeps its quote characters, so Everything still sees a phrase.
	assert.deepEqual(splitQuery('"Program Files" ext:txt'), ['"Program', 'Files"', 'ext:txt']);
	// Tokens es.exe would read as switches are quoted, which it documents as the
	// way to escape them.
	assert.deepEqual(splitQuery('foo -bar /ad'), ['foo', '"-bar"', '"/ad"']);
});

test('buildSearchArgv pages with the viewport switches and the requested columns', () => {
	// The default window carries the path column and nothing else: the count is
	// applied by es.exe, so no `-n` prefix is pulled through the plugin.
	assert.deepEqual(
		buildSearchArgv('ext:md handbook', {}),
		['-viewport-offset', '0', '-viewport-count', '100', '-name', '-path-column', '-json', 'ext:md', 'handbook'],
	);
	assert.deepEqual(
		buildSearchArgv('a', { sort: 'size', order: 'descending', type: 'folder', offset: 100, limit: 100 }),
		['-viewport-offset', '100', '-viewport-count', '100', '/ad', '-sort', 'size-descending', '-name', '-path-column', '-json', 'a'],
	);
	// Metadata columns become display switches; byte and ISO-8601 formatting is
	// forced so the values stay machine-readable.
	assert.deepEqual(
		buildSearchArgv('a', { columns: ['size', 'modified'] }),
		['-viewport-offset', '0', '-viewport-count', '100', '-name', '-path-column', '-size', '-date-modified', '-size-format', '1', '-date-format', '1', '-json', 'a'],
	);
	// `dir` needs the attributes column; it must not drag the size/date formats in.
	assert.deepEqual(
		buildSearchArgv('a', { columns: ['dir'] }),
		['-viewport-offset', '0', '-viewport-count', '100', '-name', '-path-column', '-attributes', '-json', 'a'],
	);
	// Duplicates collapse, and the switch order follows the normalized selection.
	assert.deepEqual(
		buildSearchArgv('a', { columns: ['modified', 'path', 'modified', 'size'] }),
		['-viewport-offset', '0', '-viewport-count', '100', '-name', '-path-column', '-date-modified', '-size', '-size-format', '1', '-date-format', '1', '-json', 'a'],
	);
	// No order: es.exe's own default direction, no suffix added.
	assert.deepEqual(
		buildSearchArgv('a', { sort: 'name' }).slice(4, 6),
		['-sort', 'name'],
	);
	// An order without a field sorts nothing, so it adds nothing.
	assert.deepEqual(buildSearchArgv('a', { sort: null, order: 'descending' }), ['-viewport-offset', '0', '-viewport-count', '100', '-name', '-path-column', '-json', 'a']);
	// es.exe's `-o` switches its viewer; a search stream must never carry one.
	assert.ok(!buildSearchArgv('a', { offset: 250, limit: 100 }).includes('-o'));
	assert.ok(!buildSearchArgv('a', { offset: 250, limit: 100 }).includes('-n'));
});

test('buildCountArgv asks for the total with the same filters and no paging', () => {
	assert.deepEqual(
		buildCountArgv('a', { sort: 'size', order: 'descending', type: 'file' }),
		['/a-d', '-sort', 'size-descending', '-get-result-count', 'a'],
	);
	assert.deepEqual(
		buildCountArgv('a', { sort: 'name', type: 'file' }),
		['/a-d', '-sort', 'name', '-get-result-count', 'a'],
	);
	assert.deepEqual(buildCountArgv('a', { sort: null, type: 'all' }), ['-get-result-count', 'a']);
	assert.deepEqual(buildCountArgv('a', {}), ['-get-result-count', 'a']);
});

test('parseCount reads a non-negative integer and rejects anything else', () => {
	assert.equal(parseCount('2987482\r\n'), 2987482);
	assert.equal(parseCount('\uFEFF0\n'), 0);
	assert.equal(parseCount('  42  \n'), 42);
	assert.equal(parseCount('7'), 7);
	assert.throws(() => parseCount('garbage\n'), /unparsable result count: garbage/);
	assert.throws(() => parseCount('-1'), /unparsable result count: -1/);
	assert.throws(() => parseCount(''), /unparsable result count/);
});

test('formatPath renders each style from the same raw path', () => {
	assert.equal(formatPath('D:\\a\\b', 'posix'), 'D:/a/b');
	assert.equal(formatPath('D:\\a\\b', 'msys'), '/d/a/b');
	assert.equal(formatPath('D:\\a\\b', 'wsl'), '/mnt/d/a/b');
	assert.equal(formatPath('D:/already/posix', 'posix'), 'D:/already/posix');
	assert.equal(formatPath('C:\\Users\\me\\最终幻想.zip', 'wsl'), '/mnt/c/Users/me/最终幻想.zip');
	// A drive letter lowercases for msys/wsl, but stays as printed for posix.
	assert.equal(formatPath('d:\\x', 'posix'), 'd:/x');
});

test('formatPath strips extended-length prefixes and keeps UNC in every style', () => {
	assert.equal(formatPath('\\\\?\\C:\\deep\\path', 'posix'), 'C:/deep/path');
	assert.equal(formatPath('\\\\?\\C:\\deep\\path', 'wsl'), '/mnt/c/deep/path');
	assert.equal(formatPath('\\\\?\\UNC\\server\\share\\x', 'posix'), '//server/share/x');
	assert.equal(formatPath('\\\\?\\UNC\\server\\share\\x', 'msys'), '//server/share/x');
	assert.equal(formatPath('\\\\server\\share\\x', 'wsl'), '//server/share/x');
	// Unknown style falls back to posix.
	assert.equal(formatPath('D:\\a\\b', 'bogus'), 'D:/a/b');
});

test('parseRows joins the name onto the parent path and styles it', () => {
	const payload = JSON.stringify([
		{ name: 'b.txt', path: 'D:\\x', size: 12, date_modified: '2026-01-02T03:04:05', attributes: 2080 },
	]);
	assert.deepEqual(parseRows(payload, 'posix', ['path']), [{ path: 'D:/x/b.txt' }]);
	assert.deepEqual(parseRows(payload, 'msys', ['path', 'size', 'modified']), [
		{ path: '/d/x/b.txt', size: 12, modified: '2026-01-02T03:04:05' },
	]);
});

test('parseRows handles a drive root, UNC shares, and the extended-length prefix', () => {
	const payload = JSON.stringify([
		{ name: 'a.txt', path: 'D:' },
		{ name: 'share', path: '\\\\server\\share' },
		{ name: 'deep.txt', path: '\\\\?\\C:\\deep' },
	]);
	assert.deepEqual(
		parseRows(payload, 'posix').map((row) => row.path),
		['D:/a.txt', '//server/share/share', 'C:/deep/deep.txt'],
	);
});

test('parseRows drops BOM, CRLF, blank payloads, and duplicates', () => {
	assert.deepEqual(parseRows('', 'posix'), []);
	assert.deepEqual(parseRows('\uFEFF[{"name":"a","path":"D:\\\\x"}]\r\n', 'posix'), [{ path: 'D:/x/a' }]);
	const duplicated = '[{"name":"a","path":"D:\\\\x"},{"name":"a","path":"D:\\\\x"},{"name":"b","path":"D:\\\\x"}]';
	assert.deepEqual(parseRows(duplicated, 'posix').map((row) => row.path), ['D:/x/a', 'D:/x/b']);
});

test('parseRows nulls metadata the index could not report and reads the folder bit', () => {
	const payload = JSON.stringify([
		{ name: 'folder', path: 'D:\\x', attributes: 2064, size: 0, date_created: null },
		{ name: 'file', path: 'D:\\x', attributes: 2080, size: 7 },
		{ name: 'unknown', path: 'D:\\x' },
	]);
	const rows = parseRows(payload, 'posix', ['dir', 'size', 'created']);
	assert.deepEqual(rows, [
		{ path: 'D:/x/folder', dir: true, size: 0, created: null },
		{ path: 'D:/x/file', dir: false, size: 7, created: null },
		{ path: 'D:/x/unknown', dir: false, size: null, created: null },
	]);
	// Without the columns, the keys do not exist at all.
	assert.deepEqual(parseRows(payload, 'posix', ['path'])[0], { path: 'D:/x/folder' });
});

test('parseRows keeps non-ASCII names and rejects non-JSON output', () => {
	const payload = JSON.stringify([{ name: '😌.png', path: 'D:\\图片\\表情' }]);
	assert.deepEqual(parseRows(payload, 'posix'), [{ path: 'D:/图片/表情/😌.png' }]);
	assert.throws(() => parseRows('D:\\x\\a.txt\r\n', 'posix'), /unparsable column payload/);
	assert.throws(() => parseRows('{"a":1}', 'posix'), /not an array/);
	assert.deepEqual(parseRows('[1,"x",null]', 'posix'), []);
});

test('windowOffset keeps the requested offset inside the result list', () => {
	assert.equal(windowOffset(0, 0), 0);
	assert.equal(windowOffset(0, 101), 0);
	assert.equal(windowOffset(100, 101), 100);
	assert.equal(windowOffset(200, 201), 200);
	// A request past the end lands on the end, so the window comes back empty
	// instead of repeating an earlier one.
	assert.equal(windowOffset(99, 10), 10);
	assert.equal(windowOffset(1000, 0), 0);
	// Missing, negative, or fractional offsets all mean the start.
	assert.equal(windowOffset(undefined, 500), 0);
	assert.equal(windowOffset(-3, 500), 0);
	assert.equal(windowOffset(2.5, 500), 0);
	// An offset exactly at the end is allowed and yields an empty window.
	assert.equal(windowOffset(7, 7), 7);
});

test('searchResult reports the total, the window size and its 0-based offset', () => {
	assert.deepEqual(
		searchResult({ total: 2, offset: 0, rows: [{ path: 'D:/a' }, { path: 'C:/b' }] }),
		{ total: 2, count: 2, offset: 0, rows: [{ path: 'D:/a' }, { path: 'C:/b' }] },
	);
	assert.deepEqual(
		searchResult({ total: 250, offset: 100, rows: [{ path: 'D:/c' }] }),
		{ total: 250, count: 1, offset: 100, rows: [{ path: 'D:/c' }] },
	);
	assert.deepEqual(
		searchResult({ total: 0, offset: 0, rows: [] }),
		{ total: 0, count: 0, offset: 0, rows: [] },
	);
	// Past the end: the total is retained, the offset names the end of the list.
	assert.deepEqual(
		searchResult({ total: 10, offset: 10, rows: [] }),
		{ total: 10, count: 0, offset: 10, rows: [] },
	);
});

test('formatResult renders valid JSON with one row per line', () => {
	const result = { total: 9, count: 2, offset: 0, rows: [{ path: 'D:/a' }, { path: 'D:/b', size: 3 }] };
	const text = formatResult(result);
	assert.deepEqual(JSON.parse(text), result);
	assert.equal(text.split('\n').length, 4);
	assert.match(text, /^\{"total":9,"count":2,"offset":0,"rows":\[/);
	assert.equal(formatResult({ total: 0, count: 0, offset: 0, rows: [] }), '{"total":0,"count":0,"offset":0,"rows":[]}');
});

test('esErrorText localizes both the IPC failure and the generic failure', () => {
	assert.equal(
		esErrorText(8, 'Error 8: Everything IPC window not found, is Everything running?', 'zh'),
		'Everything 索引未运行：请先启动 Everything 再重试（es.exe 退出码 8）。',
	);
	assert.equal(
		esErrorText(8, 'Everything is not running', 'en'),
		'Everything is not running. Start Everything, then search again (es.exe exit 8).',
	);
	assert.equal(
		esErrorText(4, 'Error 4: Expected switch parameter.', 'zh'),
		'es.exe 执行失败（退出码 4）：Error 4: Expected switch parameter.',
	);
	assert.equal(
		esErrorText(4, 'Error 4: Expected switch parameter.', 'en'),
		'es.exe failed (exit 4): Error 4: Expected switch parameter.',
	);
	// No dangling colon, and a signalled exit reports the signal.
	assert.equal(esErrorText(4, '', 'en'), 'es.exe failed (exit 4)');
	assert.equal(esErrorText(4, '', 'zh'), 'es.exe 执行失败（退出码 4）');
	assert.equal(esErrorText(null, '', 'en'), 'es.exe failed (exit signal)');
});

test('languageFromLocale and dupeMessage pick the session language', () => {
	assert.equal(languageFromLocale('zh-CN'), 'zh');
	assert.equal(languageFromLocale('zh'), 'zh');
	assert.equal(languageFromLocale('en-US'), 'en');
	assert.equal(languageFromLocale(undefined), 'en');
	assert.match(dupeMessage('dupe:', 'zh'), /本工具不支持 dupe 相关功能（dupe:/);
	assert.match(dupeMessage('dupe-from:', 'en'), /does not support the dupe-from: operator/);
});

test('escapeRegex escapes every metacharacter a filename can contain', () => {
	assert.equal(escapeRegex('package.json'), 'package\\.json');
	assert.equal(escapeRegex('a+b(c)[d]{e}|f'), 'a\\+b\\(c\\)\\[d\\]\\{e\\}\\|f');
	assert.equal(escapeRegex('a\\b'), 'a\\\\b');
	assert.equal(escapeRegex('（原料）(2026).md'), '（原料）\\(2026\\)\\.md');
	assert.equal(escapeRegex(''), '');
	assert.equal(escapeRegex(undefined), '');
});

test('parseEverythingVersion maps only the 1.5 boundary', () => {
	assert.equal(parseEverythingVersion('1.4.1.1030'), '1.4');
	assert.equal(parseEverythingVersion('1.5.0.1300'), '1.5');
	assert.equal(parseEverythingVersion('2.0.0.1'), '1.5');
	assert.equal(parseEverythingVersion('ES 1.1.0.37'), '1.4');
	assert.equal(parseEverythingVersion(''), 'unknown');
	assert.equal(parseEverythingVersion(undefined), 'unknown');
});

test('tokenizeQuery keeps a quoted phrase in one token', () => {
	assert.deepEqual(tokenizeQuery('a "b c" d'), ['a', '"b c"', 'd']);
	assert.deepEqual(tokenizeQuery('  a\t b '), ['a', 'b']);
	assert.deepEqual(tokenizeQuery(''), []);
	assert.deepEqual(tokenizeQuery('path:"C:/Program Files (x86)" ext:exe'), ['path:"C:/Program Files (x86)"', 'ext:exe']);
});

test('diagnoseQuery moves a spaced quoted path into the -path switch', () => {
	const moved = diagnoseQuery('path:"C:/Program Files (x86)" ext:exe', { language: 'en', everythingVersion: '1.4' });
	assert.deepEqual(moved.switches, ['-path', 'C:/Program Files (x86)']);
	assert.equal(moved.query, 'ext:exe');
	assert.ok(moved.notes.length > 0);
	// Only one switch is available; the second spaced path falls back to a wildcard.
	const second = diagnoseQuery('path:"C:/Program Files (x86)" path:"D:/Program Files"', { language: 'en', everythingVersion: '1.4' });
	assert.deepEqual(second.switches, ['-path', 'C:/Program Files (x86)']);
	assert.equal(second.query, 'path:D:/Program*Files');
	// A negated spaced directory has no switch equivalent.
	const excluded = diagnoseQuery('ext:exe !path:"C:/Program Files (x86)"', { language: 'en', everythingVersion: '1.4' });
	assert.deepEqual(excluded.switches, []);
	assert.equal(excluded.query, 'ext:exe !path:C:/Program*Files*(x86)');
});

test('diagnoseQuery rewrites newer-only syntax to working equivalents', () => {
	const one = (query) => diagnoseQuery(query, { language: 'en', everythingVersion: '1.4' });
	assert.equal(one('location:C:/Users ext:md').query, 'path:C:/Users ext:md');
	assert.equal(one('ancestor:C:/Users ext:md').query, 'path:C:/Users ext:md');
	assert.equal(one('whole:package.json').query, 'wfn:package.json');
	assert.equal(one('whole-filename:package.json').query, 'wfn:package.json');
	assert.equal(one('name:report').query, 'report');
	assert.equal(one('start-with:report ext:docx').query, 'report* ext:docx');
	assert.equal(one('end-with:report ext:docx').query, '*report ext:docx');
	// A quoted path without spaces only needs the quote characters dropped.
	const plain = one('path:"C:/Users/ros" ext:md');
	assert.equal(plain.query, 'path:C:/Users/ros ext:md');
	assert.deepEqual(plain.switches, []);
	// Terminal-wide wildcards keep the negation operator attached.
	assert.equal(one('!whole:report.txt').query, '!wfn:report.txt');
});

test('diagnoseQuery turns attribute filters into /a switches', () => {
	const moved = diagnoseQuery('attributes:h path:C:/Users/ros', { language: 'en', everythingVersion: '1.4' });
	assert.deepEqual(moved.switches, ['/aH']);
	assert.equal(moved.query, 'path:C:/Users/ros');
	assert.deepEqual(diagnoseQuery('!attrib:h', { language: 'en', everythingVersion: '1.4' }).switches, ['/a-H']);
	// An unparsable flag list stays in the query instead of becoming a switch.
	assert.deepEqual(diagnoseQuery('attributes:1', { language: 'en', everythingVersion: '1.4' }).switches, []);
});

test('diagnoseQuery warns about newer-only functions only on an older Everything', () => {
	const old = diagnoseQuery('empty: folder: path:D:/ros', { language: 'en', everythingVersion: '1.4' });
	assert.equal(old.query, 'empty: folder: path:D:/ros');
	assert.ok(old.notes.some((note) => note.includes('empty:')));
	assert.deepEqual(diagnoseQuery('empty:', { language: 'en', everythingVersion: '1.5' }).notes, []);
	assert.deepEqual(diagnoseQuery('empty:', { language: 'en', everythingVersion: 'unknown' }).notes, []);
});

test('diagnoseQuery leaves working syntax alone', () => {
	const query = 'ext:log path:D:/ros !path:node_modules size:>1mb dm:today folder: ww:test case:README.md wfn:x len:>20 child:*.md';
	const diagnosed = diagnoseQuery(query, { language: 'en', everythingVersion: '1.4' });
	assert.equal(diagnosed.query, query);
	assert.deepEqual(diagnosed.switches, []);
	assert.deepEqual(diagnosed.notes, []);
});

test('the stall guard fails fast only after consecutive timeouts', () => {
	const now = 1_000;
	let guard = clearStall();
	assert.equal(stallRemaining(guard, now), 0);
	// One timeout can be an honest slow query; calls keep running.
	guard = recordStallTimeout(guard, now);
	assert.equal(guard.consecutive, 1);
	assert.equal(stallRemaining(guard, now), 0);
	// Two in a row is a wedged queue: report immediately for the hold window.
	guard = recordStallTimeout(guard, now + 1_000);
	assert.equal(guard.consecutive, 2);
	assert.equal(stallRemaining(guard, now + 1_000), STALL_HOLD_MS);
	assert.equal(stallRemaining(guard, now + 1_000 + STALL_HOLD_MS), 0);
	assert.deepEqual(clearStall(), { consecutive: 0, blockedUntil: 0 });
});

test('the argv builders carry the switches the diagnosis extracted', () => {
	const switches = ['-path', 'C:/Program Files (x86)', '/aH'];
	assert.deepEqual(
		buildSearchArgv('ext:exe', { switches }),
		['-viewport-offset', '0', '-viewport-count', '100', '-path', 'C:/Program Files (x86)', '/aH', '-name', '-path-column', '-json', 'ext:exe'],
	);
	assert.deepEqual(
		buildCountArgv('ext:exe', { switches }),
		['-path', 'C:/Program Files (x86)', '/aH', '-get-result-count', 'ext:exe'],
	);
});

test('notes ride along only when the diagnosis added some', () => {
	const bare = searchResult({ total: 1, offset: 0, rows: [{ path: 'D:/a' }] });
	assert.deepEqual(bare, { total: 1, count: 1, offset: 0, rows: [{ path: 'D:/a' }] });
	const flagged = searchResult({ total: 1, offset: 0, rows: [{ path: 'D:/a' }], notes: ['rewrote location:'] });
	const text = formatResult(flagged);
	assert.deepEqual(JSON.parse(text), flagged);
	assert.match(text, /"notes":\["rewrote location:"\]/);
	assert.deepEqual(JSON.parse(formatResult({ total: 0, count: 0, offset: 0, rows: [], notes: [] })), { total: 0, count: 0, offset: 0, rows: [] });
});

test('live: es.exe answers through the count and search argv', (t) => {
	const scratch = join(dirname(fileURLToPath(import.meta.url)), '.es-smoke.json');
	const exe = process.env.DSH_ES_EXE ?? 'es.exe';
	mkdirSync(dirname(scratch), { recursive: true });

	// File-descriptor stdio, not pipes: this works under the harness' own
	// Windows sandbox, where spawned pipes are denied. es.exe writes UTF-8, so
	// reading the file back as utf8 preserves non-ASCII file names.
	const run = (argv) => {
		const fd = openSync(scratch, 'w');
		const result = spawnSync(exe, argv, { stdio: ['ignore', fd, fd], windowsHide: true });
		closeSync(fd);
		return { result, output: readFileSync(scratch, 'utf8') };
	};

	try {
		const counted = run(buildCountArgv('*', { sort: null, type: 'all' }));
		if (counted.result.error?.code === 'ENOENT') return t.skip('es.exe not on PATH');
		if (counted.result.status === 8) return t.skip('Everything is not running (es.exe error 8)');
		assert.equal(counted.result.status, 0, counted.output);
		const count = parseCount(counted.output);
		assert.ok(Number.isInteger(count) && count >= 0, `bad count: ${count}`);

		const searched = run(buildSearchArgv('*', { offset: 0, limit: 5 }));
		if (searched.result.status === 8) return t.skip('Everything is not running (es.exe error 8)');
		assert.equal(searched.result.status, 0, searched.output);
		const rows = parseRows(searched.output, 'posix');
		assert.ok(rows.length > 0, 'the Everything index returned nothing at all');
		assert.ok(rows.length <= 5, `-viewport-count 5 over-delivered: ${rows.length}`);
		for (const row of rows) {
			assert.deepEqual(Object.keys(row), ['path'], 'the default window must carry the path column only');
			assert.ok(!row.path.includes('\\'), `backslash reached the tool boundary: ${row.path}`);
			assert.ok(/^([A-Za-z]:\/|\/\/)/.test(row.path), `not an absolute POSIX path: ${row.path}`);
		}

		const enriched = run(buildSearchArgv('*', { offset: 0, limit: 5, columns: ['dir', 'size', 'modified'] }));
		assert.equal(enriched.result.status, 0, enriched.output);
		const detailed = parseRows(enriched.output, 'posix', ['dir', 'size', 'modified']);
		assert.ok(detailed.length > 0, 'the column search returned nothing at all');
		for (const row of detailed) {
			assert.equal(typeof row.dir, 'boolean', `dir is not a boolean: ${JSON.stringify(row)}`);
			assert.ok(row.size === null || Number.isInteger(row.size), `size is not an integer: ${JSON.stringify(row)}`);
			assert.ok(row.modified === null || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(row.modified), `modified is not ISO-8601: ${JSON.stringify(row)}`);
		}

		// Regression: a multi-term query handed over as one argument makes es.exe
		// re-quote it, so Everything searched for the literal phrase and every
		// compound query counted 0. One argument per token must count exactly what
		// es.exe counts for the same terms passed separately.
		const reference = run(['-get-result-count', 'ext:jpg', 'size:>1mb']);
		assert.equal(reference.result.status, 0, reference.output);
		const compound = run(buildCountArgv('ext:jpg size:>1mb', { sort: null, type: 'all' }));
		assert.equal(compound.result.status, 0, compound.output);
		assert.equal(parseCount(compound.output), parseCount(reference.output));
	} finally {
		rmSync(scratch, { force: true });
	}
});

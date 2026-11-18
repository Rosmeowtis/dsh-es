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
	buildCountArgv,
	buildSearchArgv,
	dupeMessage,
	esErrorText,
	findDupe,
	formatPath,
	languageFromLocale,
	parseCount,
	parseResults,
	searchResult,
	sliceWindow,
	splitQuery,
	windowOffset,
} from '../lib/core.js';

test('sort vocabulary stays two orthogonal lists instead of a cross product', () => {
	assert.equal(SORT_FIELDS.length, 12);
	assert.equal(new Set(SORT_FIELDS).size, 12);
	assert.deepEqual(SORT_ORDERS, ['ascending', 'descending']);
	assert.equal(WINDOW_SIZE, 100);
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

test('buildSearchArgv asks es.exe for offset + window rows and never uses -o', () => {
	// The offset is applied in-process, so es.exe is asked for the prefix that
	// contains the window: `-n offset + limit`, no viewer offset switch.
	assert.deepEqual(
		buildSearchArgv('ext:md handbook', { sort: null, type: 'all', offset: 0, limit: 5 }),
		['-n', '5', 'ext:md', 'handbook'],
	);
	assert.deepEqual(
		buildSearchArgv('a', { sort: 'size', order: 'descending', type: 'folder', offset: 100, limit: 100 }),
		['-n', '200', '/ad', '-sort', 'size-descending', 'a'],
	);
	// No order: es.exe's own default direction, no suffix added.
	assert.deepEqual(
		buildSearchArgv('a', { sort: 'name', type: 'all', offset: 0, limit: 100 }),
		['-n', '100', '-sort', 'name', 'a'],
	);
	assert.deepEqual(
		buildSearchArgv('a', { sort: 'name', order: 'ascending', type: 'all', offset: 0, limit: 100 }),
		['-n', '100', '-sort', 'name-ascending', 'a'],
	);
	assert.deepEqual(
		buildSearchArgv('a', { sort: undefined, type: 'file', offset: 0, limit: 100 }),
		['-n', '100', '/a-d', 'a'],
	);
	// An order without a field sorts nothing, so it adds nothing.
	assert.deepEqual(buildSearchArgv('a', { sort: null, order: 'descending' }), ['-n', '100', 'a']);
	assert.deepEqual(buildSearchArgv('a', {}), ['-n', '100', 'a']);
	// es.exe's `-o` switches its viewer; a search stream must never carry one.
	assert.ok(!buildSearchArgv('a', { offset: 250, limit: 100 }).includes('-o'));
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

test('parseResults drops CR, BOM, blank lines and duplicates without trimming names', () => {
	const text = '\uFEFFD:\\a b\\c.txt\r\nD:\\a b\\c.txt\r\n\r\nC:\\d\\e f\r\n';
	assert.deepEqual(parseResults(text), ['D:/a b/c.txt', 'C:/d/e f']);
	assert.deepEqual(parseResults(''), []);
	assert.equal(parseResults('D:\\a b\\c.txt\n')[0], 'D:/a b/c.txt');
	assert.deepEqual(parseResults('D:\\a\\b\r\n', 'wsl'), ['/mnt/d/a/b']);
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

test('sliceWindow drops the prefix and caps the window', () => {
	const rows = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
	assert.deepEqual(sliceWindow(rows, 0, 3), ['p0', 'p1', 'p2']);
	assert.deepEqual(sliceWindow(rows, 3, 3), ['p3', 'p4', 'p5']);
	assert.deepEqual(sliceWindow(rows, 6, 3), ['p6']);
	// The end of the prefix list is an empty window, never a repeated one.
	assert.deepEqual(sliceWindow(rows, 7, 3), []);
	assert.deepEqual(sliceWindow([], 0, 100), []);
});

test('searchResult reports the total, the window size and its 0-based offset', () => {
	assert.deepEqual(
		searchResult({ total: 2, offset: 0, results: ['D:/a', 'C:/b'] }),
		{ total: 2, count: 2, offset: 0, paths: ['D:/a', 'C:/b'] },
	);
	assert.deepEqual(
		searchResult({ total: 250, offset: 100, results: ['D:/c'] }),
		{ total: 250, count: 1, offset: 100, paths: ['D:/c'] },
	);
	assert.deepEqual(
		searchResult({ total: 0, offset: 0, results: [] }),
		{ total: 0, count: 0, offset: 0, paths: [] },
	);
	// Past the end: the total is retained, the offset names the end of the list.
	assert.deepEqual(
		searchResult({ total: 10, offset: 10, results: [] }),
		{ total: 10, count: 0, offset: 10, paths: [] },
	);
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

test('live: es.exe answers through the count and search argv', (t) => {
	const scratch = join(dirname(fileURLToPath(import.meta.url)), '.es-smoke.txt');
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

		const searched = run(buildSearchArgv('*', { sort: null, type: 'all', offset: 0, limit: 5 }));
		if (searched.result.status === 8) return t.skip('Everything is not running (es.exe error 8)');
		assert.equal(searched.result.status, 0, searched.output);
		const results = parseResults(searched.output);
		assert.ok(results.length > 0, 'the Everything index returned nothing at all');
		assert.ok(results.length <= 5, `-n 5 over-delivered: ${results.length}`);
		for (const path of results) {
			assert.ok(!path.includes('\\'), `backslash reached the tool boundary: ${path}`);
			assert.ok(/^([A-Za-z]:\/|\/\/)/.test(path), `not an absolute POSIX path: ${path}`);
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

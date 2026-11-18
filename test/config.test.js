/**
 * The settings-page contract: `windowSize` is a live (volatile) field with a
 * default and bounds, so the Web form can edit it without a restart.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { Config, DESCRIPTION, DOC_PATHS } from '../lib/index.js';

test('Config defaults the executable and window size', () => {
	const config = new Config({});
	assert.equal(config.executable, 'es.exe');
	assert.equal(config.windowSize.get(), 100);
});

test('Config accepts a window size and exposes it through a live reference', () => {
	const config = new Config({ executable: 'C:/Everything/es.exe', windowSize: 25 });
	assert.equal(config.executable, 'C:/Everything/es.exe');
	assert.equal(config.windowSize.get(), 25);
});

test('the tool description points at both shipped docs and stays short', () => {
	for (const path of Object.values(DOC_PATHS)) {
		assert.ok(existsSync(path), `missing doc: ${path}`);
		assert.ok(readFileSync(path, 'utf8').trim().length > 0, `empty doc: ${path}`);
	}
	assert.ok(DESCRIPTION.includes(DOC_PATHS.quickHelp), 'description must name quick-help');
	assert.ok(DESCRIPTION.includes(DOC_PATHS.fullSyntax), 'description must name full-search-syntax');
	const lines = DESCRIPTION.split('\n');
	assert.ok(lines.length <= 15, `description grew to ${lines.length} lines`);
	// The description is loaded in every environment: no machine-specific or
	// version-specific claims belong there.
	assert.doesNotMatch(DESCRIPTION, /本机|Everything 1\.4|Everything 1\.5|es\.exe 1\.1/);
});

test('quick-help stays a one-screen cheat sheet', () => {
	const lines = readFileSync(DOC_PATHS.quickHelp, 'utf8').trim().split('\n');
	assert.ok(lines.length <= 40, `quick-help grew to ${lines.length} lines`);
});

test('Config rejects an out-of-range or fractional window size', () => {
	assert.throws(() => new Config({ windowSize: 0 }));
	assert.throws(() => new Config({ windowSize: 1001 }));
	assert.throws(() => new Config({ windowSize: 2.5 }));
	assert.throws(() => new Config({ windowSize: '100' }));
});

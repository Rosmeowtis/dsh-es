/**
 * The settings-page contract: `windowSize` is a live (volatile) field with a
 * default and bounds, so the Web form can edit it without a restart.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { apply, Config, DESCRIPTION, DOC_PATHS } from '../lib/index.js';

test('Config defaults the executable, window size and timeout', () => {
	const config = new Config({});
	assert.equal(config.executable.get(), 'es.exe');
	assert.equal(config.windowSize.get(), 100);
	assert.equal(config.timeoutMs.get(), 30000);
});

test('Config accepts every field and exposes each through a live reference', () => {
	const config = new Config({ executable: 'C:/Everything/es.exe', windowSize: 25, timeoutMs: 60000 });
	// Volatile is what lets the settings page write a field at all, so each one
	// has to be a live reference rather than a plain value.
	for (const field of [config.executable, config.windowSize, config.timeoutMs]) {
		assert.equal(typeof field.get, 'function');
		assert.ok(field.get() !== undefined);
	}
	assert.equal(config.executable.get(), 'C:/Everything/es.exe');
	assert.equal(config.windowSize.get(), 25);
	assert.equal(config.timeoutMs.get(), 60000);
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

test('Config bounds the per-call timeout', () => {
	assert.throws(() => new Config({ timeoutMs: 999 }));
	assert.throws(() => new Config({ timeoutMs: 300001 }));
	assert.throws(() => new Config({ timeoutMs: 1.5 }));
	assert.equal(new Config({ timeoutMs: 1000 }).timeoutMs.get(), 1000);
	assert.equal(new Config({ timeoutMs: 300000 }).timeoutMs.get(), 300000);
});

test('the tool parameter surface stays the seven existing fields', () => {
	let definition;
	const ctx = {
		inject: () => {},
		tools: { register: (tool) => { definition = tool; } },
		subprocess: {},
	};
	apply(ctx, new Config({}));
	assert.ok(definition, 'apply must register the tool');
	// defineTool normalises the parameter map into a JSON schema here.
	const parameters = definition.parameters.properties ?? definition.parameters;
	assert.deepEqual(
		Object.keys(parameters).sort(),
		['columns', 'offset', 'order', 'query', 'sort', 'style', 'type'],
		'the fix must not add tool parameters: teach the syntax instead',
	);
	assert.ok(definition.output.schema.properties.notes, 'the result may carry notes');
});

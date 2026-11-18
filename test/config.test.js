/**
 * The settings-page contract: `windowSize` is a live (volatile) field with a
 * default and bounds, so the Web form can edit it without a restart.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Config } from '../lib/index.js';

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

test('Config rejects an out-of-range or fractional window size', () => {
	assert.throws(() => new Config({ windowSize: 0 }));
	assert.throws(() => new Config({ windowSize: 1001 }));
	assert.throws(() => new Config({ windowSize: 2.5 }));
	assert.throws(() => new Config({ windowSize: '100' }));
});

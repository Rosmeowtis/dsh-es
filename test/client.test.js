/**
 * The settings-page contract, rendered without a browser: client.js is loaded
 * through the real plugin loader, and a minimal `react` stands in for the
 * renderer so the test can inspect the form it builds and drive a save.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

/** A one-shot hook implementation: enough for a component that renders once per action. */
function makeReact() {
	const state = [];
	let cursor = 0;
	return {
		state,
		reset() {
			cursor = 0;
		},
		createElement(type, props, ...children) {
			return { type, props: { ...(props ?? {}), children } };
		},
		useState(initial) {
			const index = cursor++;
			if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial;
			return [state[index], (next) => {
				state[index] = typeof next === 'function' ? next(state[index]) : next;
			}];
		},
		useSyncExternalStore(_subscribe, getSnapshot) {
			return getSnapshot();
		},
		useEffect() {},
		useRef(value) {
			return { current: value };
		},
	};
}

/** Depth-first walk over the element tree the component returned. */
function walk(node, visit) {
	if (Array.isArray(node)) {
		for (const child of node) walk(child, visit);
		return;
	}
	if (node === null || node === undefined || typeof node !== 'object') return;
	visit(node);
	if (node.props?.children !== undefined) walk(node.props.children, visit);
}

/** The loader entry, captured once: ESM caches client.js across imports. */
let definition;

/** Load client.js through the plugin loader and return its factory output. */
async function loadPlugin(react) {
	if (definition === undefined) {
		globalThis.window = { __ModuleLoader__: { load: (entry) => { definition = entry; } } };
		await import('../client.js');
	}
	assert.equal(definition.id, 'dsh-es');
	return definition.factory((name) => {
		if (name === 'react') return react;
		throw new Error(`unexpected require: ${name}`);
	});
}

function makeContext(react, form, captured) {
	return {
		effect: () => {},
		locale: {
			register: () => {},
			subscribe: () => {},
			getSnapshot: () => ({}),
			bind: () => (key) => key,
		},
		inject: (services, callback) => {
			if (!services.includes('configForms')) return;
			callback({
				configForms: { get: () => form },
				slots: {
					inject: (_name, register) => register(),
					register: (_spec, component) => { captured.Settings = component; },
				},
			});
		},
	};
}

test('the settings page renders the three live fields and saves only changes', async () => {
	const react = makeReact();
	const plugin = await loadPlugin(react);
	const captured = {};
	const mutations = [];
	const form = {
		subscribe: () => () => {},
		getSnapshot: () => ({
			status: 'ready',
			writable: true,
			revision: 7,
			value: { executable: 'es.exe', windowSize: 100, timeoutMs: 30000 },
		}),
		mutate: async (ops, revision) => {
			mutations.push({ ops, revision });
			return true;
		},
	};
	plugin.apply(makeContext(react, form, captured));
	assert.equal(typeof captured.Settings, 'function', 'the page must register under plugins.bundle.config');

	/** Render once with the current hook state. */
	const render = () => {
		react.reset();
		return captured.Settings();
	};

	const tree = render();
	const inputs = [];
	const buttons = [];
	walk(tree, (node) => {
		if (node.type === 'input') inputs.push(node);
		if (node.type === 'button') buttons.push(node);
	});
	assert.deepEqual(inputs.map((input) => input.props.id), ['dsh-es-executable', 'dsh-es-windowSize', 'dsh-es-timeoutMs']);
	assert.deepEqual(inputs.map((input) => input.props.value), ['es.exe', 100, 30000]);
	assert.equal(inputs[1].props.min, 1);
	assert.equal(inputs[1].props.max, 1000);
	assert.equal(inputs[2].props.min, 1000);
	assert.equal(inputs[2].props.max, 300000);
	assert.equal(buttons.length, 1);
	assert.equal(buttons[0].props.disabled, true, 'nothing to save before an edit');

	// Edit the timeout, then save: only that field may reach the Host, as a number.
	const timeout = inputs[2];
	timeout.props.onChange({ target: { value: '60000' } });
	const edited = render();
	const editedInputs = [];
	const editedButtons = [];
	walk(edited, (node) => {
		if (node.type === 'input') editedInputs.push(node);
		if (node.type === 'button') editedButtons.push(node);
	});
	assert.equal(editedInputs[2].props.value, '60000');
	assert.equal(editedButtons[0].props.disabled, false);

	const formNode = (() => {
		let found;
		walk(edited, (node) => { if (node.type === 'form') found = node; });
		return found;
	})();
	await formNode.props.onSubmit({ preventDefault() {} });
	assert.deepEqual(mutations, [{ ops: [{ op: 'set', path: ['timeoutMs'], value: 60000 }], revision: 7 }]);
});

test('the settings page refuses an empty es.exe path or an out-of-range number', async () => {
	const react = makeReact();
	const plugin = await loadPlugin(react);
	const captured = {};
	const mutations = [];
	const form = {
		subscribe: () => () => {},
		getSnapshot: () => ({
			status: 'ready',
			writable: true,
			revision: 3,
			value: { executable: 'es.exe', windowSize: 100, timeoutMs: 30000 },
		}),
		mutate: async (ops) => { mutations.push(ops); return true; },
	};
	plugin.apply(makeContext(react, form, captured));
	const render = () => {
		react.reset();
		return captured.Settings();
	};

	const collect = (tree) => {
		const inputs = [];
		let form;
		walk(tree, (node) => {
			if (node.type === 'input') inputs.push(node);
			if (node.type === 'form') form = node;
		});
		return { inputs, form };
	};

	// Empty path: the page explains instead of writing.
	const first = collect(render());
	first.inputs[0].props.onChange({ target: { value: '   ' } });
	const afterPath = collect(render());
	await afterPath.form.props.onSubmit({ preventDefault() {} });
	assert.deepEqual(mutations, []);

	// Out-of-range window: same.
	afterPath.inputs[1].props.onChange({ target: { value: '0' } });
	const afterWindow = collect(render());
	await afterWindow.form.props.onSubmit({ preventDefault() {} });
	assert.deepEqual(mutations, []);
});

test('a read-only connection disables every field', async () => {
	const react = makeReact();
	const plugin = await loadPlugin(react);
	const captured = {};
	const form = {
		subscribe: () => () => {},
		getSnapshot: () => ({ status: 'loading', writable: false, revision: undefined, value: {} }),
		mutate: async () => false,
	};
	plugin.apply(makeContext(react, form, captured));
	react.reset();
	const inputs = [];
	walk(captured.Settings(), (node) => { if (node.type === 'input') inputs.push(node); });
	assert.equal(inputs.length, 3);
	for (const input of inputs) assert.equal(input.props.disabled, true);
});

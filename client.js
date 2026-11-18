/**
 * Browser half of dsh-es: the settings page for the es.exe path, the window
 * size and the per-call timeout.
 *
 * The tool itself lives in the Host half (lib/index.js). All three fields are
 * `volatile` in the Host schema, which is what lets this page write them at all
 * and what makes a save apply to the next `es_search` call without a restart.
 */
window.__ModuleLoader__.load({
	id: 'dsh-es',
	factory(require) {
		const React = require('react');
		const h = React.createElement;
		const NS = 'dsh-es';
		const dictionaries = {
			zh: {
				details: 'es_search 通过 Everything 的 es.exe 索引全盘搜索文件名；这里控制 es.exe 位置、单次返回条数与调用超时。',
				live: '三项都是即时生效字段：保存后对下一次 es_search 生效，无需重启。',
				executable: 'es.exe 路径',
				executableHint: '可以只是 PATH 上的名字（es.exe），也可以是完整路径。',
				executableInvalid: 'es.exe 路径不能为空。',
				windowSize: '每次返回条数（windowSize）',
				windowSizeHint: '1–1000。命中更多时只返回当前窗口，翻页用 offset。',
				timeoutMs: '调用超时（timeoutMs）',
				timeoutMsHint: '1000–300000 毫秒。全盘属性或内容查询可以调大。',
				numberInvalid: '必须是范围内的整数。',
				save: '保存配置',
				saving: '保存中…',
				saved: '已保存；下一次 es_search 立即生效，无需重启。',
				rejected: '保存失败或配置已在别处变更。草稿已保留；请重新打开页面核对后再保存。',
				readOnly: '配置不可用或当前连接不允许写入。',
				current: '当前生效值',
			},
			en: {
				details: 'es_search searches file names across every indexed volume through Everything es.exe; this page controls the es.exe location, the rows per call and the call timeout.',
				live: 'All three fields are live: a save applies to the next es_search call without a restart.',
				executable: 'es.exe path',
				executableHint: 'Either a name on PATH (es.exe) or an absolute path.',
				executableInvalid: 'The es.exe path cannot be empty.',
				windowSize: 'Rows per call (windowSize)',
				windowSizeHint: '1–1000. When there are more matches only the current window is returned; page with offset.',
				timeoutMs: 'Call timeout (timeoutMs)',
				timeoutMsHint: '1000–300000 ms. Raise it for whole-disk attribute or content queries.',
				numberInvalid: 'Must be an integer inside the allowed range.',
				save: 'Save configuration',
				saving: 'Saving…',
				saved: 'Saved; the next es_search uses it immediately, no restart needed.',
				rejected: 'Save failed or settings changed elsewhere. Your draft was kept; reopen this page to review before saving again.',
				readOnly: 'Settings are unavailable or this connection is read-only.',
				current: 'Current values',
			},
		};
		/** The editable fields, in page order. `live` means no restart is required. */
		const FIELDS = [
			{ key: 'executable', kind: 'text', label: 'executable', hint: 'executableHint', placeholder: 'es.exe', fallback: 'es.exe' },
			{ key: 'windowSize', kind: 'number', label: 'windowSize', hint: 'windowSizeHint', min: 1, max: 1000, step: 1, fallback: 100 },
			{ key: 'timeoutMs', kind: 'number', label: 'timeoutMs', hint: 'timeoutMsHint', min: 1000, max: 300000, step: 1000, fallback: 30000 },
		];
		const css = `
			.dsh-es-form{display:flex;flex-direction:column;gap:16px;color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.6;max-width:680px;overflow-wrap:anywhere}
			.dsh-es-form label{display:flex;flex-direction:column;gap:8px;font-weight:500}
			.dsh-es-form input{box-sizing:border-box;width:100%;min-height:40px;padding:8px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-weight:400}
			.dsh-es-form input:focus-visible,.dsh-es-form button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
			.dsh-es-form p{margin:0;color:var(--dsw-alias-label-secondary);font-weight:400}
			.dsh-es-form .dsh-es-note{background:var(--dsw-alias-bg-layer-2);border-radius:8px;padding:10px 12px;font-size:13px}
			.dsh-es-form .dsh-es-live{color:#15803d}
			.dsh-es-form button{min-height:40px;padding:8px 14px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer}
			.dsh-es-form button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1)}
			.dsh-es-form button:disabled,.dsh-es-form input:disabled{opacity:.5;cursor:default}
			.dsh-es-form .dsh-es-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
			.dsh-es-form .dsh-es-error{color:var(--dsw-alias-state-error-primary)}
			.dsh-es-form .dsh-es-current{display:flex;flex-wrap:wrap;gap:12px;font-size:13px}
			.dsh-es-form .dsh-es-current b{font-weight:500}
		`;
		return {
			inject: ['slots', 'locale'],
			apply(ctx) {
				for (const [lang, dictionary] of Object.entries(dictionaries)) {
					ctx.effect(() => ctx.locale.register(NS, lang, dictionary));
				}
				const t = ctx.locale.bind(NS);
				ctx.inject(['configForms'], (ready) => {
					const form = ready.configForms.get('es-search');
					function Settings() {
						React.useSyncExternalStore((fn) => ctx.locale.subscribe(fn), () => ctx.locale.getSnapshot());
						const state = React.useSyncExternalStore((fn) => form.subscribe(fn), () => form.getSnapshot());
						const [draft, setDraft] = React.useState(null);
						const [busy, setBusy] = React.useState(false);
						const [notice, setNotice] = React.useState('');
						const [failed, setFailed] = React.useState(false);
						const values = state?.value ?? {};
						const writable = state?.status === 'ready' && state?.writable;
						const disabled = busy || !writable;
						const current = (field) => values[field.key] ?? field.fallback;
						const edited = (field) => (draft !== null && field.key in draft.values ? draft.values[field.key] : current(field));
						const change = (field, value) => {
							setDraft({ revision: state.revision, values: { ...(draft ? draft.values : {}), [field.key]: value } });
							setNotice('');
							setFailed(false);
						};
						const invalid = (field, raw) => {
							if (field.kind === 'text') return String(raw).trim() === '' ? 'executableInvalid' : null;
							const value = Number(raw);
							if (!Number.isInteger(value) || value < field.min || value > field.max) return 'numberInvalid';
							return null;
						};
						const save = async (event) => {
							event.preventDefault();
							if (draft === null) return;
							const ops = [];
							for (const [key, raw] of Object.entries(draft.values)) {
								const field = FIELDS.find((candidate) => candidate.key === key);
								if (field === undefined) continue;
								const problem = invalid(field, raw);
								if (problem !== null) {
									setFailed(true);
									setNotice(t(problem));
									return;
								}
								ops.push({ op: 'set', path: [key], value: field.kind === 'number' ? Number(raw) : String(raw).trim() });
							}
							if (ops.length === 0) return;
							setBusy(true);
							setNotice('');
							setFailed(false);
							try {
								if (!await form.mutate(ops, draft.revision)) throw new Error('settings refused');
								setDraft(null);
								setNotice(t('saved'));
							} catch {
								setFailed(true);
								setNotice(t('rejected'));
							} finally {
								setBusy(false);
							}
						};
						const field = (spec) => h('label', { key: spec.key, htmlFor: `dsh-es-${spec.key}` }, t(spec.label),
							h('input', {
								id: `dsh-es-${spec.key}`,
								type: spec.kind,
								placeholder: spec.placeholder,
								min: spec.min,
								max: spec.max,
								step: spec.step,
								spellCheck: false,
								value: edited(spec),
								disabled,
								onChange: (event) => change(spec, event.target.value),
							}),
							h('p', { className: 'dsh-es-note' }, t(spec.hint)));
						return h('div', { className: 'dsh-es-form' },
							h('style', null, css),
							h('p', { className: 'dsh-es-note' }, t('details')),
							h('p', { className: 'dsh-es-live' }, t('live')),
							!writable && h('p', { role: 'status' }, t('readOnly')),
							h('form', { onSubmit: save, className: 'dsh-es-form' },
								FIELDS.map(field),
								h('div', { className: 'dsh-es-actions' },
									h('button', { type: 'submit', disabled: disabled || draft === null }, t(busy ? 'saving' : 'save'))),
							),
							notice && h('p', { role: failed ? 'alert' : 'status', className: `dsh-es-note${failed ? ' dsh-es-error' : ''}` }, notice),
							h('div', { className: 'dsh-es-current' },
								h('span', null, `${t('current')}：`),
								FIELDS.map((spec) => h('span', { key: spec.key }, h('b', null, spec.label), ' = ', String(current(spec)))),
							),
						);
					}
					ready.slots.inject('plugins.bundle.config', () => ready.slots.register({
						name: 'plugins.bundle.config',
						key: 'dsh-es',
					}, Settings));
				});
			},
		};
	},
});

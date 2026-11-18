/**
 * Browser half of dsh-es: the settings page for `windowSize`.
 *
 * The tool itself lives in the Host half (lib/index.js); this module only draws
 * one number field on the plugin's page under Settings → Plugins. `windowSize`
 * is a volatile config field, so a save reaches the running plugin without a
 * restart and the next `es_search` call uses the new window.
 */
window.__ModuleLoader__.load({
	id: 'dsh-es',
	factory(require) {
		const React = require('react');
		const h = React.createElement;
		const NS = 'dsh-es';
		const dictionaries = {
			zh: {
				windowSize: '每次返回条数（windowSize）',
				hint: '范围 1–1000。命中数超过该值时，es_search 只返回当前窗口内的结果；修改后下一次调用立即生效，无需重启。',
				save: '保存 windowSize',
				saving: '保存中…',
				saved: 'windowSize 已保存，下一次 es_search 生效。',
				rejected: '保存失败或配置已在别处变更。草稿已保留；请重新打开页面核对后再保存。',
				invalid: 'windowSize 必须是 1–1000 之间的整数。',
				readOnly: '配置不可用或当前连接不允许写入。',
				details: 'es_search 通过 Everything 的 es.exe 索引全盘搜索文件名；这里控制单次搜索向 Agent 返回多少条命中记录（每条含路径与所请求的列）。',
				current: '当前生效值：',
			},
			en: {
				windowSize: 'Results per call (windowSize)',
				hint: '1–1000. When there are more matches, es_search returns only the requested window; a change applies to the next call without a restart.',
				save: 'Save windowSize',
				saving: 'Saving…',
				saved: 'windowSize saved; the next es_search uses it.',
				rejected: 'Save failed or settings changed elsewhere. Your draft was kept; reopen this page to review before saving again.',
				invalid: 'windowSize must be an integer between 1 and 1000.',
				readOnly: 'Settings are unavailable or this connection is read-only.',
				details: 'es_search searches file names across every indexed volume through Everything es.exe; this controls how many hits one call returns to the agent (each with its path and the requested columns).',
				current: 'Current value: ',
			},
		};
		const css = `
			.dsh-es-form{display:flex;flex-direction:column;gap:16px;color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.6;max-width:680px;overflow-wrap:anywhere}
			.dsh-es-form label{display:flex;flex-direction:column;gap:8px;font-weight:500}
			.dsh-es-form input{box-sizing:border-box;width:100%;min-height:40px;padding:8px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-weight:400}
			.dsh-es-form input:focus-visible,.dsh-es-form button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
			.dsh-es-form p{margin:0;color:var(--dsw-alias-label-secondary);font-weight:400}
			.dsh-es-form .dsh-es-note{background:var(--dsw-alias-bg-layer-2);border-radius:8px;padding:10px 12px;font-size:13px}
			.dsh-es-form button{min-height:40px;padding:8px 14px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer}
			.dsh-es-form button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1)}
			.dsh-es-form button:disabled,.dsh-es-form input:disabled{opacity:.5;cursor:default}
			.dsh-es-form .dsh-es-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
			.dsh-es-form .dsh-es-error{color:var(--dsw-alias-state-error-primary)}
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
						const current = values.windowSize ?? 100;
						const writable = state?.status === 'ready' && state?.writable;
						const disabled = busy || !writable;
						const edited = draft === null ? current : draft.value;
						const edit = (value) => {
							setDraft({ revision: state.revision, value });
							setNotice('');
							setFailed(false);
						};
						const save = async (event) => {
							event.preventDefault();
							if (draft === null) return;
							const value = Number(draft.value);
							if (!Number.isInteger(value) || value < 1 || value > 1000) {
								setFailed(true);
								setNotice(t('invalid'));
								return;
							}
							setBusy(true);
							setNotice('');
							setFailed(false);
							try {
								if (!await form.mutate([{ op: 'set', path: ['windowSize'], value }], draft.revision)) throw new Error('settings refused');
								setDraft(null);
								setNotice(t('saved'));
							} catch {
								setFailed(true);
								setNotice(t('rejected'));
							} finally {
								setBusy(false);
							}
						};
						return h('div', { className: 'dsh-es-form' },
							h('style', null, css),
							h('p', { className: 'dsh-es-note' }, t('details')),
							!writable && h('p', { role: 'status' }, t('readOnly')),
							h('form', { onSubmit: save, className: 'dsh-es-form' },
								h('label', { htmlFor: 'dsh-es-window-size' }, t('windowSize'),
									h('input', {
										id: 'dsh-es-window-size',
										type: 'number',
										min: 1,
										max: 1000,
										step: 1,
										value: edited,
										disabled,
										onChange: (event) => edit(event.target.value),
									})),
								h('p', { className: 'dsh-es-note' }, t('hint')),
								h('div', { className: 'dsh-es-actions' },
									h('button', { type: 'submit', disabled: disabled || draft === null }, t(busy ? 'saving' : 'save')),
									h('p', null, t('current') + String(current))),
							),
							notice && h('p', { role: failed ? 'alert' : 'status', className: `dsh-es-note${failed ? ' dsh-es-error' : ''}` }, notice),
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

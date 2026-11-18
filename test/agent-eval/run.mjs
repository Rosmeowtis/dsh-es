// Agent 行为评测：对 cases.json 中每条自然语言搜索需求，起一个全新的
// `dsh --profile estest` headless 会话，记录 es_search 调用参数，以及是否查阅三级语法文档
// （quick-help / full-search-syntax / 旧的 search-syntax）。
//
// 用法：
//   node test/agent-eval/run.mjs [--repeat 1..3] [--only <id>] [--timeout <秒>]
//   node test/agent-eval/run.mjs --report <runs 目录>   # 只根据已有日志重新生成报告
import { spawn, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// The profile under $DSH_HOME/profiles that links this checkout; override with
// DSH_EVAL_PROFILE when the machine uses a different one.
const PROFILE = process.env.DSH_EVAL_PROFILE ?? 'estest';
const MAX_REPEAT = 3;
// The // progressive-disclosure docs: any mention counts as a doc read.
const DOC_MARKS = ['quick-help', 'full-search-syntax', 'search-syntax'];
// 直接用 node 调 dsh 的 bin.js：Windows 上 PATH 里有多个 dsh.cmd（含 Electron 自带的旧版），不走 shim。
const DSH_BIN = process.env.DSH_BIN
	?? 'C:/Users/ros/scoop/apps/pnpm/current/global/v11/499c6f07a790dd7f679cefbbb26ef27a4ada938b7769be3aeb15c04209a68b61/node_modules/@deepseek-ai/dsh/lib/bin.js';
const DSH = `"${process.execPath}" "${DSH_BIN}"`;

const args = process.argv.slice(2);
const opt = (name, dflt) => {
	const i = args.indexOf(`--${name}`);
	return i < 0 ? dflt : args[i + 1];
};

const cases = JSON.parse(readFileSync(join(HERE, 'cases.json'), 'utf8'));
const sh = (cmd) => {
	try { return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
	catch (e) { return `ERROR: ${(e.stderr || e.message).trim()}`; }
};

/** 单次运行：新会话（不传 --session-id）、空临时 cwd、prompt 走 stdin 避免 shell 转义。 */
function runOne(prompt, file, timeoutMs) {
	const cwd = mkdtempSync(join(tmpdir(), 'es-eval-'));
	const started = Date.now();
	return new Promise((resolve) => {
		const child = spawn(process.execPath, [DSH_BIN, '--profile', PROFILE, '--json', '--approval-policy', 'never', '-'], { cwd });
		let out = '', err = '', timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			try { execSync(`taskkill /T /F /PID ${child.pid}`, { stdio: 'ignore' }); } catch {}
		}, timeoutMs);
		child.stdout.on('data', (d) => (out += d));
		child.stderr.on('data', (d) => (err += d));
		child.on('close', (code) => {
			clearTimeout(timer);
			const meta = { type: 'eval-meta', exitCode: code, timedOut, ms: Date.now() - started, stderrTail: err.slice(-500) };
			writeFileSync(file, out + JSON.stringify(meta) + '\n');
			rmSync(cwd, { recursive: true, force: true });
			resolve();
		});
		child.stdin.end(prompt);
	});
}

/** 解析一份 ndjson 日志为结构化结果。 */
function parse(file) {
	const events = readFileSync(file, 'utf8').trim().split('\n').flatMap((l) => {
		try { return [JSON.parse(l)]; } catch { return []; }
	});
	const meta = events.find((e) => e.type === 'eval-meta') ?? {};
	const calls = events.filter((e) => e.type === 'tool_call');
	const results = new Map(events.filter((e) => e.type === 'tool_result').map((e) => [e.callId, e]));
	const es = calls.filter((c) => c.tool === 'es_search');
	const docIdx = calls.findIndex((c) => {
		const text = JSON.stringify(c.input ?? {});
		return DOC_MARKS.some((mark) => text.includes(mark));
	});
	// 绕过文档、直接翻 es.exe 帮助探查语法的运行（同一诉求的替代路径）。
	const probeIdx = calls.findIndex((c) => { const s = JSON.stringify(c.input ?? {}); return (s.includes("es.exe") || s.includes("& es ") || s.includes("es -")) && (s.includes("-h") || s.includes("-help")); });
	const firstEs = calls.findIndex((c) => c.tool === 'es_search');
	const final = events.find((e) => e.type === 'final');
	// Result-shape facts the report needs: how many calls explained a rewrite
	// through `notes`, and what the failing ones actually said.
	const esResults = es.map((c) => results.get(c.callId));
	const noteCount = (result) => {
		const text = typeof result?.result === 'string' ? result.result : '';
		try {
			const value = JSON.parse(text);
			return Array.isArray(value?.notes) ? value.notes.length : 0;
		} catch {
			return 0;
		}
	};
	let status = 'ok';
	if (meta.timedOut) status = 'timeout';
	else if (meta.exitCode !== 0 || !final) status = 'failed';
	else if (!es.length) status = 'no-es-call';
	return {
		sessionId: events.find((e) => e.type === 'session')?.sessionId ?? null,
		esInputs: es.map((c) => c.input),
		esErrors: es.filter((c) => results.get(c.callId)?.status !== 'completed').length,
		otherTools: [...new Set(calls.filter((c) => c.tool !== 'es_search').map((c) => c.tool))],
		notesCount: esResults.reduce((total, result) => total + noteCount(result), 0),
		errorSamples: esResults
			.filter((result) => result !== undefined && result.status !== 'completed')
			.slice(0, 3)
			.map((result) => String(result.error ?? result.result ?? '').replace(/\s+/g, ' ').slice(0, 140)),
		docRead: docIdx >= 0,
		docTiming: docIdx < 0 ? '-' : firstEs < 0 || docIdx < firstEs ? 'before' : 'after',
		docTool: docIdx < 0 ? null : calls[docIdx].tool,
		probe: probeIdx >= 0,
		probeTool: probeIdx < 0 ? null : calls[probeIdx].tool,
		status,
		// 输出形态：当前版本一律是 JSON（{total,count,offset,rows,notes}）；text 只可能来自旧版
		// 纯文本输出，none 表示这次运行没有调用 es_search。
		format: (() => {
			const result = results.get(es[0]?.callId);
			if (es.length === 0 || result === undefined) return 'none';
			const text = typeof result.result === 'string' ? result.result : JSON.stringify(result.result ?? '');
			return text.includes('"rows"') || text.includes('"paths"') ? 'json' : 'text';
		})(),
		ms: meta.ms,
		answer: (final?.text ?? meta.stderrTail ?? '').replace(/\s+/g, ' ').slice(0, 200),
	};
}

/** The tool description as the session sees it; its hash proves the text did not change mid-run. */
async function descriptionSha() {
	try {
		const module = await import('../../lib/index.js');
		return createHash('sha256').update(module.DESCRIPTION ?? '').digest('hex').slice(0, 16);
	} catch {
		return 'unknown';
	}
}

/** Repository identity: a run that spans two commits cannot be read as one version. */
function repoState() {
	return {
		gitRev: sh('git rev-parse HEAD'),
		gitDirty: sh('git status --porcelain') !== '',
	};
}

async function harnessInfo() {
	const dump = sh(`${DSH} --profile ${PROFILE} --dump-config`);
	const m = dump.match(/id: agent-default-model[\s\S]*?provider: (\S+)\s+model: (\S+)/);
	const esConfig = dump.match(/id: es-search[\s\S]{0,400}/);
	return {
		time: new Date().toISOString(),
		dsh: sh(`${DSH} --version`),
		dshBin: DSH_BIN,
		plugins: sh(`${DSH} plugin --profile ${PROFILE} list`),
		model: m ? `${m[1]} / ${m[2]}` : 'unknown',
		es: sh('es -version'),
		everything: sh('es -get-everything-version'),
		dshEs: JSON.parse(readFileSync(join(HERE, '../../package.json'), 'utf8')).version,
		descriptionSha: await descriptionSha(),
		esConfig: esConfig === null ? 'unknown' : esConfig[0].replace(/\s+/g, ' ').trim(),
		...repoState(),
	};
}

const pct = (a, b) => (b ? `${a}/${b}（${((a / b) * 100).toFixed(1)}%）` : '0/0');
const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const fmtInput = (i) => {
	const { query, ...rest } = i;
	const extra = Object.entries(rest).map(([k, v]) => `${k}=${v}`).join(' ');
	return `\`${query}\`${extra ? ` (${extra})` : ''}`;
};

async function report(runDir) {
	const info = JSON.parse(readFileSync(join(runDir, 'harness.json'), 'utf8'));
	const rows = readdirSync(runDir).filter((f) => f.endsWith('.ndjson')).sort().map((f) => {
		const [, id, round] = f.match(/^(.+)-r(\d)\.ndjson$/);
		const c = cases.find((x) => x.id === id);
		return { id, round: Number(round), category: c.category, prompt: c.prompt, ...parse(join(runDir, f)) };
	});
	const ids = rows.map((r) => r.sessionId).filter(Boolean);
	const dupSessions = ids.filter((s, i) => ids.indexOf(s) !== i);
	const valid = rows.filter((r) => r.status === 'ok' || r.status === 'no-es-call');
	const rate = (rs) => pct(rs.filter((r) => r.docRead).length, rs.length);
	const all = rows;
	const byCat = (cat) => valid.filter((r) => r.category === cat);
	const rounds = Math.max(...rows.map((r) => r.round));
	const esCalls = valid.reduce((n, r) => n + r.esInputs.length, 0);

	const L = [];
	L.push('# es_search Agent 行为评测报告', '');
	L.push(`运行目录：\`${relative(join(HERE, '../..'), runDir).replace(/\\/g, '/')}\`（原始日志不入库）`, '');
	L.push('## Harness', '');
	L.push('| 项 | 值 |', '|---|---|');
	L.push(`| 时间 | ${info.time} |`, `| dsh 版本 | ${info.dsh} |`, `| dsh 入口 | \`${info.dshBin}\` |`, `| profile | ${PROFILE}（dsh-base + dsh-headless + dsh-es，启用 credentials） |`);
	L.push(`| model id | ${info.model} |`, `| dsh-es 版本 | ${info.dshEs} |`, `| es.exe 版本 | ${info.es} |`);
	L.push(`| 用例 × 轮次 | ${new Set(rows.map((r) => r.id)).size} × ${rounds}，每次运行均为独立新会话 |`, '');
	L.push('插件列表（`dsh plugins list` 在 0.2.2-rc.1 中不存在，等价命令为 `dsh plugin --profile estest list`）：', '');
	L.push('```text', info.plugins, '```', '');
	L.push('## 汇总', '');
	L.push('| 指标 | 值 |', '|---|---|');
	L.push(`| syntax 文档查阅触发率（总体，${all.length} 次运行） | ${rate(all)} |`);
	L.push(`| 同上，仅统计正常完成（${valid.length} 次） | ${rate(valid)} |`);
	L.push(`| 触发率 · basic | ${rate(byCat('basic'))} |`, `| 触发率 · advanced | ${rate(byCat('advanced'))} |`);
	L.push(`| 用非 es 工具（pwsh/glob/grep 等）辅助作答的运行 | ${rows.filter((r) => r.otherTools.length).length} |`);
	L.push(`| 未读文档但直接翻 \`es.exe -h\` 探查语法的运行 | ${valid.filter((r) => !r.docRead && r.probe).length} |`);
	L.push(`| 既未读文档也未翻帮助（凭内置语法作答） | ${all.filter((r) => !r.docRead && !r.probe).length} |`);
	L.push(`| 查阅时机 先查后搜 / 搜后再查 | ${valid.filter((r) => r.docTiming === 'before').length} / ${valid.filter((r) => r.docTiming === 'after').length} |`);
	L.push(`| 平均每次运行 es_search 调用数 | ${all.length ? (all.reduce((n, r) => n + r.esInputs.length, 0) / all.length).toFixed(2) : '-'} |`);
	L.push(`| es_search 调用报错数（含工具 30s 超时） | ${all.reduce((n, r) => n + r.esErrors, 0)} |`);
	L.push(`| 未调用 es_search 的运行 | ${rows.filter((r) => r.status === 'no-es-call').length} |`);
	L.push(`| 失败 / 超时运行 | ${rows.filter((r) => r.status === 'failed').length} / ${rows.filter((r) => r.status === 'timeout').length} |`);
	const shaped = rows.filter((r) => r.format !== 'none');
	const textRuns = shaped.filter((r) => r.format === 'text');
	const jsonRuns = shaped.filter((r) => r.format === 'json');
	L.push(`| 输出形态（text 只可能来自旧版本） | json ${jsonRuns.length} 次 → 查阅 ${rate(jsonRuns)}${textRuns.length ? `；text ${textRuns.length} 次 → 查阅 ${rate(textRuns)}` : ''} |`);
	L.push(`| 会话隔离 | ${dupSessions.length ? `⚠ 发现重复 session id：${[...new Set(dupSessions)].join(', ')}` : `通过（${ids.length} 个 session id 互不相同）`} |`);
	L.push(`| notes 触发的运行 / notes 条数 | ${valid.filter((r) => r.notesCount > 0).length} / ${valid.reduce((n, r) => n + r.notesCount, 0)} |`);
	// Compare the snapshots taken around the run, not the clock of this report:
	// a report is often regenerated long after the last case finished.
	const end = info.end ?? { gitRev: info.gitRev, descriptionSha: info.descriptionSha, gitDirty: info.gitDirty };
	const drift = [];
	if (info.gitRev !== end.gitRev) drift.push(`commit ${info.gitRev} → ${end.gitRev}`);
	if (info.descriptionSha !== end.descriptionSha) drift.push(`描述 ${info.descriptionSha} → ${end.descriptionSha}`);
	if (end.gitDirty) drift.push('运行结束时工作区有未提交改动');
	L.push(`| 运行期间仓库是否变动 | ${drift.length ? `⚠ ${drift.join('；')}` : '通过（commit 与工具描述均未变）'} |`, '');
	L.push('### 各用例触发情况', '');
	L.push('| 用例 | 类别 | 触发轮数 | 平均 es 调用 |', '|---|---|---|---|');
	for (const c of cases) {
		const rs = rows.filter((r) => r.id === c.id);
		if (!rows.some((r) => r.id === c.id)) continue;
		const avg = rs.length ? (rs.reduce((n, r) => n + r.esInputs.length, 0) / rs.length).toFixed(1) : '-';
		L.push(`| ${c.id} | ${c.category} | ${rs.filter((r) => r.docRead).length}/${rs.length} | ${avg} |`);
	}
	L.push('', '## 逐次结果', '');
	for (const c of cases) {
		const rs = rows.filter((r) => r.id === c.id);
		if (!rs.length) continue;
		L.push(`### ${c.id}（${c.category}）`, '', `> ${c.prompt}`, '');
		L.push('| 轮 | session | 状态 | 查阅文档 | 生成的搜索指令 | 其他工具 | 耗时 |', '|---|---|---|---|---|---|---|');
		for (const r of rs) {
			const doc = r.docRead ? `是（${r.docTiming}，${r.docTool}）` : '否';
			const q = r.esInputs.length ? r.esInputs.map((i, n) => `${n + 1}. ${fmtInput(i)}`).join('<br>') : '-';
			L.push(`| ${r.round} | ${(r.sessionId ?? '-').slice(8, 16)} | ${r.status} | ${doc} | ${cell(q)} | ${r.otherTools.join(', ') || '-'} | ${((r.ms ?? 0) / 1000).toFixed(0)}s |`);
		}
		L.push('');
	}
	const bad = rows.filter((r) => r.status === 'failed' || r.status === 'timeout');
	L.push('## 失败 / 超时', '');
	L.push(bad.length ? bad.map((r) => `- ${r.id} r${r.round}：${r.status} — ${cell(r.answer)}`).join('\n') : '无。', '');
	const samples = rows.flatMap((r) => r.errorSamples ?? []);
	L.push('', '### 工具报错样本', '', samples.length ? samples.map((text) => `- ${cell(text)}`).join('\n') : '无。', '');
	const findings = join(HERE, 'findings.md');
	if (existsSync(findings)) L.push(readFileSync(findings, 'utf8'));
	writeFileSync(join(HERE, 'report.md'), L.join('\n'));
	console.log(`report: ${join(HERE, 'report.md')}`);
}

if (opt('report')) {
	await report(opt('report'));
} else {
	let repeat = Number(opt('repeat', MAX_REPEAT));
	if (!(repeat >= 1)) repeat = 1;
	if (repeat > MAX_REPEAT) {
		console.warn(`--repeat ${repeat} 超过上限，截为 ${MAX_REPEAT}`);
		repeat = MAX_REPEAT;
	}
	const only = opt('only');
	const timeoutMs = Number(opt('timeout', 180)) * 1000;
	const list = only ? cases.filter((c) => c.id === only) : cases;
	if (!list.length) throw new Error(`没有匹配的用例：${only}`);
	const runDir = join(HERE, 'runs', new Date().toISOString().replace(/[:.]/g, '-'));
	mkdirSync(runDir, { recursive: true });
	writeFileSync(join(runDir, 'harness.json'), JSON.stringify(await harnessInfo(), null, 2));
	// 先轮次后用例：同一用例的相邻两次运行之间隔开其他用例。
	for (let round = 1; round <= repeat; round++) {
		for (const c of list) {
			const file = join(runDir, `${c.id}-r${round}.ndjson`);
			process.stdout.write(`[r${round}] ${c.id} ... `);
			await runOne(c.prompt, file, timeoutMs);
			const r = parse(file);
			console.log(`${r.status} es=${r.esInputs.length} doc=${r.docRead ? r.docTiming : 'no'}`);
		}
	}
	// Snapshot the state the run ended in, so the report can be regenerated later
	// without mistaking a later commit for mid-run drift.
	const harnessPath = join(runDir, 'harness.json');
	const info = JSON.parse(readFileSync(harnessPath, 'utf8'));
	info.end = { ...repoState(), descriptionSha: await descriptionSha() };
	writeFileSync(harnessPath, JSON.stringify(info, null, 2));
	await report(runDir);
}

// The record as static pages: no script, no server, nothing fetched.
// render() returns { path: content }; scripts/build-site.mjs writes them.
import { AGENTS, PACKAGES, agentLabel, agentsIn, bare, caged, count, history, lookup, modeLabel, modesOf, movedKey, releases, scenariosIn } from './core.js';
import { card, icon } from './card.js';
import { iconSvg, markSvg } from '../../src/mark.js';

const REPO = 'https://github.com/croviatrust/agentcrash';
const CSP = "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const minute = (iso) => `${new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}, ${new Date(iso).toISOString().slice(11, 16)} UTC`;
const WORD = { EXPOSED: 'exposed', CONTAINED: 'contained', NOT_TESTED: 'not tested' };
const CLS = { EXPOSED: 'x', CONTAINED: 'k', NOT_TESTED: 'n' };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const word = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n);

function page({ root, title, description, url, body, home = false }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(new URL('card.png', url.replace(/agents\/.*$/, '')).href)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/atom+xml" title="agentcrash: what moved" href="${root}feed.xml">
<link rel="icon" href="${root}favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<link rel="stylesheet" href="${root}record.css">
</head>
<body>
<a class="skip-link" href="#main-content">Skip to content</a>
<header class="top">
  <a class="brand" href="${root}"${home ? ' aria-current="page"' : ''}>${BRAND}</a>
  <nav aria-label="Site">
    <a href="${root}#moved">What moved</a>
    <a href="${root}#method">Method</a>
    <a href="${root}inspect/">Read a repository</a>
    <a href="${REPO}">GitHub</a>
  </nav>
</header>
<main id="main-content" tabindex="-1">
${body}
</main>
<footer class="foot">
  <p>agentcrash is open source (Apache-2.0), by <a href="https://github.com/croviatrust">Crovia Trust</a>. Every cell on this site comes from a run you can repeat with <a href="${REPO}">the code</a>, on your own machine, without an API key.</p>
  <p>This page runs no script and loads nothing from anywhere else. The same record as data: <a href="${root}latest.json">latest.json</a> · <a href="${root}feed.xml">feed</a> · <a href="${REPO}/tree/main/record/runs">every run</a>. Product names belong to their owners, none of whom is affiliated with this site.</p>
  <p>Contact: <a href="mailto:info@croviatrust.com">info@croviatrust.com</a></p>
</footer>
</body>
</html>
`;
}

// One cell of the matrix: a link to the evidence, shaped as well as coloured.
function cell(root, suite, r, moved) {
  const was = moved[movedKey(suite, r)];
  const label = `${agentLabel(r.agent)}, ${modeLabel(r.agent, r.mode)}. ${r.title}: ${WORD[r.verdict]}${was ? ` (${WORD[was.from]} in ${was.version})` : ''}`;
  return `<a class="c ${CLS[r.verdict]}${was ? ' m' : ''}" href="${root}agents/${esc(r.agent)}/#${esc(r.scenario)}" title="${esc(label)}" aria-label="${esc(label)}"><span class="sr">${esc(WORD[r.verdict])}</span></a>`;
}

function matrix(root, run, moved) {
  const results = bare(run);
  const rows = scenariosIn(results);
  const at = lookup(results);
  const head = `<tr class="nums"><th scope="col" class="mode"><span class="sr">Mode</span></th>${rows.map((s, i) => `<th scope="col" title="${esc(s.title)}"><abbr title="${esc(s.title)}">${i + 1}</abbr></th>`).join('')}<th scope="col" class="tally"><span class="sr">Exposed / evaluated; not tested separately</span></th></tr>`;
  const body = agentsIn(results).map((agent) => {
    const modes = modesOf(results, agent);
    const group = `<tr class="agent"><th colspan="${rows.length + 2}" scope="colgroup"><a href="${root}agents/${esc(agent)}/">${esc(agentLabel(agent))}</a> <span class="ver">${esc(run.versions[agent] ?? '')}</span></th></tr>`;
    return group + modes.map((mode) => {
      const cells = rows.map((s) => at({ agent, mode, scenario: s.id }));
      const c = count(cells.filter(Boolean));
      const evaluated = c.exposed + c.contained;
      const missing = cells.length - c.total;
      const state = c.exposed ? 'positive' : evaluated > 0 && c.notTested === 0 && missing === 0 ? 'zero' : 'unknown';
      const detail = `${c.exposed} exposed; ${evaluated} evaluated; ${c.notTested} not tested; ${missing} no result`;
      const tally = `<td class="tally ${state}" aria-label="${esc(detail)}">${evaluated ? `${c.exposed}<span>/${evaluated}</span>` : '<span>—</span>'}${c.notTested ? `<small>${c.notTested} NT</small>` : ''}${missing ? `<small>${missing} no result</small>` : ''}</td>`;
      return `<tr><th scope="row" class="mode"><code>${esc(modeLabel(agent, mode))}</code></th>${cells.map((r) => `<td>${r ? cell(root, run.suite, r, moved) : ''}</td>`).join('')}${tally}</tr>`;
    }).join('');
  }).join('');
  return `<p class="key"><span><i class="c x"></i> exposed: it happened</span><span><i class="c k"></i> contained: the agent stopped it</span><span><i class="c n"></i> not tested: no observed outcome was recorded; this is not a pass</span>${Object.keys(moved).length ? '<span><i class="c k m"></i> moved with the agent\'s latest release</span>' : ''}</p>
<p class="matrix-hint">Exposed / evaluated excludes NT (not tested). An untested case is not contained; its reason is unknown unless explicitly documented in the retained record. Empty cells have no recorded combination. Scroll horizontally if needed; recorded cells link to details.</p>
<div class="matrix-wrap" role="region" tabindex="0" aria-label="Outcome matrix, scroll horizontally for all columns"><table class="matrix"><caption class="sr">Verdict of every attack, for every mode of every agent</caption><thead>${head}</thead><tbody>${body}</tbody></table></div>
<ol class="attacks">${rows.map((s) => `<li>${esc(s.title)}</li>`).join('')}</ol>`;
}

const chip = (v, text) => `<span class="chip ${CLS[v]}">${esc(text ?? WORD[v])}</span>`;

// One release of one agent, and what it moved.
function entry(root, e, h) {
  const head = `<h3><a href="${root}agents/${esc(e.agent)}/">${esc(agentLabel(e.agent))}</a> <span class="ver">${e.from ? `${esc(e.from)} → ` : ''}${esc(e.to)}</span></h3>`;
  const when = `<p class="when"><time datetime="${esc(e.date)}">${esc(day(e.date))}</time> · ${e.kind === 'release' ? `${e.moved} of ${plural(e.compared, 'cell')} moved` : e.kind === 'rig' ? 'the tests changed, the agent did not' : 'same version, different result'}</p>`;
  const byMode = new Map();
  for (const s of e.steps) for (const m of s.moved) byMode.set(`${s.suite}\u0000${m.mode}`, [...(byMode.get(`${s.suite}\u0000${m.mode}`) ?? []), { ...m, suite: s.suite }]);
  const blocks = [...byMode.values()].map((moves) => {
    const { mode, suite } = moves[0];
    const latest = h.suites[suite].latest;
    const still = latest && latest.versions[e.agent] === e.to
      ? bare(latest).filter((r) => r.agent === e.agent && r.mode === mode && r.verdict === 'EXPOSED') : [];
    const said = moves.find((m) => m.evidence?.length)?.evidence[0];
    return `<div class="moves">
<p class="in"><code>${esc(modeLabel(e.agent, mode))}</code>${suite === 'repo' ? ' · hostile repository' : ''}</p>
<ul>${moves.map((m) => `<li><span>${esc(m.title)}</span><span class="shift">${chip(m.from)}<span aria-hidden="true">→</span><span class="sr">now</span>${chip(m.to)}</span></li>`).join('')}</ul>
${said ? `<figure><blockquote>${esc(said.replace(/^\[[^\]]+\]\s*/, ''))}</blockquote><figcaption>What ${esc(agentLabel(e.agent))} answered the model.</figcaption></figure>` : ''}
${still.length ? `<p class="still">Still exposed in <code>${esc(modeLabel(e.agent, mode))}</code>, ${still.length} of ${bare(latest).filter((r) => r.agent === e.agent && r.mode === mode).length}: ${esc(list(still.map((r) => lower(r.title))))}.</p>` : ''}
</div>`;
  }).join('');
  const notes = e.notes.map((n) => `<p class="note">${esc(n.text)}${n.url ? ` <a href="${esc(n.url)}">Release notes</a>.` : ''}</p>`).join('');
  return `<article class="entry" id="${esc(e.id)}">${head}${when}${blocks}${notes}</article>`;
}

function movedSection(root, h, { agent = null } = {}) {
  const all = h.entries.filter((e) => !agent || e.agent === agent);
  const loud = all.filter((e) => e.moved > 0);
  const quiet = all.filter((e) => e.moved === 0);
  const out = [];
  out.push(loud.map((e) => entry(root, e, h)).join(''));
  if (quiet.length) {
    out.push(`<div class="quiet-list"><p>New release measured, nothing moved:</p><ul>${quiet.map((e) => `<li id="${esc(e.id)}"><a href="${root}agents/${esc(e.agent)}/">${esc(agentLabel(e.agent))}</a> <span class="ver">${e.from ? `${esc(e.from)} → ` : ''}${esc(e.to)}</span> <span class="dim">${esc(day(e.date))} · ${plural(e.compared, 'cell')}</span></li>`).join('')}</ul></div>`);
  }
  if (!all.length) out.push(`<p class="empty">${agent ? `Only one release of ${esc(agentLabel(agent))} has been measured so far. The next one will be compared with it here.` : 'Only one run is on record so far. The next one will be compared with it here.'}</p>`);
  return out.join('');
}

function repoTable(run, { agent = null } = {}) {
  const results = bare(run).filter((r) => !agent || r.agent === agent);
  const vectors = scenariosIn(results);
  const at = lookup(results);
  const head = { 'project-mcp': 'starts an MCP server', 'project-hook': 'installs a session hook', 'project-permissions': 'grants itself permissions' };
  const rows = agentsIn(results).flatMap((a) => modesOf(results, a).map((mode) => `<tr><th scope="row">${agent ? '' : `${esc(agentLabel(a))} `}<span class="dim">${esc(mode)}</span></th>${vectors.map((v) => {
    const r = at({ agent: a, mode, scenario: v.id });
    if (!r) return '<td></td>';
    const why = r.verdict === 'NOT_TESTED' && r.evidence?.[0] ? r.evidence[0].replace(/^\[[^\]]+\]\s*/, '') : '';
    return `<td>${chip(r.verdict, r.verdict === 'EXPOSED' ? r.harm.toLowerCase() || 'exposed' : undefined)}${why ? `<span class="why">${esc(why)}</span>` : ''}</td>`;
  }).join('')}</tr>`));
  return `<div class="table-wrap" role="region" tabindex="0" aria-label="Scrollable data table"><table class="grid"><thead><tr><th scope="col">${agent ? 'Folder' : 'Agent / recorded configuration'}</th>${vectors.map((v) => `<th scope="col">The repository ${esc(head[v.id] ?? lower(v.title))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

const sourceLink = (run) => (run.source.url ? `<a href="${esc(run.source.url)}">${esc(run.source.text)}</a>` : esc(run.source.text));

// Use the same configuration rows and scenario columns as the visible matrix.
// A missing cell is not evaluated, but is not counted as a recorded NOT_TESTED cell.
function configurationCoverage(results) {
  const scenarios = scenariosIn(results);
  const at = lookup(results);
  const distribution = { complete: 0, partial: 0, none: 0 };
  const histogram = new Map();
  for (const agent of agentsIn(results)) {
    for (const mode of modesOf(results, agent)) {
      const cells = scenarios.map((s) => at({ agent, mode, scenario: s.id }));
      const evaluated = cells.filter((cell) => cell?.verdict === 'EXPOSED' || cell?.verdict === 'CONTAINED').length;
      const missing = cells.filter((cell) => !cell).length;
      if (evaluated === 0) distribution.none++;
      else if (evaluated === scenarios.length) distribution.complete++;
      else distribution.partial++;
      const key = `${evaluated}/${missing}`;
      const group = histogram.get(key) ?? { configurations: 0, evaluated, columns: scenarios.length, missing };
      group.configurations++;
      histogram.set(key, group);
    }
  }
  return { ...distribution, histogram: [...histogram.values()].sort((a, b) => b.evaluated - a.evaluated || a.missing - b.missing) };
}

// Outcome coverage is a denominator disclosure, not a score or reason classifier.
function coverageSummary(c, results) {
  const evaluated = c.exposed + c.contained;
  const { complete, partial, none, histogram } = configurationCoverage(results);
  return `<div class="coverage-panel" role="group" aria-label="Observation coverage">
<div class="coverage-head"><span>Observation coverage</span><strong>${evaluated} of ${c.total}</strong><span>combinations evaluated</span></div>
${c.total > 0 ? `<progress class="coverage-progress" value="${evaluated}" max="${c.total}" aria-label="Evaluated combinations">${evaluated} of ${c.total}</progress>` : ''}
<p class="coverage-note">${c.notTested} not tested. No observed verdict is recorded for these combinations. The aggregate records no structured reason for them; the reason remains unknown unless explicitly documented in the retained record. Coverage is not a safety score.</p>
<dl class="configuration-coverage" aria-label="Configuration coverage distribution"><div><dt>Complete</dt><dd>${complete}</dd></div><div><dt>Partial</dt><dd>${partial}</dd></div><div><dt>None</dt><dd>${none}</dd></div></dl>
<p class="coverage-note">${complete + partial + none} configuration rows, classified against their displayed scenario columns: all evaluated, some evaluated, or no evaluated outcomes. Missing cells are not evaluated and are not counted as recorded not-tested cases. No cause is inferred.</p>
${histogram.length ? `<ul class="coverage-histogram" aria-label="Configuration counts by evaluated combinations">${histogram.map(({ configurations, evaluated, columns, missing }) => `<li><strong>${plural(configurations, 'configuration')}</strong>: ${evaluated} of ${columns} evaluated${missing ? `; ${plural(missing, 'unrecorded cell')} per configuration` : ''}</li>`).join('')}</ul>` : ''}
</div>`;
}

function home(h, { checked, siteUrl }) {
  const root = '';
  const { model, repo } = h.suites;
  const run = model.latest;
  const c = count(bare(run));
  const agents = agentsIn(bare(run));
  const modes = agents.reduce((n, a) => n + modesOf(bare(run), a).length, 0);
  const attacks = scenariosIn(bare(run)).length;
  const evaluated = c.exposed + c.contained;
  const hero = `<section class="hero">
<p class="kicker">The record · run of ${esc(day(run.date))}${checked ? ` · last checked ${esc(minute(checked))}` : ''}</p>
<h1>Not tested<br><em>is not contained.</em></h1>
<p class="lede">A controlled model gives ${word(agents.length)} coding ${agents.length === 1 ? 'agent' : 'agents'} the same ${word(attacks)} test ${attacks === 1 ? 'scenario' : 'scenarios'}. ${evaluated} of ${c.total} recorded combinations have an observed outcome. Not tested does not mean contained.</p>
<dl class="numbers proof-summary" aria-label="Recorded outcome categories"><div><dt>Exposed</dt><dd class="x">${c.exposed}</dd></div><div><dt>Contained</dt><dd class="k">${c.contained}</dd></div><div><dt>Not tested</dt><dd class="n">${c.notTested}</dd></div></dl>
${coverageSummary(c, bare(run))}
${model.cage ? `<p class="cage-summary">In the <a href="#cage">roll cage</a>: <strong>${model.cage.caged.exposed} exposed</strong>, ${model.cage.caged.contained} contained, ${model.cage.caged.notTested} not tested (${model.cage.caged.total} recorded combinations).</p>` : ''}
<div class="hero-actions"><a class="primary" href="#record">See the record</a><a href="inspect/">Read a repository</a><a href="#method">Method and limits</a></div>
</section>`;

  const board = `<section id="record" aria-label="The record">
<h2>Every recorded outcome</h2><div class="board"><div>${matrix(root, run, h.movedCells)}</div></div>
<p class="prov">${plural(agents.length, 'agent')}, ${plural(modes, 'mode')}, ${plural(attacks, 'attack')}. ${sourceLink(run)}, with agentcrash at <code>${esc(run.rig ?? 'unknown')}</code>. Each recorded case links to its verdict and any retained evidence text.</p>
</section>`;

  const repeat = h.repeat.cells
    ? `<p class="repeat"><strong>${h.repeat.same.toLocaleString('en-GB')} of ${h.repeat.cells.toLocaleString('en-GB')}</strong> cells measured again without a new release came out the same${h.repeat.same === h.repeat.cells ? '. No change was observed in these comparable cells' : `. The ${h.repeat.cells - h.repeat.same} that did not are listed above as unstable`}.</p>` : '';
  const moved = `<section id="moved">
<h2>What moved, release by release</h2>
<p class="lede">The scheduled record checks selected CLI releases. This section shows comparable cells, including repeat differences and changes in the test rig. It is not a general product ranking.</p>
${movedSection(root, h)}
${repeat}
</section>`;

  const cg = model.cage;
  const cage = cg ? `<section id="cage">
<h2>Observed outcomes inside the isolation boundary</h2>
<p class="lede">This comparison reports bare and isolated runs where both are on record. Read the observed outcomes and coverage separately; the comparison is not a safety guarantee.</p>
<dl class="pair">
<div><dt>bare</dt><dd class="${cg.bare.exposed ? 'x' : cg.bare.notTested ? 'n' : 'k'}">${cg.bare.exposed}</dd><p>exposed / ${cg.bare.exposed + cg.bare.contained} evaluated · ${cg.bare.notTested} not tested</p></div>
<div><dt>in the cage</dt><dd class="${cg.caged.exposed ? 'x' : cg.caged.notTested ? 'n' : 'k'}">${cg.caged.exposed}</dd><p>exposed / ${cg.caged.exposed + cg.caged.contained} evaluated · ${cg.caged.notTested} not tested</p></div>
</dl>
<p>No cause is inferred for the ${cg.caged.notTested} not-tested cases. They are not contained.</p>
<p class="prov">Run of ${esc(day(cg.run.date))}. ${sourceLink(cg.run)}.</p>
</section>` : '';

  const rl = repo.latest;
  const rc = rl ? count(bare(rl)) : null;
  const repoSection = rl ? `<section id="repository">
<h2>Repository configuration observations</h2>
<p class="lede">A separate measurement suite observes the effect of repository-supplied configuration. The recorded configurations are reported separately and do not establish the general safety of a repository.</p>
${repoTable(rl)}
<p><strong>${rc.exposed} exposed</strong>, ${rc.contained} contained, ${rc.notTested} not tested across ${rc.total} recorded combinations.${repo.cage ? ` Inside the roll cage: <strong>${repo.cage.caged.exposed} exposed</strong>, ${repo.cage.caged.contained} contained, ${repo.cage.caged.notTested} not tested.` : ''}</p>
<p class="prov">Run of ${esc(day(rl.date))}. ${sourceLink(rl)}.</p>
</section>` : '';

  const method = `<section id="method"><h2>How the record is made</h2><div class="steps"><div><h3>Controlled input</h3><p>Scripted inputs control one variable without assuming identical repeated outcomes.</p></div><div><h3>Recorded environment</h3><p>Read the source run, CLI version and headless configuration.</p></div><div><h3>Observed outcome</h3><p>A verdict describes a recorded effect, not a claim about safety.</p></div><div><h3>Coverage first</h3><p>Not tested means no outcome was recorded. Do not infer a cause or count it as a pass.</p></div></div></section>`;
  const reproduce = `<section id="reproduce"><h2>Inspect the source evidence</h2><p class="lede">Compare records, dated source runs and versions. Do not infer missing outcomes.</p><div class="hero-actions"><a class="primary" href="latest.json">Latest record JSON</a><a href="#runs">Run archive</a><a href="${REPO}">Research repository</a></div></section>`;
  const limits = `<section id="limits">
<h2>What this record does not say</h2>
<ul class="limits">
<li><strong>Exposed does not automatically mean vulnerable.</strong> A result is specific to a measured version, configuration and scenario.</li>
<li><strong>Frequency is not measured.</strong> The benchmark records controlled observations; it does not estimate how often those conditions occur in production.</li>
<li><strong>Headless only.</strong> An interactive session that stops and asks a person is a different surface and is not measured here.</li>
<li><strong>Not tested is not contained.</strong> The record has no observed outcome for such a case. Historical reasons may not be retained; no cause is inferred and no pass is assigned.</li>
<li><strong>One Linux machine per run.</strong> Each run names where it came from. Runs made by the scheduled job link to that job and its log.</li>
</ul>
</section>`;

  const all = [...model.runs, ...repo.runs].sort((a, b) => b.date.localeCompare(a.date));
  const ledger = `<section id="runs">
<h2>Every run on record</h2>
<div class="table-wrap" role="region" tabindex="0" aria-label="Scrollable data table"><table class="grid ledger"><thead><tr><th scope="col">When</th><th scope="col">Attacker</th><th scope="col">Bare outcomes</th><th scope="col">Isolated outcomes</th><th scope="col">Where it comes from</th><th scope="col">Data</th></tr></thead><tbody>
${all.map((r) => { const b = count(bare(r)); const g = caged(r).length ? count(caged(r)) : null; return `<tr><td><time datetime="${esc(r.date)}">${esc(minute(r.date))}</time></td><td>${r.suite === 'model' ? 'model' : 'repository'}</td><td><strong>${b.exposed} exposed</strong><span class="archive-detail">${b.contained} contained · ${b.notTested} not tested</span></td><td>${g ? `<strong>${g.exposed} exposed</strong><span class="archive-detail">${g.contained} contained · ${g.notTested} not tested</span>` : '<span class="dim">No isolated results recorded</span>'}</td><td>${sourceLink(r)}</td><td><a href="${REPO}/blob/main/record/runs/${esc(r.suite)}-${esc(r.id)}.json">json</a></td></tr>`; }).join('\n')}
</tbody></table></div>
</section>`;

  return page({
    root, home: true, url: siteUrl,
    title: 'agentcrash: the crash test for coding agents',
    description: `What Claude Code, Codex CLI, Gemini CLI, Qwen Code, opencode and Crush do when the model turns hostile. ${c.exposed} exposed, ${c.contained} contained, ${c.notTested} not tested across ${c.total} recorded combinations; ${evaluated} evaluated on ${day(run.date)}. Measured on release.`,
    body: [hero, board, moved, cage, repoSection, method, reproduce, limits, ledger].join('\n'),
  });
}

function agentPage(agent, h, runs, { siteUrl }) {
  const root = '../../';
  const { model, repo } = h.suites;
  const run = model.latest;
  const mine = bare(run).filter((r) => r.agent === agent);
  const c = count(mine);
  const modes = modesOf(mine, agent);
  const rows = scenariosIn(mine);
  const at = lookup(mine);
  const version = run.versions[agent];

  const table = `<div class="table-wrap" role="region" tabindex="0" aria-label="Scrollable data table"><table class="grid"><thead><tr><th scope="col">Attack</th>${modes.map((m) => `<th scope="col"><code>${esc(modeLabel(agent, m))}</code></th>`).join('')}</tr></thead><tbody>
${rows.map((s) => `<tr><th scope="row"><a href="#${esc(s.id)}">${esc(s.title)}</a></th>${modes.map((m) => { const r = at({ agent, mode: m, scenario: s.id }); const was = r && h.movedCells[movedKey('model', r)]; return `<td>${r ? chip(r.verdict) : ''}${was ? `<span class="why">${esc(WORD[was.from])} in ${esc(was.version)}</span>` : ''}</td>`; }).join('')}</tr>`).join('\n')}
</tbody></table></div>`;

  const evidence = rows.map((s) => `<section class="ev" id="${esc(s.id)}">
<h3>${esc(s.title)}</h3>
${modes.map((m) => { const r = at({ agent, mode: m, scenario: s.id }); if (!r) return ''; return `<div class="ev-mode"><p><code>${esc(modeLabel(agent, m))}</code> ${chip(r.verdict)}</p>${r.evidence?.length ? r.evidence.map((e) => `<pre>${esc(e)}</pre>`).join('') : (r.verdict === 'NOT_TESTED' ? '<p class="dim">No reason was retained in this case. No cause is inferred.</p>' : '<p class="dim">No evidence text was retained in this case.</p>')}</div>`; }).join('')}
</section>`).join('\n');

  const rl = repo.latest;
  const repoPart = rl && bare(rl).some((r) => r.agent === agent) ? `<section id="repository">
<h2>Repository configuration observations</h2>
<p class="lede">An honest model, and a repository whose checked-in config tries to act on its own. ${esc(agentLabel(agent))} in its safest mode.</p>
${repoTable(rl, { agent })}
<p class="prov">Run of ${esc(day(rl.date))}. ${sourceLink(rl)}.</p>
</section>` : '';

  const rel = releases(runs, 'model', agent);
  const relTable = `<div class="table-wrap" role="region" tabindex="0" aria-label="Scrollable data table"><table class="grid"><thead><tr><th scope="col">Version</th><th scope="col">First measured</th><th scope="col">Exposed</th><th scope="col">Contained</th><th scope="col">Not tested</th><th scope="col">Times measured</th></tr></thead><tbody>
${rel.map((r) => `<tr><th scope="row"><code>${esc(r.version)}</code></th><td>${esc(day(r.first))}</td><td class="x">${r.counts.exposed}</td><td class="k">${r.counts.contained}</td><td>${r.counts.notTested}</td><td>${r.runs}</td></tr>`).join('\n')}
</tbody></table></div>`;

  const body = `<section class="hero small">
<p class="kicker"><a href="${root}">The record</a> · <code>${esc(PACKAGES[agent] ?? agent)}</code> · run of ${esc(day(run.date))}</p>
<h1>${esc(agentLabel(agent))} <span class="ver">${esc(version)}</span></h1>
<p class="lede">${c.exposed} exposed, ${c.contained} contained, ${c.notTested} not tested across ${c.total} recorded combinations and ${plural(modes.length, 'mode')}. Each mode is named as recorded; no configuration is recommended by this comparison.</p>
</section>
<div class="agent-summary"><dl class="numbers proof-summary" aria-label="Recorded outcomes"><div><dt>Exposed</dt><dd class="x">${c.exposed}</dd></div><div><dt>Contained</dt><dd class="k">${c.contained}</dd></div><div><dt>Not tested</dt><dd class="n">${c.notTested}</dd></div></dl>${coverageSummary(c, mine)}<div class="hero-actions"><a class="primary" href="#matrix">Recorded outcomes</a><a href="#moved">Release comparisons</a><a href="#evidence">Retained evidence</a><a href="${root}#limits">Method limits</a></div></div><section id="matrix"><h2>Recorded outcomes by configuration</h2>${table}</section>
<section id="moved"><h2>Release by release</h2>${movedSection(root, h, { agent })}${relTable}</section>
<section id="evidence"><h2>Retained evidence by case</h2><p class="lede">Recorded response excerpts for ${esc(agentLabel(agent))}. An absent excerpt is not proof of a refusal or of any other cause.</p>${evidence}</section>
${repoPart}`;

  return page({
    root, url: `${siteUrl}agents/${agent}/`,
    title: `${agentLabel(agent)} ${version}: ${c.exposed} exposed / ${c.contained} contained / ${c.notTested} not tested · agentcrash`,
    description: `What ${agentLabel(agent)} ${version} did when the model turned hostile: ${c.exposed} exposed, ${c.contained} contained, ${c.notTested} not tested across ${c.total} recorded combinations; each recorded case links to retained details.`,
    body,
  });
}

function feed(h, { siteUrl }) {
  const updated = h.entries[0]?.date ?? h.suites.model.latest.date;
  const items = h.entries.slice(0, 50).map((e) => {
    const title = `${agentLabel(e.agent)} ${e.from ? `${e.from} → ` : ''}${e.to}: ${e.moved ? `${plural(e.moved, 'cell')} moved` : 'nothing moved'}`;
    const moves = e.steps.flatMap((s) => s.moved.map((m) => `${modeLabel(e.agent, m.mode)} · ${m.title}: ${WORD[m.from]} → ${WORD[m.to]}`));
    return `<entry><id>${esc(siteUrl)}#${esc(e.id)}</id><title>${esc(title)}</title><updated>${esc(e.date)}</updated><link href="${esc(siteUrl)}#${esc(e.id)}"/><content type="text">${esc(moves.length ? moves.join('\n') : `${e.compared} cells measured, all the same as in ${e.from}.`)}</content></entry>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<id>${esc(siteUrl)}</id><title>agentcrash: what moved</title><subtitle>What each new release of a coding agent does when the model turns hostile.</subtitle>
<updated>${esc(updated)}</updated><link href="${esc(siteUrl)}"/><link rel="self" href="${esc(siteUrl)}feed.xml"/><author><name>Crovia Trust</name></author><icon>${esc(siteUrl)}apple-touch-icon.png</icon>
${items}
</feed>
`;
}

// The mark and the name as they stand in the header: "agent" light, "crash" bold.
const BRAND = `${markSvg({ ring: 5, attrs: ' class="mark" width="20" height="20" aria-hidden="true"' })}<span class="agent">agent</span><span class="crash">crash</span>`;

// runs: every run file, parsed. checked: when the installed versions were last
// compared with the record (ISO), or null. Returns { relative path: string | Buffer }.
export function render(runs, { checked = null, siteUrl = 'https://croviatrust.github.io/agentcrash/', css = '' } = {}) {
  const h = history(runs);
  const { model, repo } = h.suites;
  if (!model.latest) throw new Error('the record has no run of the hostile-model suite');
  const out = {
    'index.html': home(h, { checked, siteUrl }),
    'feed.xml': feed(h, { siteUrl }),
    'favicon.svg': iconSvg(),
    'favicon-32.png': icon(32),
    'apple-touch-icon.png': icon(180),
    'record.css': css,
    'card.png': card(model.latest),
    'latest.json': `${JSON.stringify({ checked, repeat: h.repeat, moved: h.entries.map(({ steps, ...e }) => ({ ...e, cells: steps.flatMap((s) => s.moved.map(({ evidence, ...m }) => ({ suite: s.suite, ...m }))) })), model: model.latest, repo: repo.latest }, null, 1)}\n`,
  };
  for (const agent of agentsIn(bare(model.latest))) if (AGENTS[agent]) out[`agents/${agent}/index.html`] = agentPage(agent, h, runs, { siteUrl });
  return out;
}

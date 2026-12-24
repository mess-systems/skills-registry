// SPDX-License-Identifier: Apache-2.0
// Static catalogue: one self-contained HTML file per audience, plus an "all" view for
// leaders and administrators. No server, no external assets; host it behind your SSO.
import { join } from "node:path";
import { rmSync } from "node:fs";
import { listReleases, loadIndex, readEvents, servedVersion, type GovernanceEvent, type IndexEntry, type SkillRelease } from "./registry.ts";
import { verifyRelease, type TrustPolicy } from "./sign.ts";
import { writeText } from "./util.ts";
import { marketplaceName, pluginName } from "./gen.ts";

export interface CatalogOptions { registry: string; out: string; trust: TrustPolicy; audiences?: string[] }

export const RISK_PLAIN: Record<string, string> = {
  "instruction-only": "Only written instructions; runs nothing by itself",
  "shell-execution": "Runs scripts on the employee's computer",
  "network-access": "Its scripts connect to the network",
  "credential-access": "Touches passwords, tokens or keys",
};
export const STATUS_PLAIN: Record<string, string> = {
  active: "Allowed",
  deprecated: "Being phased out; still works",
  archived: "Retired; no longer delivered",
  revoked: "Withdrawn; removed from every marketplace",
  yanked: "Yanked; removed from active delivery (retained for audit)",
};

interface CardData {
  id: string; name: string; namespace: string; description: string; owner: string; author?: string; reviewers: string[];
  approvedBy: string[]; audiences: { key: string; description: string }[]; status: string; reason?: string; decidedBy?: string; decidedAt?: string; replacedBy?: string;
  version?: string; released?: string; risk: { level: string; classes: string[]; scripts: string[] };
  digest?: string; specDigest?: string; signature: string; signatureOk: boolean; source?: SkillRelease["spec"]["source"];
  files: { path: string; digest: string; size: number }[]; versions: IndexEntry["versions"]; plugin: string; marketplaces: string[];
}

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function buildCatalog(o: CatalogOptions): Promise<{ written: string[] }> {
  const index = loadIndex(o.registry);
  const releases = new Map(listReleases(o.registry).map((r) => [`${r.release.spec.id}@${r.release.spec.version}`, r]));
  const cards: CardData[] = [];
  for (const e of index.skills) {
    const v = servedVersion(e) ?? e.versions.at(-1)?.version;
    const r = v ? releases.get(`${e.id}@${v}`) : undefined;
    const ver = r ? await verifyRelease(r.dir, o.trust) : { ok: false, reason: "no release" };
    const s = r?.release.spec;
    cards.push({
      id: e.id, name: e.name, namespace: e.namespace, description: e.description, owner: e.owner, author: s?.author, reviewers: e.reviewers,
      approvedBy: s?.approvedBy ?? [], audiences: e.audiences.map((a) => ({ key: a, description: index.groups[a]?.description ?? a })),
      status: e.status, reason: e.reason ?? r?.release.status.reason, decidedBy: r?.release.status.changedBy, decidedAt: r?.release.status.changedAt, replacedBy: e.replacedBy, version: v, released: r?.release.metadata.createdAt,
      risk: s?.risk ?? { level: "unknown", classes: [], scripts: [] }, digest: s?.archive.digest, specDigest: r?.release.metadata.specDigest,
      signature: ver.reason, signatureOk: ver.ok, source: s?.source, files: s?.files ?? [], versions: e.versions,
      plugin: pluginName(e.id), marketplaces: e.audiences.map((a) => marketplaceName(index.registry.name, a)),
    });
  }
  const events = readEvents(o.registry).filter((ev) => ev.action !== "release-unchanged");
  rmSync(o.out, { recursive: true, force: true });
  const written: string[] = [];
  const views: { key: string; title: string; filter: (c: CardData) => boolean }[] = [
    { key: "all", title: "All skills (leaders and administrators)", filter: () => true },
    ...(o.audiences ?? Object.keys(index.groups)).sort().map((g) => ({
      key: g, title: `Skills for ${index.groups[g]?.description ?? g}`, filter: (c: CardData) => c.audiences.some((a) => a.key === g),
    })),
  ];
  for (const view of views) {
    const vis = cards.filter(view.filter);
    const ids = new Set(vis.map((c) => c.id));
    const evs = events.filter((ev) => ids.has(ev.id));
    const path = join(o.out, view.key, "index.html");
    writeText(path, renderHtml({ registry: index.registry, title: view.title, view: view.key, generatedAt: index.generatedAt, groups: index.groups, cards: vis, events: evs }));
    written.push(path);
  }
  writeText(join(o.out, "index.html"), `<!doctype html><meta charset="utf-8"><title>skills-registry catalogue</title><ul>${views.map((v) => `<li><a href="${v.key}/index.html">${esc(v.title)}</a></li>`).join("")}</ul>`);
  return { written };
}


function renderHtml(d: { registry: { name: string; owner: { name: string } }; title: string; view: string; generatedAt: string; groups: Record<string, { description: string }>; cards: CardData[]; events: GovernanceEvent[] }): string {
  const data = JSON.stringify({ ...d, riskPlain: RISK_PLAIN, statusPlain: STATUS_PLAIN }).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(d.registry.name)}: ${esc(d.title)}</title>
<style>
:root{--fg:#1b1f24;--muted:#57606a;--bg:#fff;--card:#f6f8fa;--line:#d0d7de;--ok:#1a7f37;--warn:#9a6700;--bad:#cf222e;--accent:#0b5cad}
*{box-sizing:border-box}body{font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--fg);background:var(--bg);margin:0}
header{padding:20px 28px;border-bottom:1px solid var(--line)}h1{font-size:22px;margin:0 0 4px}.muted{color:var(--muted)}
nav.tabs{display:flex;gap:8px;padding:12px 28px;border-bottom:1px solid var(--line)}nav.tabs button{font:inherit;padding:8px 14px;border:1px solid var(--line);background:var(--card);border-radius:8px;cursor:pointer}
nav.tabs button[aria-selected=true]{background:var(--accent);color:#fff;border-color:var(--accent)}
.filters{display:flex;flex-wrap:wrap;gap:10px;padding:12px 28px}.filters input,.filters select{font:inherit;padding:6px 10px;border:1px solid var(--line);border-radius:6px}
main{padding:0 28px 40px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:14px}
.card{border:1px solid var(--line);border-radius:10px;padding:14px 16px;background:var(--card)}.card h3{margin:0 0 6px;font-size:17px}
.pill{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;border:1px solid var(--line);margin:0 4px 4px 0;background:#fff}
.s-active{color:var(--ok)}.s-deprecated{color:var(--warn)}.s-revoked,.s-archived,.s-yanked{color:var(--bad)}.r-low{color:var(--ok)}.r-medium{color:var(--warn)}.r-high{color:var(--bad)}
dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:2px 10px;margin:8px 0}dt{color:var(--muted)}dd{margin:0;min-width:0;overflow-wrap:anywhere}.card{min-width:0}
code{overflow-wrap:anywhere;word-break:break-all}code,pre{font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace}pre{background:#fff;border:1px solid var(--line);border-radius:6px;padding:8px;overflow:auto}
table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid var(--line);padding:4px 6px;text-align:left;vertical-align:top}
.summary{display:flex;gap:14px;flex-wrap:wrap;margin:14px 0}.summary div{border:1px solid var(--line);border-radius:10px;padding:10px 14px;min-width:130px}.summary b{font-size:22px;display:block}
.hidden{display:none}
</style></head><body>
<header><h1>${esc(d.registry.name)} skills catalogue</h1><div class="muted">${esc(d.title)} · generated ${esc(d.generatedAt)} by skills-registry from mess.systems · maintained by ${esc(d.registry.owner.name)}</div></header>
<nav class="tabs" role="tablist"><button role="tab" id="tab-leaders" aria-selected="true">For leaders</button><button role="tab" id="tab-engineers" aria-selected="false">For engineers</button></nav>
<div class="filters"><input id="q" type="search" placeholder="Search skills" aria-label="Search">
<select id="f-aud" aria-label="Audience"><option value="">All audiences</option></select>
<select id="f-risk" aria-label="Risk"><option value="">Any risk</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
<select id="f-status" aria-label="Status"><option value="">Any status</option><option>active</option><option>deprecated</option><option>archived</option><option>yanked</option><option>revoked</option></select></div>
<main><section id="leaders"></section><section id="engineers" class="hidden"></section></main>
<script type="application/json" id="data">${data}</script>
<script>
const D=JSON.parse(document.getElementById('data').textContent);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const aud=document.getElementById('f-aud');Object.entries(D.groups).forEach(([k,g])=>{const o=document.createElement('option');o.value=k;o.textContent=g.description;aud.appendChild(o)});
const st={q:'',aud:'',risk:'',status:''};
function match(c){const t=(c.id+' '+c.description+' '+c.owner).toLowerCase();return(!st.q||t.includes(st.q))&&(!st.aud||c.audiences.some(a=>a.key===st.aud))&&(!st.risk||c.risk.level===st.risk)&&(!st.status||c.status===st.status)}
const date=s=>s?new Date(s).toISOString().slice(0,10):'';
function leaders(cs){
 const n=s=>D.cards.filter(c=>c.status===s).length;
 let h='<div class="summary"><div><b>'+n('active')+'</b>allowed</div><div><b>'+n('deprecated')+'</b>being phased out</div><div><b>'+n('revoked')+'</b>withdrawn</div><div><b>'+D.cards.filter(c=>c.risk.level==='high').length+'</b>high risk</div></div>';
 h+='<p class="muted">Three questions for every skill: who approved it, who can use it, and how to withdraw it.</p><div class="grid">';
 for(const c of cs){h+='<article class="card" data-id="'+e(c.id)+'"><h3>'+e(c.name)+'</h3><div><span class="pill s-'+e(c.status)+'">'+e(D.statusPlain[c.status]||c.status)+'</span><span class="pill r-'+e(c.risk.level)+'">'+e(c.risk.level)+' risk</span></div><p>'+e(c.description)+'</p><dl>'+
 '<dt>Owner</dt><dd>'+e(c.owner)+'</dd>'+
 '<dt>Author</dt><dd>'+e(c.author||'not recorded')+'</dd>'+
 '<dt>Who approved</dt><dd>'+(c.approvedBy.length?e(c.approvedBy.join(', ')):'reviewers of '+e(c.namespace)+': '+e(c.reviewers.join(', ')))+'</dd>'+
 '<dt>Who can use it</dt><dd>'+e(c.audiences.map(a=>a.description).join('; '))+'</dd>'+
 '<dt>What it can do</dt><dd>'+e(c.risk.classes.map(k=>D.riskPlain[k]||k).join('; '))+'</dd>'+
 '<dt>Last checked</dt><dd>'+e(date(c.released))+(c.signatureOk?' · signed':' · <span class="s-revoked">signature not verified</span>')+'</dd>'+
 (c.reason?'<dt>Why</dt><dd>'+e(c.reason)+(c.decidedBy?' ('+e(c.decidedBy)+(c.decidedAt?', '+e(date(c.decidedAt)):'')+')':'')+'</dd>':'')+(c.replacedBy?'<dt>Use instead</dt><dd>'+e(c.replacedBy)+'</dd>':'')+
 '<dt>How to withdraw</dt><dd>'+(c.status==='revoked'?'Already withdrawn.':'Open a PR setting status to revoked with a reason in skills-policy.yaml, or run <code>mess-skills revoke '+e(c.id)+' --reason "..."</code>. It disappears from every marketplace and from the MCP server without a restart.')+'</dd></dl></article>'}
 h+='</div><h2>Decision log</h2><table><tr><th>When</th><th>What</th><th>Skill</th><th>Who</th><th>Why</th></tr>';
 const W={release:'released',revoke:'withdrawn',yank:'yanked',status:'status changed',sign:'signed',pin:'pinned latest',export:'exported',import:'imported'};
 for(const ev of D.events.slice().reverse().filter(x=>x.action!=='sign'))h+='<tr><td>'+e(date(ev.at))+'</td><td>'+e(W[ev.action]||ev.action)+(ev.details&&ev.details.to?' → '+e(ev.details.to):'')+'</td><td>'+e(ev.id)+(ev.version?' '+e(ev.version):'')+'</td><td>'+e(ev.actor)+'</td><td>'+e(ev.reason||'')+'</td></tr>';
 return h+'</table>'}
function engineers(cs){
 let h='<div class="grid">';
 for(const c of cs){h+='<article class="card" data-id="'+e(c.id)+'"><h3><code>'+e(c.id)+'</code> '+e(c.version||'')+'</h3><div><span class="pill s-'+e(c.status)+'">'+e(c.status)+'</span><span class="pill r-'+e(c.risk.level)+'">risk '+e(c.risk.level)+'</span>'+c.risk.classes.map(k=>'<span class="pill">'+e(k)+'</span>').join('')+'</div><dl>'+
 '<dt>Archive</dt><dd><code>'+e(c.digest)+'</code></dd><dt>Spec</dt><dd><code>'+e(c.specDigest)+'</code></dd>'+
 '<dt>Signature</dt><dd>'+(c.signatureOk?'✔ ':'✘ ')+e(c.signature)+'</dd>'+
 '<dt>Author</dt><dd>'+e(c.author||'not recorded')+'</dd>'+
 '<dt>Source</dt><dd>'+e(c.source?((c.source.repository||'(local)')+' @ '+(c.source.commit||'?').slice(0,12)+' '+c.source.path):'')+'</dd>'+
 '<dt>Audiences</dt><dd>'+e(c.audiences.map(a=>a.key).join(', '))+'</dd>'+
 '<dt>Withdraw</dt><dd><code>mess-skills revoke '+e(c.id)+' --reason "..."</code>'+(c.version?' or <code>mess-skills yank '+e(c.id)+'@'+e(c.version)+' --reason "..."</code>':'')+'</dd>'+
 '<dt>Scripts</dt><dd>'+(c.risk.scripts.length?e(c.risk.scripts.join(', ')):'none')+'</dd></dl>'+
 (c.status==='active'||c.status==='deprecated'?'<pre>/plugin install '+e(c.plugin)+'@'+e(c.marketplaces[0])+'\\n# MCP: skill://'+e(c.id)+'/SKILL.md</pre>':'')+
 '<details><summary>Files ('+c.files.length+')</summary><table>'+c.files.map(f=>'<tr><td><code>'+e(f.path)+'</code></td><td>'+f.size+' B</td><td><code>'+e(f.digest.slice(0,23))+'…</code></td></tr>').join('')+'</table></details>'+
 '<details><summary>Versions ('+c.versions.length+')</summary><table>'+c.versions.map(v=>'<tr><td>'+e(v.version)+'</td><td>'+e(v.channel)+'</td><td>'+e(v.lifecycle)+'</td><td>'+e(date(v.createdAt))+'</td></tr>').join('')+'</table></details></article>'}
 return h+'</div>'}
function render(){const cs=D.cards.filter(match);document.getElementById('leaders').innerHTML=leaders(cs);document.getElementById('engineers').innerHTML=engineers(cs)}
document.getElementById('q').oninput=ev=>{st.q=ev.target.value.toLowerCase();render()};
for(const[k,id]of[['aud','f-aud'],['risk','f-risk'],['status','f-status']])document.getElementById(id).onchange=ev=>{st[k]=ev.target.value;render()};
function tab(w){for(const t of['leaders','engineers']){document.getElementById(t).classList.toggle('hidden',t!==w);document.getElementById('tab-'+t).setAttribute('aria-selected',String(t===w))}location.hash=w}
document.getElementById('tab-leaders').onclick=()=>tab('leaders');document.getElementById('tab-engineers').onclick=()=>tab('engineers');
render();if(location.hash==='#engineers')tab('engineers');
</script></body></html>
`;
}

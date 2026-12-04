// TruthLens UI controller
import { analyze } from "./engine.js";
import { TACTICS, TOPICS, GENERAL_SOURCES, FACT_CHECKERS, SAMPLES, QUIZ, HOAXES } from "./data.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
};

const state = { mode: "text", server: { ai: false, factcheck: false, db: false }, last: null, ai: null, community: null, shared: null };
let serverReady = Promise.resolve();

// ======================================================================
// Navigation
// ======================================================================
const VIEWS = ["analyze", "quiz", "trending", "history", "toolkit"];
function showView(name) {
  if (!VIEWS.includes(name)) name = "analyze";
  $$(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
  $$(".nav-link").forEach((a) => a.classList.toggle("active", a.dataset.view === name));
  if (name === "history") renderHistory();
  if (name === "trending") renderTrending();
  if (name === "quiz" && !quiz.current) nextQuestion();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleHash() {
  const hash = location.hash.slice(1);
  if (hash.startsWith("check=")) {
    // Bookmarklet / deep link: #check=<text>&src=<url>
    const params = new URLSearchParams(hash);
    const text = params.get("check") || "";
    const src = params.get("src") || "";
    history.replaceState(null, "", "#analyze");
    showView("analyze");
    if (src && text.length < 40) { setMode("url"); $("#inputUrl").value = src; $("#inputUrlText").value = text; }
    else { setMode("text"); $("#inputText").value = src ? `${text}\n\nSource: ${src}` : text; }
    updateCount();
    runAnalysis();
    return;
  }
  if (hash.startsWith("r=")) return openSharedReport(new URLSearchParams(hash).get("r"));
  showView(hash || "analyze");
}

// ======================================================================
// Input modes
// ======================================================================
function setMode(mode) {
  state.mode = mode;
  $$(".mode-tab").forEach((t) => { const on = t.dataset.mode === mode; t.classList.toggle("active", on); t.setAttribute("aria-selected", on); });
  $$(".mode-panel").forEach((p) => (p.hidden = p.dataset.panel !== mode));
  $("#analyzeBtn span:not(.btn-shine)").textContent = mode === "image" ? "Find image origins" : mode === "url" ? "Scan this link" : "Scan for fake news";
  $("#deepToggleWrap").style.visibility = mode === "image" ? "hidden" : "visible";
}

function updateCount() {
  const n = $("#inputText").value.length;
  $("#charCount").textContent = `${n.toLocaleString()} / 12,000`;
}

function currentInput() {
  if (state.mode === "url") {
    const url = $("#inputUrl").value.trim();
    const txt = $("#inputUrlText").value.trim();
    return [url, txt].filter(Boolean).join("\n\n");
  }
  return $("#inputText").value.trim();
}

// ======================================================================
// Analysis flow
// ======================================================================
async function runAnalysis(opts = {}) {
  if (state.mode === "image") return renderImageTools(true);
  const raw = currentInput();
  if (!raw) {
    toast("Paste some text or a link first ✍️");
    (state.mode === "url" ? $("#inputUrl") : $("#inputText")).focus();
    return;
  }
  const btn = $("#analyzeBtn");
  btn.disabled = true;
  $("#results").hidden = true;
  await Promise.all([playScanner(), serverReady]);
  const result = analyze(raw);
  state.last = result;
  state.ai = null;
  state.community = null;
  state.shared = opts.shared || null;
  renderResults(result);
  saveHistory(result);
  if (opts.shared) renderSharedBanner(opts.shared);
  else if (state.server.db) logCommunity(result);
  btn.disabled = false;
  $("#results").scrollIntoView({ behavior: "smooth", block: "start" });

  if (state.server.factcheck && result.query) loadFactChecks(result.query);
  if (opts.shared?.ai) { state.ai = opts.shared.ai; $("#aiSlot").innerHTML = aiCard(opts.shared.ai); bindAiCard(result); }
  else if ($("#deepToggle").checked && state.server.ai) runDeepVerify(result);
}

async function playScanner() {
  const scanner = $("#scanner");
  const steps = $$("#scanSteps li");
  steps.forEach((s) => s.classList.remove("active", "done"));
  scanner.hidden = false;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const s of steps) {
    s.classList.add("active");
    await sleep(reduce ? 30 : 230);
    s.classList.replace("active", "done");
  }
  await sleep(reduce ? 0 : 150);
  scanner.hidden = true;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ======================================================================
// Rendering
// ======================================================================
function renderResults(r) {
  const el = $("#results");
  el.hidden = false;
  const tone = `tone-${r.verdict.tone}`;
  const hasText = Boolean(r.text);
  el.innerHTML = hasText ? `
    ${verdictCard(r, tone)}
    <div id="communitySlot"></div>
    ${r.hoaxes.length ? hoaxCard(r) : ""}
    <div class="grid-2">${reasonsCard(r)}${radarCard(r)}</div>
    ${xrayCard(r)}
    ${r.domain ? domainCard(r) : ""}
    ${sourcesCard(r)}
    <div id="aiSlot"></div>
    <div class="grid-2-even">${claimsCard(r)}${rewriteCard(r)}</div>
    ${checklistCard()}
  ` : `
    ${verdictCard(r, tone)}
    <div id="communitySlot"></div>
    <div class="grid-2-even">${reasonsCard(r)}${domainCard(r)}</div>
    ${sourcesCard(r)}
    <div id="aiSlot"></div>
    ${checklistCard()}
  `;
  // animate gauge + number
  requestAnimationFrame(() => {
    const bar = $(".gauge .bar", el);
    const c = 2 * Math.PI * 80;
    bar.style.strokeDashoffset = c * (1 - r.score / 100);
    countUp($(".gauge-num", el), r.score);
  });
  bindResultEvents(r);
  if (state.server.ai && !$("#deepToggle").checked) {
    $("#aiSlot").innerHTML = `<div class="card ai-card"><div class="card-title"><div class="ai-head"><span class="ai-badge">AI</span><h3>Want a second opinion?</h3></div>
      <button class="btn btn-primary btn-sm" id="aiRunBtn">✨ Run AI Deep Verify</button></div>
      <p class="muted">${esc(state.server.provider || "The AI")} searches the web live, checks each claim against primary sources and tells you what the correct information is — with citations.</p></div>`;
    $("#aiRunBtn").addEventListener("click", () => runDeepVerify(r));
  }
}

function verdictCard(r, tone) {
  const c = 2 * Math.PI * 80;
  const read = r.readability;
  return `
  <div class="card verdict-card glow-border ${tone}">
    <div class="gauge" role="img" aria-label="Credibility score ${r.score} out of 100">
      <svg viewBox="0 0 200 200"><circle class="track" cx="100" cy="100" r="80" fill="none" stroke-width="16"/>
        <circle class="bar" cx="100" cy="100" r="80" fill="none" stroke-width="16" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg>
      <div class="gauge-center"><div><div class="gauge-num">0</div><div class="gauge-label">credibility</div></div></div>
    </div>
    <div class="verdict-body">
      <span class="verdict-chip">${r.verdict.emoji} ${esc(r.verdict.label)}</span>
      <h2>${verdictHeadline(r)}</h2>
      <p>${esc(r.text || r.verdict.key === "satire" ? r.verdict.blurb : "Judged on the source alone. Paste the article text in the Link tab for a full manipulation scan.")}</p>
      <div class="meta-row">
        ${r.text ? `<span><b>${r.wordCount}</b> words</span><span><b>${r.totalTactics}</b> manipulation markers</span><span><b>${r.credHits.reduce((s, c) => s + c.count, 0)}</b> credibility signals</span>` : ""}
        ${r.domain ? `<span>Source: <b>${esc(r.domain.host)}</b></span>` : ""}
        ${r.text && read.sentences ? `<span>Reading ease <b>${Math.max(0, Math.min(100, read.flesch))}</b></span>` : ""}
      </div>
      <div class="verdict-actions">
        <button class="btn btn-ghost btn-sm" data-act="listen">🔊 Listen</button>
        <button class="btn btn-ghost btn-sm" data-act="reply">💬 Reply kit</button>
        <button class="btn btn-ghost btn-sm" data-act="copy">📋 Copy report</button>
        <button class="btn btn-ghost btn-sm" data-act="download">⬇️ Download</button>
        ${state.server.db ? `<button class="btn btn-ghost btn-sm" data-act="share">🔗 Share link</button>
        <button class="btn btn-ghost btn-sm" data-act="flag">🚩 Report</button>` : ""}
        <button class="btn btn-ghost btn-sm" data-act="new">↺ New scan</button>
      </div>
    </div>
  </div>`;
}

function verdictHeadline(r) {
  if (r.hoaxes.length) return "This matches a known hoax.";
  if (r.domain?.status === "satire") return "This is satire, not news.";
  if (r.domain?.status === "impostor") return "This site may be impersonating a real outlet.";
  if (r.domain?.status === "unreliable") return "This source has a poor track record.";
  if (!r.text && r.domain) return r.domain.status === "reputable" ? "The source has a solid reputation." : "We don't know this source yet.";
  const top = Object.entries(r.tacticCounts).filter(([, c]) => c).sort((a, b) => b[1] * TACTICS[b[0]].weight - a[1] * TACTICS[a[0]].weight)[0];
  if (r.score >= 75) return "Reads like responsible reporting.";
  if (top) return `Main red flag: ${TACTICS[top[0]].label.toLowerCase()}.`;
  return r.score < 55 ? "Too little evidence to trust." : "Plausible, but unproven.";
}

function hoaxCard(r) {
  return `<div class="card hoax-alert">
    <div class="card-title"><h3>🚨 Known hoax detected</h3><span class="sub">This exact story has been debunked before</span></div>
    ${r.hoaxes.map((h) => `<div class="hoax-item"><b>${esc(h.title)}</b><p class="muted">${esc(h.fact)}</p>
      <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${FACT_CHECKERS[0].search(h.query)}">Read the debunks ↗</a></div>`).join("")}
  </div>`;
}

function reasonsCard(r) {
  const items = r.reasons.slice(0, 9);
  const ico = { good: "✅", bad: "⚠️", info: "ℹ️" };
  return `<div class="card">
    <div class="card-title"><h3>🧾 Why this score</h3><span class="sub">${items.length} findings</span></div>
    ${items.length ? `<ul class="reasons">${items.map((x) => `<li class="reason" style="--c:${x.color}"><span class="reason-ico">${ico[x.type]}</span><div><b>${esc(x.title)}</b><span>${esc(x.detail)}</span></div></li>`).join("")}</ul>`
      : `<p class="muted">No strong signals either way — this text is too short or neutral to judge on language alone. Use the sources below.</p>`}
  </div>`;
}

function radarCard(r) {
  const keys = Object.keys(r.radar);
  const cx = 150, cy = 140, R = 100;
  const pt = (i, v) => { const a = (Math.PI * 2 * i) / keys.length - Math.PI / 2; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
  const rings = [0.25, 0.5, 0.75, 1].map((v) => `<polygon class="ring" points="${keys.map((_, i) => pt(i, v).join(",")).join(" ")}"/>`).join("");
  const axes = keys.map((_, i) => { const [x, y] = pt(i, 1); return `<line class="axis" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`; }).join("");
  const vals = keys.map((k) => Math.max(0.04, r.radar[k]));
  const poly = vals.map((v, i) => pt(i, v).join(",")).join(" ");
  const labels = keys.map((k, i) => { const [x, y] = pt(i, 1.2); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle">${esc(k)} ${Math.round(r.radar[k] * 100)}%</text>`; }).join("");
  const dots = vals.map((v, i) => { const [x, y] = pt(i, v); return `<circle class="pt" cx="${x}" cy="${y}" r="3"/>`; }).join("");
  const top = keys.reduce((a, b) => (r.radar[a] >= r.radar[b] ? a : b));
  const calm = r.radar[top] < 0.15;
  return `<div class="card radar-wrap">
    <div class="card-title" style="width:100%"><h3>🎯 Emotional manipulation radar</h3></div>
    <div class="radar"><svg viewBox="0 0 300 280" role="img" aria-label="Radar chart of emotional manipulation">${rings}${axes}<polygon class="poly" points="${poly}"/>${dots}${labels}</svg></div>
    <p class="radar-note">${calm ? "😌 Calm, low-pressure language — a good sign." : `Strongest pull: <b>${esc(top)}</b>. Content engineered to make you feel before you think.`}</p>
  </div>`;
}

function xrayCard(r) {
  const text = r.text;
  let html = "", pos = 0;
  for (const m of r.marks) {
    if (m.start < pos) continue;
    html += esc(text.slice(pos, m.start));
    const t = m.tactic === "caps" ? { label: "Shouting (caps)", color: "#fb7185", why: "ALL-CAPS words push emotion over information." } : TACTICS[m.tactic];
    html += `<span class="mark" tabindex="0" data-t="${m.tactic}" style="--c:${t.color}">${esc(text.slice(m.start, m.end))}<span class="tip" role="tooltip"><b>${esc(t.label)}</b>${esc(t.why)}</span></span>`;
    pos = m.end;
  }
  html += esc(text.slice(pos));
  const used = [...new Set(r.marks.map((m) => m.tactic))];
  const legend = used.map((k) => {
    const t = k === "caps" ? { label: "Caps", color: "#fb7185" } : TACTICS[k];
    return `<button data-legend="${k}" style="--c:${t.color}"><i></i>${esc(t.label)}</button>`;
  }).join("");
  return `<div class="card">
    <div class="card-title"><h3>🩻 Manipulation X-Ray</h3><span class="sub">${r.marks.length ? "Hover or tap a highlight to see the trick · click a tag to toggle" : "No manipulation phrases found"}</span></div>
    ${legend ? `<div class="legend">${legend}</div>` : ""}
    <div class="xray-text">${html}</div>
  </div>`;
}

function sourcesCard(r) {
  const q = r.query || "";
  const topicSources = r.topics.length
    ? r.topics.map((t) => `<div class="source-section"><h4>${t.icon} ${esc(t.label)} — official sources</h4><div class="source-grid">
        ${t.sources.map((s) => sourceLink(s.name, s.search(q), "Search for this topic", "🏛️")).join("")}</div></div>`).join("")
    : "";
  return `<div class="card">
    <div class="card-title"><h3>🧭 Where to find the truth</h3>
      ${r.topics.length ? `<div>${r.topics.map((t) => `<span class="topic-tag">${t.icon} ${esc(t.label)}</span>`).join(" ")}</div>` : ""}</div>
    <div class="query-row">
      <input id="queryInput" value="${esc(q)}" aria-label="Search terms for sources" placeholder="Search terms…" />
      <button class="btn btn-ghost btn-sm" id="queryUpdate">Update links</button>
    </div>
    <div id="sourceLinks">${topicSources}
      <div class="source-section"><h4>🔎 Fact-checkers</h4><div class="source-grid">
        ${FACT_CHECKERS.map((f) => sourceLink(f.name, f.search(q), "Search published fact-checks", f.icon)).join("")}</div></div>
      <div class="source-section"><h4>📰 Compare trusted coverage</h4><div class="source-grid">
        ${GENERAL_SOURCES.map((s) => sourceLink(s.name, s.search(q), "Is anyone credible reporting this?", "🗞️")).join("")}</div></div>
    </div>
    <div id="factcheckSlot"></div>
  </div>`;
}

function sourceLink(name, href, sub, icon) {
  return `<a class="source-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer"><span class="s-ico">${icon}</span><span><span class="s-name">${esc(name)}</span><span class="s-sub">${esc(sub)}</span></span><span class="s-arrow">↗</span></a>`;
}

function domainCard(r) {
  const d = r.domain;
  if (!d) return `<div class="card"><h3>🔗 Source</h3><p class="muted">No link detected.</p></div>`;
  const tone = { reputable: "var(--good)", satire: "var(--warn)", unreliable: "var(--bad)", impostor: "var(--bad)", unknown: "var(--mid)" }[d.status];
  return `<div class="card">
    <div class="card-title"><h3>🔗 Source report</h3><span class="sub">${esc(d.host)}</span></div>
    <span class="domain-badge" style="--tone:${tone}">${esc(d.label)}</span>
    <p class="muted" style="margin-top:12px">${esc(d.note || "This site is not in our reputation lists. That isn't bad by itself — but find out who runs it before trusting it.")}</p>
    ${d.flags.length ? `<ul class="flag-list">${d.flags.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
    <div class="claim-links" style="margin-top:14px">
      <a target="_blank" rel="noopener" href="https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(d.domain)}">Wikipedia ↗</a>
      <a target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(`"${d.domain}" reliability OR "fact check"`)}">Reputation search ↗</a>
      <a target="_blank" rel="noopener" href="https://web.archive.org/web/*/${encodeURIComponent(d.host)}">Site history ↗</a>
      <a target="_blank" rel="noopener" href="https://lookup.icann.org/en/lookup?name=${encodeURIComponent(d.domain)}">Who owns it ↗</a>
    </div>
    <p class="small muted" style="margin-top:12px">Paste the article text in the Link tab for a full language scan.</p>
  </div>`;
}

function claimsCard(r) {
  return `<div class="card">
    <div class="card-title"><h3>🎯 Claims worth checking</h3><span class="sub">Auto-extracted</span></div>
    ${r.claims.length ? `<ol class="claims">${r.claims.map((c) => `<li class="claim"><p>${esc(c.text)}</p><div class="claim-links">
        <a target="_blank" rel="noopener" href="${FACT_CHECKERS[0].search(c.text.slice(0, 160))}">Fact checks ↗</a>
        <a target="_blank" rel="noopener" href="https://news.google.com/search?q=${encodeURIComponent(c.text.slice(0, 160))}">News ↗</a>
        <a target="_blank" rel="noopener" href="https://scholar.google.com/scholar?q=${encodeURIComponent(c.text.slice(0, 160))}">Research ↗</a>
        <button class="chip" data-copy="${esc(c.text)}">Copy</button></div></li>`).join("")}</ol>`
      : `<p class="muted">No specific, checkable factual claims found. Vague content that makes no concrete claims is itself a warning sign — it's designed to be impossible to disprove.</p>`}
  </div>`;
}

function rewriteCard(r) {
  const changed = r.rewrite && r.rewrite !== r.text;
  return `<div class="card">
    <div class="card-title"><h3>🧘 Calm Mode rewrite</h3><span class="sub">Same claims, no manipulation</span></div>
    <p class="small muted">Read it stripped of hype. Does it still sound convincing without the emotional packaging?</p>
    <div class="rewrite-box">${changed ? esc(r.rewrite) : "Nothing to calm down — the original is already written neutrally. 👍"}</div>
    <div class="stat-row">
      <div class="stat"><b>${Math.round(r.capsRatio * 100)}%</b><span>words in caps</span></div>
      <div class="stat"><b>${r.exclaims}</b><span>exclamation marks</span></div>
      <div class="stat"><b>${r.readability.avgSentence}</b><span>words / sentence</span></div>
    </div>
  </div>`;
}

function checklistCard() {
  const items = [
    "I know who originally published this (not just who forwarded it).",
    "I found at least one trusted outlet or official source reporting the same thing.",
    "I checked the date — this isn't an old story being recycled.",
    "I noticed how it made me feel, and I'm not sharing just because I'm angry or scared.",
    "Any photo or video is shown in its original context (reverse-searched).",
  ];
  return `<div class="card">
    <div class="card-title"><h3>🛡️ Before you share</h3><span class="sub" id="shareStatus">0 / ${items.length}</span></div>
    <div class="share-meter"><div id="shareMeter"></div></div>
    <ul class="checklist">${items.map((t, i) => `<li><label><input type="checkbox" data-check="${i}" /><span>${esc(t)}</span></label></li>`).join("")}</ul>
  </div>`;
}

function bindResultEvents(r) {
  const el = $("#results");
  el.querySelector(".verdict-actions").addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "listen") speak(r);
    if (act === "reply") openReplyKit(r);
    if (act === "copy") copyText(reportText(r), "Report copied 📋");
    if (act === "download") download(`truthlens-report-${Date.now()}.md`, reportText(r));
    if (act === "share") shareReport(r);
    if (act === "flag") openFlagDialog(r);
    if (act === "new") { $("#results").hidden = true; window.scrollTo({ top: 0, behavior: "smooth" }); (state.mode === "url" ? $("#inputUrl") : $("#inputText")).focus(); }
  });
  $$("[data-legend]", el).forEach((b) => b.addEventListener("click", () => {
    b.classList.toggle("off");
    $$(`.mark[data-t="${b.dataset.legend}"]`, el).forEach((m) => m.classList.toggle("dim", b.classList.contains("off")));
  }));
  $$("[data-copy]", el).forEach((b) => b.addEventListener("click", () => copyText(b.dataset.copy, "Claim copied")));
  const qBtn = $("#queryUpdate", el);
  const qIn = $("#queryInput", el);
  const update = () => {
    const q = qIn.value.trim();
    const fresh = { ...r, query: q };
    const tmp = document.createElement("div");
    tmp.innerHTML = sourcesCard(fresh);
    $("#sourceLinks", el).innerHTML = $("#sourceLinks", tmp).innerHTML;
    if (state.server.factcheck && q) loadFactChecks(q);
    toast("Source links updated 🔄");
  };
  qBtn.addEventListener("click", update);
  qIn.addEventListener("keydown", (e) => { if (e.key === "Enter") update(); });
  const checks = $$("[data-check]", el);
  checks.forEach((c) => c.addEventListener("change", () => {
    const n = checks.filter((x) => x.checked).length;
    $("#shareStatus").textContent = n === checks.length ? "✅ Share-ready" : `${n} / ${checks.length}`;
    const meter = $("#shareMeter");
    meter.style.width = `${(n / checks.length) * 100}%`;
    meter.style.backgroundPosition = `${100 - (n / checks.length) * 100}% 0`;
    if (n === checks.length) { confetti(40); toast("You're a responsible sharer 🛡️"); }
  }));
}

function countUp(node, target) {
  const start = performance.now(), dur = 1200;
  const step = (t) => {
    const p = Math.min(1, (t - start) / dur);
    node.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ======================================================================
// Published fact-checks (server)
// ======================================================================
async function loadFactChecks(query) {
  const slot = $("#factcheckSlot");
  if (!slot) return;
  slot.innerHTML = `<div class="source-section"><h4>📚 Published fact-checks</h4><div class="skeleton"></div><div class="skeleton" style="width:70%"></div></div>`;
  try {
    const res = await fetch(`/api/factcheck?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    if (!data.claims.length) { slot.innerHTML = `<div class="source-section"><h4>📚 Published fact-checks</h4><p class="muted small">No published fact-checks matched these keywords. Try editing the search terms above.</p></div>`; return; }
    slot.innerHTML = `<div class="source-section"><h4>📚 Published fact-checks (${data.claims.length})</h4>
      ${data.claims.map((c) => `<div class="fc-item"><p><b>Claim:</b> ${esc(c.text)} ${c.claimant ? `<span class="muted small">— ${esc(c.claimant)}</span>` : ""}</p>
        ${c.reviews.map((rv) => { const u = safeUrl(rv.url); return `<div class="small">${rv.rating ? `<span class="fc-rating">${esc(rv.rating)}</span> ` : ""}${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(rv.publisher)}${rv.title ? `: ${esc(rv.title)}` : ""} ↗</a>` : esc(rv.publisher)}</div>`; }).join("")}</div>`).join("")}</div>`;
  } catch {
    slot.innerHTML = "";
  }
}

// ======================================================================
// AI Deep Verify (server)
// ======================================================================
async function runDeepVerify(r, fresh = false) {
  const slot = $("#aiSlot");
  if (!slot) return;
  slot.innerHTML = `<div class="card ai-card glow-border">
    <div class="card-title"><div class="ai-head"><span class="ai-badge">AI</span><h3>Deep Verify in progress…</h3></div><span class="sub" id="aiTimer">0s</span></div>
    <p class="muted" id="aiPhase">Searching the web for primary sources…</p>
    <div class="skeleton"></div><div class="skeleton" style="width:85%"></div><div class="skeleton" style="width:60%"></div></div>`;
  const phases = ["Searching the web for primary sources…", "Reading official and fact-checker pages…", "Cross-checking each claim…", "Writing up the correct information…"];
  const t0 = Date.now();
  const timer = setInterval(() => {
    const s = Math.round((Date.now() - t0) / 1000);
    const tEl = $("#aiTimer"); if (!tEl) return clearInterval(timer);
    tEl.textContent = `${s}s`;
    $("#aiPhase").textContent = phases[Math.min(phases.length - 1, Math.floor(s / 12))];
  }, 1000);
  try {
    const res = await fetch("/api/verify", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: r.text, url: r.url, fresh }),
    });
    const data = await res.json().catch(() => ({ error: "Bad response from server." }));
    clearInterval(timer);
    if (!res.ok) throw new Error(data.error || "Verification failed.");
    state.ai = data;
    slot.innerHTML = aiCard(data);
    bindAiCard(r);
    toast(data.cached ? "⚡ Instant answer from the community cache" : "AI verification complete ✨");
    const hist = store.get("truthlens.history", []);
    if (hist[0] && hist[0].text === (r.text || r.url)) { hist[0].ai = data.verdict; store.set("truthlens.history", hist); }
  } catch (err) {
    clearInterval(timer);
    slot.innerHTML = `<div class="card ai-card"><div class="card-title"><div class="ai-head"><span class="ai-badge">AI</span><h3>Deep Verify unavailable</h3></div></div>
      <p class="muted">${esc(err.message)}</p><button class="btn btn-ghost btn-sm" id="aiRetry">Try again</button></div>`;
    $("#aiRetry").addEventListener("click", () => runDeepVerify(r));
  }
}

const RATING_LABEL = { true: "True", mostly_true: "Mostly true", mixed: "Mixed", misleading: "Misleading", false: "False", unverified: "Unverified", satire: "Satire", opinion: "Opinion" };
function rating(key) { const k = RATING_LABEL[key] ? key : "unverified"; return `<span class="rating ${k}">${RATING_LABEL[k]}</span>`; }
function linkList(items) {
  return (items || []).map((s) => { const u = safeUrl(s.url); return u ? `<a class="src" href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(s.title || new URL(u).hostname)}</a>` : ""; }).join("");
}

function bindAiCard(r) {
  $("[data-ai-fresh]")?.addEventListener("click", () => runDeepVerify(r, true));
}

function aiCard(d) {
  const best = (d.best_sources || []).filter((s) => safeUrl(s.url));
  return `<div class="card ai-card glow-border">
    <div class="card-title"><div class="ai-head"><span class="ai-badge">AI Deep Verify${d.provider ? ` · ${esc(d.provider === "gemini" ? "Gemini" : "Claude")}` : ""}</span><h3>${esc(d.headline || "Verification result")}</h3></div>
      <div>${rating(d.verdict)} <span class="sub">confidence ${Number(d.confidence) || 0}%</span></div></div>
    <p>${esc(d.summary)}</p>
    ${d.correct_information ? `<div class="truth-box"><h4>✔ The correct information</h4><p style="margin:0">${esc(d.correct_information)}</p></div>` : ""}
    ${(d.claims || []).map((c) => `<div class="ai-claim">${rating(c.rating)} <b>${esc(c.claim)}</b><p class="muted small" style="margin:6px 0 0">${esc(c.explanation)}</p>${linkList(c.sources)}</div>`).join("")}
    ${best.length ? `<div class="source-section" style="margin-top:18px"><h4>🏛️ Best sources to read</h4><div class="source-grid">
      ${best.map((s) => sourceLink(s.title || new URL(s.url).hostname, safeUrl(s.url), s.why || new URL(s.url).hostname, "📌")).join("")}</div></div>` : ""}
    ${(d.red_flags || []).length ? `<p class="small muted" style="margin-top:14px"><b>Red flags noted:</b> ${d.red_flags.map(esc).join(" · ")}</p>` : ""}
    ${(d.searched_sources || []).length ? `<details><summary>All ${d.searched_sources.length} pages the AI looked at</summary>${linkList(d.searched_sources)}</details>` : ""}
    ${d.cached ? `<p class="small muted" style="margin-top:12px">⚡ Instant result: this exact text was verified on ${esc(new Date(d.checked_at).toLocaleDateString())}, so no AI quota was used. <button class="chip" data-ai-fresh>Re-check now</button></p>` : ""}
    <p class="small muted" style="margin-top:12px">AI can make mistakes. Open the sources and judge for yourself.</p>
  </div>`;
}

// ======================================================================
// Reply kit, report, speech
// ======================================================================
function topLinks(r, n = 3) {
  const links = [];
  if (state.ai?.best_sources) for (const s of state.ai.best_sources) { const u = safeUrl(s.url); if (u) links.push(`${s.title || ""} ${u}`.trim()); }
  for (const t of r.topics) links.push(`${t.sources[0].name}: ${t.sources[0].search(r.query)}`);
  if (r.hoaxes[0]) links.unshift(`Fact-checks: ${FACT_CHECKERS[0].search(r.hoaxes[0].query)}`);
  links.push(`Fact-checks: ${FACT_CHECKERS[0].search(r.query)}`);
  return [...new Set(links)].slice(0, n);
}

function openReplyKit(r) {
  const concerns = r.reasons.filter((x) => x.type === "bad").slice(0, 3).map((x) => x.title.replace(/ ×\d+$/, "").toLowerCase());
  const tones = {
    friendly: `Hey! I saw this too and was curious, so I checked it 🙂 ${r.hoaxes.length ? `Turns out it's a known hoax (${r.hoaxes[0].title}) — ${r.hoaxes[0].fact}` : state.ai?.correct_information ? `Here's what I found: ${state.ai.correct_information}` : `A few things made me unsure about it${concerns.length ? ` (${concerns.join(", ")})` : ""}.`}\n\nThese are good places to double-check:\n${topLinks(r).map((l) => "• " + l).join("\n")}\n\nNot judging at all — this stuff is designed to look convincing!`,
    family: `Hi, I know you shared this because you care 💛 I looked into it before passing it on. ${r.hoaxes.length ? `It's actually an old hoax that keeps going around: ${r.hoaxes[0].fact}` : state.ai?.correct_information ? `The reliable sources say: ${state.ai.correct_information}` : `I couldn't find any trustworthy source confirming it${concerns.length ? `, and it uses tricks like ${concerns.join(", ")}` : ""}.`}\n\nYou can check here:\n${topLinks(r).map((l) => "• " + l).join("\n")}\n\nMaybe we hold off on forwarding it for now? ❤️`,
    group: `Quick fact-check before this spreads further 🔎 ${r.hoaxes.length ? `This is a debunked hoax: ${r.hoaxes[0].fact}` : state.ai?.correct_information ? `Correct information: ${state.ai.correct_information}` : `This message has warning signs of misinformation${concerns.length ? ` (${concerns.join(", ")})` : ""} and no verifiable source.`}\n\nSources:\n${topLinks(r).map((l) => "• " + l).join("\n")}`,
  };
  openModal("💬 Reply kit", `
    <p class="muted">Someone shared this with you? Correcting people kindly works better than “that's fake!”. Pick a tone, edit, and send.</p>
    <div class="mode-tabs">${Object.keys(tones).map((k, i) => `<button class="mode-tab ${i === 0 ? "active" : ""}" data-tone="${k}">${{ friendly: "😊 Friend", family: "💛 Family", group: "👥 Group chat" }[k]}</button>`).join("")}</div>
    <textarea id="replyText">${esc(tones.friendly)}</textarea>
    <div class="verdict-actions">
      <button class="btn btn-primary btn-sm" id="replyCopy">📋 Copy message</button>
      <a class="btn btn-ghost btn-sm" id="replyWa" target="_blank" rel="noopener">WhatsApp ↗</a>
      ${navigator.share ? `<button class="btn btn-ghost btn-sm" id="replyShare">Share…</button>` : ""}
    </div>`);
  const ta = $("#replyText");
  const wa = $("#replyWa");
  const syncWa = () => (wa.href = `https://wa.me/?text=${encodeURIComponent(ta.value)}`);
  syncWa();
  ta.addEventListener("input", syncWa);
  $$("[data-tone]").forEach((b) => b.addEventListener("click", () => {
    $$("[data-tone]").forEach((x) => x.classList.toggle("active", x === b));
    ta.value = tones[b.dataset.tone]; syncWa();
  }));
  $("#replyCopy").addEventListener("click", () => copyText(ta.value, "Message copied 💬"));
  $("#replyShare")?.addEventListener("click", () => navigator.share({ text: ta.value }).catch(() => {}));
}

function reportText(r) {
  const lines = [
    `# TruthLens report`,
    `Date: ${new Date().toLocaleString()}`,
    `Credibility score: ${r.score}/100 — ${r.verdict.label}`,
    r.domain ? `Source: ${r.domain.host} (${r.domain.label})` : "",
    "",
    "## Checked content",
    (r.text || r.url || "").slice(0, 1500),
    "",
    "## Findings",
    ...r.reasons.map((x) => `- ${x.type === "good" ? "✅" : x.type === "bad" ? "⚠️" : "ℹ️"} ${x.title}: ${x.detail}`),
  ];
  if (r.claims.length) lines.push("", "## Claims to verify", ...r.claims.map((c, i) => `${i + 1}. ${c.text}`));
  if (state.ai) {
    lines.push("", "## AI Deep Verify", `Verdict: ${RATING_LABEL[state.ai.verdict] || state.ai.verdict} (confidence ${state.ai.confidence}%)`, state.ai.summary || "");
    if (state.ai.correct_information) lines.push("", `Correct information: ${state.ai.correct_information}`);
    for (const s of state.ai.best_sources || []) lines.push(`- ${s.title}: ${s.url}`);
  }
  lines.push("", "## Where to verify", ...topLinks(r, 6).map((l) => `- ${l}`));
  lines.push("", "_Generated by TruthLens. The score reflects writing patterns and source reputation, not a final ruling on truth._");
  return lines.filter((l) => l !== null).join("\n");
}

function speak(r) {
  if (!("speechSynthesis" in window)) return toast("Speech isn't supported in this browser");
  speechSynthesis.cancel();
  const bad = r.reasons.filter((x) => x.type === "bad").slice(0, 3).map((x) => x.title.replace(/ ×\d+/, "")).join(", ");
  const msg = `Credibility score ${r.score} out of 100. Verdict: ${r.verdict.label}. ${r.verdict.blurb} ${bad ? `Main concerns: ${bad}.` : ""} ${state.ai?.correct_information ? `The correct information: ${state.ai.correct_information}` : ""}`;
  const u = new SpeechSynthesisUtterance(msg);
  u.rate = 1.02;
  speechSynthesis.speak(u);
  toast("🔊 Reading the verdict aloud");
}

// ======================================================================
// Image tools
// ======================================================================
function renderImageTools(force) {
  const raw = $("#inputImage").value.trim();
  const url = safeUrl(raw);
  const box = $("#imageTools");
  if (!url) { box.innerHTML = ""; if (force) toast("Paste a direct image link first 🖼️"); return; }
  const e = encodeURIComponent(url);
  box.innerHTML = [
    ["Google Lens", `https://lens.google.com/uploadbyurl?url=${e}`, "Find visually similar & origin", "🔍"],
    ["TinEye", `https://tineye.com/search?url=${e}`, "Oldest known copies", "👁️"],
    ["Bing Visual Search", `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${e}`, "Matching pages", "🅱️"],
    ["Yandex Images", `https://yandex.com/images/search?rpt=imageview&url=${e}`, "Strong for faces & places", "🌐"],
  ].map(([n, h, s, i]) => sourceLink(n, h, s, i)).join("");
  if (force) toast("Open each engine — look for the earliest date the image appeared 🕰️");
}

// ======================================================================
// History
// ======================================================================
function saveHistory(r) {
  const hist = store.get("truthlens.history", []);
  hist.unshift({ id: Date.now(), text: r.text || r.url, input: r.input, score: r.score, verdict: r.verdict.label, tone: r.verdict.tone, emoji: r.verdict.emoji, host: r.domain?.host || null, at: new Date().toISOString() });
  store.set("truthlens.history", hist.slice(0, 100));
  updateStats();
}

function renderHistory() {
  const hist = store.get("truthlens.history", []);
  const q = $("#historySearch").value.trim().toLowerCase();
  const list = hist.filter((h) => !q || (h.text || "").toLowerCase().includes(q) || (h.verdict || "").toLowerCase().includes(q));
  const avg = hist.length ? Math.round(hist.reduce((s, h) => s + h.score, 0) / hist.length) : 0;
  const caught = hist.filter((h) => h.score < 55).length;
  $("#historySummary").innerHTML = hist.length ? `
    <div class="stat"><b>${hist.length}</b><span>total checks</span></div>
    <div class="stat"><b>${caught}</b><span>suspicious items caught</span></div>
    <div class="stat"><b>${avg}</b><span>average score</span></div>
    <div class="stat"><b>${quiz.data.best}</b><span>best quiz streak</span></div>` : "";
  const toneVar = { good: "var(--good)", mid: "var(--mid)", warn: "var(--warn)", bad: "var(--bad)" };
  $("#historyList").innerHTML = list.length ? list.map((h) => `
    <div class="card h-item" data-id="${h.id}" tabindex="0" role="button" aria-label="Re-open check">
      <div class="mini-gauge" style="--v:${h.score};--tone:${toneVar[h.tone] || "var(--mid)"}"><span>${h.score}</span></div>
      <div class="h-text"><p>${esc(h.text)}</p><small>${h.emoji} ${esc(h.verdict)}${h.ai ? ` · AI: ${esc(RATING_LABEL[h.ai] || h.ai)}` : ""} · ${new Date(h.at).toLocaleString()}</small></div>
      <div class="h-actions"><button class="icon-btn" data-del="${h.id}" aria-label="Delete">🗑️</button></div>
    </div>`).join("")
    : `<div class="empty"><span class="big">🕵️</span>${hist.length ? "No checks match your search." : "No checks yet. Your scans will appear here."}</div>`;
}

function openHistoryItem(id) {
  const h = store.get("truthlens.history", []).find((x) => String(x.id) === String(id));
  if (!h) return;
  location.hash = "analyze";
  setMode("text");
  $("#inputText").value = h.input || h.text;
  updateCount();
  setTimeout(runAnalysis, 50);
}

function updateStats() {
  $("#statChecks").textContent = store.get("truthlens.history", []).length;
  const n = store.get("truthlens.history", []).length;
  $("#historyCount").hidden = !n;
  $("#historyCount").textContent = n;
}

// ======================================================================
// Quiz — Fake or Fact
// ======================================================================
const LEVELS = [[0, "Rookie"], [50, "Skeptic"], [150, "Investigator"], [300, "Fact-Checker"], [500, "Truth Detective"], [800, "Myth Buster"], [1200, "Misinformation Slayer"]];
const quiz = { data: store.get("truthlens.quiz", { xp: 0, streak: 0, best: 0 }), round: [], index: 0, correct: 0, current: null, answered: false };

function levelName(xp) { return LEVELS.filter(([t]) => xp >= t).pop()[1]; }
function newRound() {
  quiz.round = [...QUIZ].sort(() => Math.random() - 0.5).slice(0, 10);
  quiz.index = 0; quiz.correct = 0;
}
function nextQuestion() {
  if (!quiz.round.length || quiz.index >= quiz.round.length) newRound();
  quiz.current = quiz.round[quiz.index];
  quiz.answered = false;
  const card = $("#quizCard");
  card.classList.remove("correct", "wrong", "enter");
  void card.offsetWidth;
  card.classList.add("enter");
  $("#qText").textContent = `“${quiz.current.text}”`;
  $("#qNum").textContent = `${quiz.index + 1} / ${quiz.round.length}`;
  $("#qReveal").hidden = true;
  $$(".quiz-actions .btn").forEach((b) => (b.disabled = false));
  renderHud();
}
function renderHud() {
  $("#qLevel").textContent = levelName(quiz.data.xp);
  $("#qXp").textContent = quiz.data.xp;
  $("#qStreak").textContent = `${quiz.data.streak} 🔥`;
  $("#qBest").textContent = quiz.data.best;
  $("#qProgress").style.width = `${(quiz.index / Math.max(1, quiz.round.length)) * 100}%`;
}
function answer(choice, evt) {
  if (quiz.answered || !quiz.current) return;
  quiz.answered = true;
  const ok = choice === quiz.current.answer;
  const before = levelName(quiz.data.xp);
  if (ok) {
    quiz.correct++;
    quiz.data.streak++;
    const gained = 10 + Math.min(20, quiz.data.streak * 2);
    quiz.data.xp += gained;
    quiz.data.best = Math.max(quiz.data.best, quiz.data.streak);
    xpPop(`+${gained} XP`, evt);
  } else {
    quiz.data.streak = 0;
  }
  store.set("truthlens.quiz", quiz.data);
  $("#quizCard").classList.add(ok ? "correct" : "wrong");
  $$(".quiz-actions .btn").forEach((b) => (b.disabled = true));
  quiz.index++;
  const last = quiz.index >= quiz.round.length;
  const reveal = $("#qReveal");
  reveal.hidden = false;
  reveal.innerHTML = `<h4>${ok ? "✅ Correct!" : "❌ Not quite."} It's ${quiz.current.answer === "real" ? "a real fact" : "fake"}.</h4><p class="muted">${esc(quiz.current.explain)}</p>
    ${last ? `<p><b>Round complete: ${quiz.correct}/${quiz.round.length}</b> ${quiz.correct >= 8 ? "— outstanding radar! 🏆" : quiz.correct >= 5 ? "— solid instincts 👏" : "— keep training, you'll get sharper 💪"}</p>` : ""}
    <button class="btn btn-primary btn-sm" id="qNext">${last ? "Play another round ↻" : "Next headline →"} <kbd>Enter</kbd></button>`;
  $("#qNext").addEventListener("click", nextQuestion);
  $("#qNext").focus({ preventScroll: true });
  renderHud();
  const after = levelName(quiz.data.xp);
  if (after !== before) { confetti(80); toast(`🎉 Level up: ${after}!`); }
  else if (last && quiz.correct >= 8) confetti(60);
}
function xpPop(text, evt) {
  const el = document.createElement("div");
  el.className = "xp-pop";
  el.textContent = text;
  const rect = evt?.target?.getBoundingClientRect?.() || { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
  el.style.left = `${rect.left + rect.width / 2 - 30}px`;
  el.style.top = `${rect.top - 10}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

// ======================================================================
// Utilities
// ======================================================================
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), 2800);
}
async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { toast("Couldn't access the clipboard"); }
}
function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function confetti(n) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#a78bfa", "#22d3ee", "#f472b6", "#34d399", "#fbbf24"];
  for (let i = 0; i < n; i++) {
    const c = document.createElement("div");
    c.className = "confetti";
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = `${1.6 + Math.random() * 1.6}s`;
    c.style.animationDelay = `${Math.random() * 0.4}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3800);
  }
}
let lastFocus = null;
function openModal(title, html) {
  lastFocus = document.activeElement;
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;
  $("#modal").hidden = false;
  $("#modal .modal-close").focus();
}
function closeModal() { $("#modal").hidden = true; lastFocus?.focus?.(); }

function checkServer() {
  serverReady = checkServerInner();
  return serverReady;
}
async function checkServerInner() {
  const pill = $("#aiStatus");
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    if (!res.ok) throw new Error();
    state.server = await res.json();
  } catch { state.server = { ai: false, factcheck: false, db: false }; }
  $("#navTrending").hidden = !state.server.db;
  pill.classList.add(state.server.ai ? "on" : "off");
  $(".pill-text", pill).textContent = state.server.ai ? "AI Deep Verify online" : "Offline mode";
  pill.title = state.server.ai ? `AI Deep Verify is available (${state.server.provider})` : "Running locally: all detection works, AI Deep Verify needs the server's API key";
  const wrap = $("#deepToggleWrap");
  if (!state.server.ai) {
    wrap.classList.add("disabled");
    $("#deepToggle").disabled = true;
    $("#deepHint").textContent = "(needs server API key)";
  } else {
    $("#deepToggle").checked = store.get("truthlens.deep", false);
    $("#deepHint").textContent = `(${state.server.provider} + live web search)`;
  }
}

// ======================================================================
// Community features (need the server's database)
// ======================================================================
async function api(path, options) {
  const res = await fetch(path, options);
  const data = await res.json().catch(() => ({ error: "Bad response from server." }));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
const postJson = (path, body) => api(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

async function logCommunity(r) {
  try {
    const info = await postJson("/api/checks", {
      text: r.text || r.url, score: r.score, verdictKey: r.verdict.key, verdict: r.verdict.label,
      topic: r.topics[0]?.id || null, hoax: r.hoaxes.length > 0, contribute: store.get("truthlens.contribute", true),
    });
    state.community = info;
    renderCommunity(info);
  } catch { /* community data is a bonus; ignore failures */ }
}

const REASON_LABEL = { false: "false", misleading: "misleading", scam: "a scam", "manipulated-media": "manipulated media", "satire-as-news": "satire shared as news", other: "misinformation" };

function renderCommunity(info) {
  const slot = $("#communitySlot");
  if (!slot || (!info.timesChecked && !info.flags)) return;
  const reason = info.flagReasons?.[0] ? REASON_LABEL[info.flagReasons[0].reason] || "misinformation" : "";
  const strong = info.flags >= 3;
  slot.innerHTML = `<div class="card community-card ${strong ? "flagged" : ""}">
    <span class="community-ico">${info.flags ? "🚩" : "👥"}</span>
    <div><b>${info.flags ? `Reported as ${esc(reason)} by ${info.flags} ${info.flags === 1 ? "person" : "people"}` : `${info.people} ${info.people === 1 ? "person has" : "people have"} checked this before`}</b>
    <span class="muted small">${info.flags && info.timesChecked ? `Checked ${info.timesChecked} times by the community. ` : ""}${strong ? "Many readers flagged this. Be very careful before sharing." : "Community signals are opinions, not proof. Use the sources below."}</span></div>
  </div>`;
}

async function shareReport(r) {
  try {
    const { id } = await postJson("/api/report", { text: r.text, url: r.url, ai: state.ai });
    const link = `${location.origin}${location.pathname}#r=${id}`;
    openModal("🔗 Share this result", `
      <p class="muted">Anyone with this link can see the full report: the text you checked, the score and any AI results.</p>
      <input id="shareLink" value="${esc(link)}" readonly aria-label="Share link" />
      <div class="verdict-actions">
        <button class="btn btn-primary btn-sm" id="shareCopy">📋 Copy link</button>
        <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`I fact-checked this with TruthLens: ${link}`)}">WhatsApp ↗</a>
        ${navigator.share ? `<button class="btn btn-ghost btn-sm" id="shareNative">Share…</button>` : ""}
      </div>`);
    $("#shareLink").select();
    $("#shareCopy").addEventListener("click", () => copyText(link, "Link copied 🔗"));
    $("#shareNative")?.addEventListener("click", () => navigator.share({ title: "TruthLens report", url: link }).catch(() => {}));
  } catch (err) { toast(`Couldn't create a link: ${err.message}`); }
}

function openFlagDialog(r) {
  const reasons = [["false", "🚫 False information"], ["misleading", "🌀 Misleading / missing context"], ["scam", "💸 Scam or fraud"], ["manipulated-media", "🖼️ Edited / fake photo or video"], ["satire-as-news", "🎭 Satire shared as real news"], ["other", "❓ Other"]];
  openModal("🚩 Report as misinformation", `
    <p class="muted">Your report is anonymous. When enough people report the same message, everyone who scans it sees a warning.</p>
    <div class="flag-options">${reasons.map(([k, l], i) => `<label class="flag-opt"><input type="radio" name="flagReason" value="${k}" ${i === 0 ? "checked" : ""}/> <span>${l}</span></label>`).join("")}</div>
    <div class="verdict-actions"><button class="btn btn-primary btn-sm" id="flagSend">Submit report</button></div>`);
  $("#flagSend").addEventListener("click", async () => {
    const reason = $("input[name=flagReason]:checked").value;
    try {
      const info = await postJson("/api/flag", { text: r.text || r.url, reason });
      closeModal();
      toast("Thanks, your report was recorded 🚩");
      state.community = info;
      renderCommunity(info);
    } catch (err) { toast(err.message); }
  });
}

async function openSharedReport(id) {
  history.replaceState(null, "", "#analyze");
  showView("analyze");
  try {
    const data = await api(`/api/report?id=${encodeURIComponent(id || "")}`);
    if (data.url && (!data.text || data.text.trim() === data.url)) { setMode("url"); $("#inputUrl").value = data.url; $("#inputUrlText").value = ""; }
    else { setMode("text"); $("#inputText").value = data.text; updateCount(); }
    runAnalysis({ shared: data });
  } catch (err) { toast(err.message); }
}

function renderSharedBanner(shared) {
  const slot = $("#communitySlot");
  if (!slot) return;
  slot.innerHTML = `<div class="card community-card"><span class="community-ico">📎</span><div><b>Shared report</b>
    <span class="muted small">Checked on ${esc(new Date(shared.createdAt).toLocaleString())} · viewed ${shared.views} ${shared.views === 1 ? "time" : "times"}. ${shared.ai ? "Includes the AI Deep Verify result from that time." : ""}</span></div></div>`;
}

function checkText(text) {
  location.hash = "analyze";
  setMode("text");
  $("#inputText").value = text;
  updateCount();
  setTimeout(runAnalysis, 60);
}

async function renderTrending() {
  const body = $("#trendingBody");
  if (!state.server.db) { body.innerHTML = `<div class="empty"><span class="big">🗄️</span>Community features need a database on the server.</div>`; return; }
  body.innerHTML = `<div class="skeleton"></div><div class="skeleton" style="width:80%"></div><div class="skeleton" style="width:60%"></div>`;
  try {
    const d = await api("/api/trending");
    const t = d.totals;
    const pct = t.checks ? Math.round((t.caught / t.checks) * 100) : 0;
    const toneVar = (score) => (score < 35 ? "var(--bad)" : score < 55 ? "var(--warn)" : score < 75 ? "var(--mid)" : "var(--good)");
    const topicInfo = Object.fromEntries(TOPICS.map((x) => [x.id, x]));
    body.innerHTML = `
      <div class="history-summary">
        <div class="stat"><b>${t.checks.toLocaleString()}</b><span>community checks</span></div>
        <div class="stat"><b>${t.today.toLocaleString()}</b><span>checks in the last 24 h</span></div>
        <div class="stat"><b>${pct}%</b><span>flagged suspicious or fake</span></div>
        <div class="stat"><b>${t.hoaxes.toLocaleString()}</b><span>known hoaxes caught</span></div>
      </div>
      ${d.topics.length ? `<div class="trend-topics">${d.topics.map((x) => `<span class="topic-tag">${topicInfo[x.topic]?.icon || "🏷️"} ${esc(topicInfo[x.topic]?.label || x.topic)} · ${x.n}</span>`).join(" ")}</div>` : ""}
      <div class="grid-2-even">
        <div class="card"><div class="card-title"><h3>🔥 Most checked this week</h3><span class="sub">by ${d.minPeople}+ people</span></div>
          ${d.trending.length ? d.trending.map((x, i) => `
            <button class="trend-item" data-text="${esc(x.snippet)}">
              <span class="trend-rank">${i + 1}</span>
              <span class="mini-gauge" style="--v:${x.score};--tone:${toneVar(x.score)}"><span>${x.score}</span></span>
              <span class="trend-text"><span>${esc(x.snippet)}</span><small>${x.hoax ? "🚨 known hoax · " : ""}${x.people} people · ${x.times} checks</small></span>
            </button>`).join("") : `<p class="muted">Nothing trending yet. A claim appears here once ${d.minPeople} different people have checked it.</p>`}
        </div>
        <div class="card"><div class="card-title"><h3>🚩 Most reported</h3><span class="sub">community flags</span></div>
          ${d.flagged.length ? d.flagged.map((x) => `
            <button class="trend-item" data-text="${esc(x.snippet)}">
              <span class="trend-rank">🚩</span>
              <span class="trend-text"><span>${esc(x.snippet)}</span><small>${x.reports} reports · mostly “${esc(REASON_LABEL[x.reason] || x.reason)}”</small></span>
            </button>`).join("") : `<p class="muted">No messages reported yet. Use 🚩 Report on any result to warn others.</p>`}
        </div>
      </div>`;
  } catch (err) {
    body.innerHTML = `<div class="empty"><span class="big">⚠️</span>${esc(err.message)}</div>`;
  }
}

// ======================================================================
// Init
// ======================================================================
function init() {
  $("#statHoaxes").textContent = HOAXES.length;
  $("#statTactics").textContent = Object.keys(TACTICS).length + 1;
  $("#statCheckers").textContent = FACT_CHECKERS.length + TOPICS.reduce((s, t) => s + t.sources.length, 0);
  updateStats();
  checkServer();

  $$(".mode-tab[data-mode]").forEach((t) => t.addEventListener("click", () => setMode(t.dataset.mode)));
  $$("[data-sample]").forEach((b) => b.addEventListener("click", () => {
    setMode("text");
    $("#inputText").value = SAMPLES[b.dataset.sample];
    updateCount();
    runAnalysis();
  }));
  $("#pasteBtn").addEventListener("click", async () => {
    try { $("#inputText").value = await navigator.clipboard.readText(); updateCount(); $("#inputText").focus(); }
    catch { toast("Press Ctrl+V to paste"); $("#inputText").focus(); }
  });
  $("#inputText").addEventListener("input", updateCount);
  $("#inputText").addEventListener("paste", () => setTimeout(() => {
    const v = $("#inputText").value.trim();
    if (/^https?:\/\/\S+$/.test(v)) { setMode("url"); $("#inputUrl").value = v; $("#inputText").value = ""; toast("Link detected — switched to Link mode 🔗"); }
  }, 0));
  $("#inputImage").addEventListener("input", () => renderImageTools(false));
  $("#analyzeBtn").addEventListener("click", runAnalysis);
  $("#deepToggle").addEventListener("change", (e) => store.set("truthlens.deep", e.target.checked));
  $("#contributeToggle").checked = store.get("truthlens.contribute", true);
  $("#contributeToggle").addEventListener("change", (e) => { store.set("truthlens.contribute", e.target.checked); toast(e.target.checked ? "Thanks for helping the community 💜" : "Your scans won't be counted"); });
  $("#trendingRefresh").addEventListener("click", renderTrending);
  $("#trendingBody").addEventListener("click", (e) => {
    const item = e.target.closest("[data-text]");
    if (item) checkText(item.dataset.text);
  });

  // quiz
  $$(".quiz-actions .btn").forEach((b) => b.addEventListener("click", (e) => answer(b.dataset.answer, e)));

  // history
  $("#historySearch").addEventListener("input", renderHistory);
  $("#historyClear").addEventListener("click", () => {
    if (!confirm("Delete all saved checks from this browser?")) return;
    store.set("truthlens.history", []); renderHistory(); updateStats(); toast("History cleared");
  });
  $("#historyList").addEventListener("click", (e) => {
    const del = e.target.closest("[data-del]");
    if (del) {
      e.stopPropagation();
      store.set("truthlens.history", store.get("truthlens.history", []).filter((h) => String(h.id) !== del.dataset.del));
      renderHistory(); updateStats(); return;
    }
    const item = e.target.closest(".h-item");
    if (item) openHistoryItem(item.dataset.id);
  });
  $("#historyList").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.classList.contains("h-item")) openHistoryItem(e.target.dataset.id); });

  // toolkit
  const origin = location.origin.startsWith("http") ? location.origin + location.pathname : "http://localhost:3000/";
  $("#bookmarklet").href = `javascript:(()=>{const t=String(getSelection()).trim()||document.title;window.open('${origin}#check='+encodeURIComponent(t.slice(0,4000))+'&src='+encodeURIComponent(location.href),'_blank')})()`;
  $("#bookmarklet").addEventListener("click", (e) => { e.preventDefault(); toast("Drag this button to your bookmarks bar ⭐"); });
  const lateral = () => { const v = $("#lateralInput").value.trim(); if (v) window.open(`https://www.google.com/search?q=${encodeURIComponent(`"${v}" reliability OR "fact check" OR wikipedia`)}`, "_blank", "noopener"); };
  $("#lateralBtn").addEventListener("click", lateral);
  $("#lateralInput").addEventListener("keydown", (e) => { if (e.key === "Enter") lateral(); });
  $$("[data-goto-mode]").forEach((b) => b.addEventListener("click", () => { location.hash = "analyze"; setMode(b.dataset.gotoMode); $("#inputImage").focus(); }));

  // modal
  $("#modal").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });
  $("#shortcutsBtn").addEventListener("click", showShortcuts);

  // keyboard
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
    if (e.key === "Escape" && !$("#modal").hidden) return closeModal();
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); location.hash !== "#analyze" && (location.hash = "analyze"); runAnalysis(); return; }
    if (e.altKey && /^[1-5]$/.test(e.key)) { e.preventDefault(); location.hash = (state.server.db ? VIEWS : VIEWS.filter((v) => v !== "trending"))[e.key - 1] || "analyze"; return; }
    if (typing) return;
    if (e.key === "/") { e.preventDefault(); location.hash = "analyze"; (state.mode === "url" ? $("#inputUrl") : $("#inputText")).focus(); }
    if (e.key === "?") showShortcuts();
    if ($("#view-quiz").classList.contains("active")) {
      if (/^[fF]$/.test(e.key)) answer("fake", { target: $(".btn-fake") });
      if (/^[rR]$/.test(e.key)) answer("real", { target: $(".btn-real") });
      if (e.key === "Enter" && quiz.answered && document.activeElement?.id !== "qNext") nextQuestion();
    }
  });

  window.addEventListener("hashchange", handleHash);
  handleHash();
}

function showShortcuts() {
  openModal("⌨️ Keyboard shortcuts", `<dl class="shortcuts">
    <dt><kbd>Ctrl</kbd>+<kbd>Enter</kbd></dt><dd>Run a scan</dd>
    <dt><kbd>/</kbd></dt><dd>Jump to the input box</dd>
    <dt><kbd>Alt</kbd>+<kbd>1</kbd>…<kbd>5</kbd></dt><dd>Switch section</dd>
    <dt><kbd>F</kbd> / <kbd>R</kbd></dt><dd>Quiz: answer Fake / Fact</dd>
    <dt><kbd>Enter</kbd></dt><dd>Quiz: next headline</dd>
    <dt><kbd>Esc</kbd></dt><dd>Close dialogs</dd></dl>`);
}

init();

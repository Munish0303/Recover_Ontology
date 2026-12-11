/* AgentTrace site: renders everything from data/demo.js, a real export of the Neo4j graph. */
(() => {
  "use strict";

  const D = window.AGENTTRACE_DEMO;
  if (!D) {
    document.getElementById("hero-question").textContent =
      "The data file data/demo.js is missing. Generate it with: uv run python scripts/export_site_data.py";
    return;
  }

  // ---------- index the graph ----------
  const nodes = new Map();
  for (const n of D.nodes) nodes.set(n.id ?? n.name, n);
  const fwd = new Map(), back = new Map();
  for (const r of D.rels) {
    const k1 = r.rel + "|" + r.src, k2 = r.rel + "|" + r.dst;
    (fwd.get(k1) || fwd.set(k1, []).get(k1)).push(r.dst);
    (back.get(k2) || back.set(k2, []).get(k2)).push(r.src);
  }
  const out = (rel, id) => fwd.get(rel + "|" + id) || [];
  const inn = (rel, id) => back.get(rel + "|" + id) || [];
  const get = (id) => nodes.get(id);
  const time = (n) => n.startedAt || n.created_at || "";
  const byTime = (a, b) => time(a).localeCompare(time(b));

  const parentsOf = (id) => out("WAS_DERIVED_FROM", id);
  const childrenOf = (id) => inn("WAS_DERIVED_FROM", id);
  const generatedBy = (id) => out("WAS_GENERATED_BY", id)[0];
  const runOfActivity = (id) => out("PART_OF", id)[0];

  const runs = D.nodes.filter((n) => n.kind === "AgentRun").sort(byTime);
  const runNo = new Map(runs.map((r, i) => [r.id, i + 1]));
  const retraction = D.nodes.find((n) => n.kind === "Retraction");
  const retractedId = retraction ? inn("WAS_INVALIDATED_BY", retraction.id)[0] : null;

  function runOf(e) {
    if (e.kind === "Question") return inn("USED", e.id).find((id) => get(id)?.kind === "AgentRun");
    const act = generatedBy(e.id);
    return act ? runOfActivity(act) : undefined;
  }
  const questionOf = (run) => out("USED", run.id).map(get).find((n) => n?.kind === "Question");
  const answerOf = (run) => D.nodes.find((n) => n.kind === "Answer" && runOf(n) === run.id);
  const stepsOf = (run) => inn("PART_OF", run.id).map(get).sort(byTime);

  function ancestors(id) {
    const seen = new Set([id]), queue = [id];
    while (queue.length) for (const p of parentsOf(queue.shift())) if (!seen.has(p)) { seen.add(p); queue.push(p); }
    return seen;
  }
  function descendants(id) {
    const dist = new Map(), queue = [id];
    dist.set(id, 0);
    while (queue.length) {
      const cur = queue.shift();
      for (const c of childrenOf(cur)) if (!dist.has(c)) { dist.set(c, dist.get(cur) + 1); queue.push(c); }
    }
    dist.delete(id);
    return dist;
  }

  // ---------- wording ----------
  const KIND = {
    Question: { name: "Question", def: "What the user typed. Attributed to the user, a PROV Person." },
    Source: { name: "File", def: "A file the agent read. There is one node per file, shared by every conversation that reads it." },
    ToolResult: { name: "Tool result", def: "The output of one tool call, exactly as the model saw it. A file's contents are derived only from that file." },
    Fact: { name: "Memory fact", def: "A sentence the agent chose to keep in long-term memory, linked to the tool results it cited. Later conversations recall it." },
    LLMResponse: { name: "Model decision", def: "One step where the model decided which tool to call next. Derived from everything in its context at that moment." },
    Answer: { name: "Answer", def: "The model's final reply. Derived from everything in its context: the question, recalled facts, tool results and its own earlier decisions." },
    Draft: { name: "Blocked draft", def: "An answer the shield stopped before it was emitted, because it reused retracted evidence. Stored for the audit trail, never shown to the user." },
  };
  const ACT = {
    AgentRun: "One whole conversation",
    LLMCall: "One call to the model",
    ToolCall: "One tool call made by the model",
    MemoryRecall: "Looking up facts in memory at the start of a conversation",
    Retraction: "Marking an item as wrong, with a reason",
    MonitorCheck: "The shield checking an output against the evidence rule before it is emitted",
  };
  const REL = [
    ["WAS_DERIVED_FROM", "prov:wasDerivedFrom", "This item was made from that one. Explain and retract follow these."],
    ["USED", "prov:used", "A step read this item"],
    ["WAS_GENERATED_BY", "prov:wasGeneratedBy", "This item was produced by that step"],
    ["WAS_ASSOCIATED_WITH", "prov:wasAssociatedWith", "Which model or tool performed a step"],
    ["WAS_ATTRIBUTED_TO", "prov:wasAttributedTo", "Who an item comes from"],
    ["WAS_INFORMED_BY", "prov:wasInformedBy", "Step order: this step followed that one"],
    ["PART_OF", "dcterms:isPartOf", "Which conversation a step belongs to"],
    ["WAS_INVALIDATED_BY", "prov:wasInvalidatedBy", "This item was retracted by that retraction"],
  ];

  const basename = (p) => (p || "").split("/").pop();
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
  const args = (act) => { try { return JSON.parse(act.arguments || "{}"); } catch { return {}; } };
  const fmtTime = (iso) => iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" }) + " UTC" : "";

  function describeCall(act) {
    const a = args(act);
    switch (act.tool) {
      case "read_file": return { what: "Read file", text: a.path || "" };
      case "list_files": return { what: "Listed files", text: "Looked at what is in the workspace" };
      case "remember_fact": return { what: "Saved to memory", text: a.fact || "" };
      case "fetch_url": return { what: "Fetched page", text: a.url || "" };
      case "calculate": return { what: "Calculated", text: a.expression || "" };
      default: return { what: act.tool || "Tool", text: act.label };
    }
  }

  function summary(e) {
    switch (e.kind) {
      case "Source": return basename(e.uri);
      case "ToolResult": {
        const act = get(generatedBy(e.id));
        if (act?.tool === "read_file") return "Contents of " + basename(args(act).path);
        if (act?.tool === "list_files") return "List of files";
        return act ? describeCall(act).text : e.label;
      }
      case "LLMResponse": {
        const calls = inn("USED", e.id).map(get).filter((n) => n?.kind === "ToolCall");
        if (!calls.length) return e.label;
        return calls.map((c) => {
          const d = describeCall(c);
          if (c.tool === "read_file") return "Read " + basename(d.text);
          if (c.tool === "list_files") return "List the files";
          if (c.tool === "remember_fact") return "Save a fact";
          return d.what;
        }).join(", ");
      }
      default: return e.content || e.label;
    }
  }

  // A tiny Markdown subset for the model's answers: paragraphs, lists, **bold**.
  function md(text) {
    const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    const lines = String(text || "").split(/\r?\n/);
    let html = "", list = null, para = [];
    const flushPara = () => { if (para.length) { html += "<p>" + inline(para.join(" ")) + "</p>"; para = []; } };
    const flushList = () => { if (list) { html += `<${list.tag}>` + list.items.map((i) => "<li>" + inline(i) + "</li>").join("") + `</${list.tag}>`; list = null; } };
    for (const raw of lines) {
      const line = raw.trim();
      const ol = line.match(/^\d+\.\s+(.*)/), ul = line.match(/^[-*]\s+(.*)/);
      if (ol || ul) {
        flushPara();
        const tag = ol ? "ol" : "ul";
        if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
        list.items.push((ol || ul)[1]);
      } else if (!line) { flushPara(); flushList(); }
      else { flushList(); para.push(line); }
    }
    flushPara(); flushList();
    return html;
  }

  // ---------- hero ----------
  const heroRun = runs[1] || runs[0];
  const heroAnswer = answerOf(heroRun);
  document.getElementById("hero-question").textContent = questionOf(heroRun)?.content || "";
  document.getElementById("hero-answer").innerHTML = md(heroAnswer?.content);

  const basisList = document.getElementById("hero-basis");
  const basis = [...ancestors(heroAnswer.id)].map(get).filter((n) => n.kind === "Source" || n.kind === "Fact");
  basis.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "Source" ? -1 : 1));
  for (const b of basis) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    if (b.kind === "Source") {
      btn.innerHTML = `${esc(basename(b.uri))}<small>File read in this conversation</small>`;
    } else {
      btn.innerHTML = `${esc(clip(b.content, 70))}<small>Memory fact, learned in conversation ${runNo.get(runOf(b))}</small>`;
    }
    btn.addEventListener("click", () => { select(b.id); document.getElementById("graph").scrollIntoView(); });
    li.append(btn);
    basisList.append(li);
  }

  // ---------- files ----------
  for (const art of document.querySelectorAll(".file")) {
    const f = D.files.find((x) => x.path === art.dataset.file);
    art.querySelector(".file-text").textContent = f ? f.text.trimEnd() : "(file not found in the export)";
  }

  // ---------- vibration chart ----------
  (function vibChart() {
    const host = document.getElementById("vib-chart");
    const W = 560, H = 260, m = { l: 46, r: 30, t: 18, b: 38 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const pts = [
      { date: "31 Oct 2026", v: 3.1, x: m.l + pw * 0.22 },
      { date: "30 Nov 2026", v: 6.2, x: m.l + pw * 0.78 },
    ];
    const y = (v) => m.t + ph - (v / 8) * ph;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Vibration rose from 3.1 mm/s on 31 October to 6.2 mm/s on 30 November. The policy limit is 4.5 mm/s.">`;
    s += `<g class="grid axis">`;
    for (const t of [0, 2, 4, 6, 8]) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${m.l - 10}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
    s += `</g><g class="axis">`;
    for (const p of pts) s += `<text x="${p.x}" y="${H - 12}" text-anchor="middle">${p.date}</text>`;
    s += `</g>`;
    s += `<line class="limit" x1="${m.l}" x2="${W - m.r}" y1="${y(4.5)}" y2="${y(4.5)}"/>`;
    s += `<text class="limit-label" x="${m.l + 8}" y="${y(4.5) - 7}">Policy limit, 4.5 mm/s</text>`;
    s += `<path class="series" d="M${pts[0].x} ${y(pts[0].v)} L${pts[1].x} ${y(pts[1].v)}"/>`;
    pts.forEach((p, i) => {
      const above = p.v > 4.5;
      const tip = `${p.date}: ${p.v} mm/s, sensor VS-204. ${above ? "Above" : "Below"} the 4.5 mm/s limit.`;
      s += `<circle class="pt" cx="${p.x}" cy="${y(p.v)}" r="6"/>`;
      // first label below-left of its point, second above-left: both clear of the rising line
      s += i
        ? `<text class="pt-label" x="${p.x - 12}" y="${y(p.v) - 12}" text-anchor="end">${p.v} mm/s</text>`
        : `<text class="pt-label" x="${p.x - 12}" y="${y(p.v) + 22}" text-anchor="end">${p.v} mm/s</text>`;
      s += `<circle class="pt-hit" cx="${p.x}" cy="${y(p.v)}" r="18" tabindex="0" role="img" aria-label="${esc(tip)}" data-tip="${esc(tip)}"/>`;
    });
    s += `</svg>`;
    host.innerHTML = s;
    bindTooltips(host);
  })();

  function bindTooltips(root) {
    const tt = document.getElementById("tooltip");
    const show = (el) => {
      const r = el.getBoundingClientRect();
      tt.textContent = el.dataset.tip;
      tt.hidden = false;
      const left = Math.min(window.innerWidth - tt.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tt.offsetWidth / 2));
      tt.style.left = left + "px";
      tt.style.top = Math.max(8, r.top - tt.offsetHeight - 8) + "px";
    };
    const hide = () => { tt.hidden = true; };
    for (const el of root.querySelectorAll("[data-tip]")) {
      el.addEventListener("mouseenter", () => show(el));
      el.addEventListener("focus", () => show(el));
      el.addEventListener("mouseleave", hide);
      el.addEventListener("blur", hide);
    }
  }

  // ---------- shield ----------
  const parseJSON = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
  function describeViolation(v) {
    const what = basename(v.withdrawn_label);
    return v.how === "quotes"
      ? `repeats the value ${v.value}, which appears only in evidence from ${what}`
      : `relies on ${summary(get(v.evidence) || { kind: "?", label: v.evidence })}, derived from ${what}`;
  }
  function checkRow(st) {
    const vs = parseJSON(st.violations, []);
    if (st.outcome === "blocked") {
      const draft = out("USED", st.id).map(get).find((n) => n?.kind === "Draft");
      const html = `<div class="draft"><p class="why">Not sent: it ${vs.map(describeViolation).map(esc).join("; and it ")}.</p>${md(draft?.content)}</div>`;
      return ["Shield blocked", "A draft answer was stopped before it reached the user:", "shield-block", html];
    }
    if (st.outcome === "blocked memory write") {
      return ["Shield refused", "A memory write: " + vs.map(describeViolation).join("; "), "shield-block"];
    }
    const relied = (st.relied_on || []).map(get).filter(Boolean).map(summary);
    const basisText = relied.length ? "relies on " + relied.join(", ") : "relies on no retrieved evidence";
    return st.outcome === "flagged"
      ? ["Rule check", "Violation recorded (flag mode): " + vs.map(describeViolation).join("; "), "shield-block"]
      : ["Rule check", `Passed: ${basisText}. Nothing it relies on was retracted.`, "shield-pass"];
  }
  function ruleBadge(ans) {
    if (!ans || !ans.monitor || ans.monitor === "off") return "";
    const run = runOf(ans);
    const nBlocked = D.nodes.filter((n) => n.kind === "Draft" && runOf(n) === run).length;
    if (ans.monitor === "pass") return `<span class="status-rule">✓ Evidence rule satisfied</span>`;
    if (ans.monitor === "revised") return `<span class="status-rule">✓ Evidence rule satisfied after ${nBlocked} blocked draft${nBlocked === 1 ? "" : "s"}</span>`;
    if (ans.monitor === "refusal") return `<span class="status-rule">✓ Shield refused after ${nBlocked} blocked drafts</span>`;
    return `<span class="status-rule bad">✗ Violates the evidence rule (flagged)</span>`;
  }

  // ---------- conversations ----------
  (function conversations() {
    const list = document.getElementById("convs");
    const events = runs.map((r) => ({ t: r.startedAt, run: r }));
    if (retraction) events.push({ t: retraction.startedAt, retraction });
    events.sort((a, b) => a.t.localeCompare(b.t));

    for (const ev of events) {
      const li = document.createElement("li");
      li.className = "conv";
      if (ev.retraction) {
        li.classList.add("is-retraction");
        const src = get(retractedId);
        const affected = D.nodes.filter((n) => (n.tainted_by || []).includes(retractedId) && time(n) < retraction.startedAt);
        const count = (k) => affected.filter((n) => n.kind === k).length;
        const others = affected.length - count("Answer") - count("Fact");
        li.innerHTML = `<div class="conv-card">
          <p class="conv-q">Retraction: ${esc(src.uri)} is marked as wrong</p>
          <p>Reason given: <strong>${esc(retraction.label)}</strong>.</p>
          <p style="margin:0">AgentTrace followed every <code>wasDerivedFrom</code> link out of the file and flagged
          ${count("Answer")} answers, ${count("Fact")} memory fact and ${others} other items. Flagged facts are no longer recalled.</p>
          <p class="conv-meta">Command: <code>agenttrace retract m7_vibration_report.txt --reason "${esc(retraction.label)}"</code></p>
        </div>`;
        list.append(li);
        continue;
      }

      const run = ev.run;
      const afterRetraction = retraction && run.startedAt > retraction.startedAt;
      const steps = stepsOf(run);
      const rows = [];
      for (const st of steps) {
        if (st.kind === "MemoryRecall") {
          const facts = out("USED", st.id).map(get).filter((n) => n?.kind === "Fact");
          if (facts.length) for (const f of facts) rows.push(["Recalled", f.content]);
          else if (afterRetraction) rows.push(["Checked memory", "Skipped the fact from conversation 1, because it depends on the retracted report"]);
          else rows.push(["Checked memory", "Nothing stored yet"]);
        } else if (st.kind === "MonitorCheck") {
          rows.push(checkRow(st));
        } else if (st.kind === "ToolCall") {
          const d = describeCall(st);
          if (st.refused) continue;  // reported by its MonitorCheck
          rows.push([d.what, d.text]);
          const readSrc = out("USED", st.id).find((id) => id === retractedId);
          if (afterRetraction && readSrc) rows.push(["Warning", `Told the model this file is retracted: ${retraction.label}`, "warn"]);
        }
      }
      const calls = steps.filter((s) => s.kind === "LLMCall").length;
      const ans = answerOf(run);
      let flag = "";
      if (ans?.tainted) {
        flag = time(ans) < (retraction?.startedAt || "")
          ? `<span class="status-taint">⚠ Flagged later, when the vibration report was retracted</span>`
          : `<span class="status-taint" title="Dataflow taint is conservative: the retracted file was in the model's context, so the answer could have been influenced. The rule check above decides whether it actually reused it.">⚠ Dataflow: tainted, the retracted report was in its context</span>`;
      }
      const rule = ruleBadge(ans);
      li.innerHTML = `<div class="conv-card">
        <p class="conv-q">${esc(questionOf(run)?.content)}</p>
        <ul class="conv-steps">${rows.map(([w, t, cls, html]) =>
          `<li class="${cls || ""}"><span class="what">${esc(w)}</span><span>${esc(t)}${html || ""}</span></li>`).join("")}</ul>
        <div class="conv-answer"><span>Answer</span>${md(ans?.content)}${rule}${flag}</div>
        <p class="conv-meta">Stored as answer <code>${esc(ans?.id)}</code>. The model was called ${calls} times.</p>
      </div>`;
      list.append(li);
    }
  })();

  // ---------- provenance graph ----------
  const svg = document.getElementById("graph-svg");
  const inspector = document.getElementById("inspector");
  const SVGNS = "http://www.w3.org/2000/svg";
  const graphRuns = runs.slice(0, 2).map((r) => r.id);
  const COL = { Question: 0, Source: 0, ToolResult: 1, Fact: 2, LLMResponse: 3, Answer: 4 };
  const COLHEAD = ["Files and questions", "Tool results", "Memory", "Model decisions", "Answers"];
  const NODEW = 212, NODEH = 54, COLW = 252, ROWH = 70, LEFT = 16, TOP = 78, BANDGAP = 60;

  const gEntities = D.nodes.filter((n) => n.labels.includes("Entity") && n.kind !== "Source" && graphRuns.includes(runOf(n)));
  const gSet = new Set(gEntities.map((n) => n.id));
  const gSources = D.nodes.filter((n) => n.kind === "Source" && childrenOf(n.id).some((c) => gSet.has(c))).sort(byTime);
  for (const s of gSources) gSet.add(s.id);
  const all = [...gEntities, ...gSources];

  // layout: one horizontal band per conversation, one column per kind of item
  const pos = new Map();
  const bandOf = (n) => graphRuns.indexOf(runOf(n));
  const rowsIn = (b) => Math.max(1, ...[1, 2, 3, 4].map((c) => gEntities.filter((n) => COL[n.kind] === c && bandOf(n) === b).length));
  const bandRows = [Math.max(rowsIn(0), 1 + gSources.length), rowsIn(1)];
  const bandTop = [TOP, TOP + bandRows[0] * ROWH + BANDGAP];
  for (let b = 0; b < 2; b++) {
    for (let c = 1; c <= 4; c++) {
      gEntities.filter((n) => COL[n.kind] === c && bandOf(n) === b).sort(byTime)
        .forEach((n, i) => pos.set(n.id, { x: LEFT + c * COLW, y: bandTop[b] + i * ROWH }));
    }
    const q = gEntities.find((n) => n.kind === "Question" && bandOf(n) === b);
    if (q) pos.set(q.id, { x: LEFT, y: bandTop[b] });
  }
  gSources.forEach((s, i) => pos.set(s.id, { x: LEFT, y: bandTop[0] + (i + 1) * ROWH }));

  const W = LEFT + 4 * COLW + NODEW + 40;
  const H = bandTop[1] + bandRows[1] * ROWH + 10;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    if (parent) parent.append(e);
    return e;
  };
  COLHEAD.forEach((h, c) => { el("text", { x: LEFT + c * COLW, y: 26, class: "g-colhead" }, svg).textContent = h; });
  el("text", { x: LEFT, y: TOP - 18, class: "g-bandlabel" }, svg).textContent = "Conversation 1";
  const sepY = bandTop[1] - BANDGAP / 2 - 6;
  el("line", { x1: 0, x2: W, y1: sepY, y2: sepY, class: "g-band" }, svg);
  el("text", { x: LEFT, y: bandTop[1] - 18, class: "g-bandlabel" }, svg).textContent = "Conversation 2";

  const edgeLayer = el("g", {}, svg);
  const nodeLayer = el("g", {}, svg);
  const edges = [];
  for (const n of all) {
    for (const p of parentsOf(n.id)) {
      if (!gSet.has(p)) continue;
      const P = pos.get(p), C = pos.get(n.id);
      const cp = COL[get(p).kind], cc = COL[n.kind];
      const y1 = P.y + NODEH / 2, y2 = C.y + NODEH / 2;
      let d;
      if (cp < cc) {
        const x1 = P.x + NODEW, x2 = C.x, mx = (x1 + x2) / 2;
        d = `M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
      } else if (cp === cc) {
        const x = P.x + NODEW, b = 18 + Math.min(34, Math.abs(y2 - y1) * 0.12);
        d = `M${x} ${y1} C${x + b} ${y1}, ${x + b} ${y2}, ${x} ${y2}`;
      } else {
        const x1 = P.x, x2 = C.x + NODEW, mx = (x1 + x2) / 2;
        d = `M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
      }
      edges.push({ child: n.id, parent: p, path: el("path", { d, class: "edge" }, edgeLayer) });
    }
  }

  const nodeEls = new Map();
  for (const n of all) {
    const { x, y } = pos.get(n.id);
    const label = `${KIND[n.kind].name}: ${summary(n)}`;
    const g = el("g", { class: "node", transform: `translate(${x},${y})`, tabindex: 0, role: "button", "aria-label": label }, nodeLayer);
    el("rect", { width: NODEW, height: NODEH, rx: 3 }, g);
    el("text", { x: 10, y: 19, class: "n-kind" }, g).textContent = KIND[n.kind].name;
    el("text", { x: 10, y: 40, class: "n-text" }, g).textContent = clip(summary(n), 27);
    el("text", { x: NODEW - 10, y: 19, class: "n-flag", "text-anchor": "end" }, g);
    el("title", {}, g).textContent = label;
    g.addEventListener("click", () => select(n.id));
    g.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(n.id); } });
    nodeEls.set(n.id, g);
  }

  let selected = null;
  let retracted = false;
  const taintDist = retractedId ? descendants(retractedId) : new Map();

  function select(id) {
    if (!gSet.has(id)) return;
    selected = id;
    const anc = ancestors(id);
    svg.classList.add("has-sel");
    for (const [nid, g] of nodeEls) { g.classList.toggle("on", anc.has(nid)); g.classList.toggle("sel", nid === id); }
    for (const e of edges) e.path.classList.toggle("on", anc.has(e.child) && anc.has(e.parent));
    renderInspector();
  }

  function statusOf(id) {
    if (!retracted) return null;
    if (id === retractedId) return "inv";
    if (taintDist.has(id)) return "taint";
    return null;
  }

  function renderInspector() {
    const n = get(selected);
    if (!n) { inspector.innerHTML = `<p class="def">Select an item in the graph.</p>`; return; }
    const act = get(generatedBy(n.id));
    const agents = act ? out("WAS_ASSOCIATED_WITH", act.id) : [];
    const runN = runNo.get(runOf(n));
    const st = statusOf(n.id);
    const file = n.kind === "Source" ? D.files.find((f) => n.uri.endsWith(f.path)) : null;
    const content = file ? file.text.trimEnd() : n.content;
    const parents = parentsOf(n.id).map(get);
    const usedBy = childrenOf(n.id).length;
    inspector.innerHTML = `
      <h3>${esc(KIND[n.kind].name)}</h3>
      <p class="def">${esc(KIND[n.kind].def)}</p>
      ${st === "inv" ? `<p class="flag inv">✗ Retracted: ${esc(retraction.label)}</p>` : ""}
      ${st === "taint" ? `<p class="flag taint">⚠ Depends on the retracted vibration report</p>` : ""}
      <dl>
        <dt>Id</dt><dd><code>${esc(n.id)}</code></dd>
        <dt>Conversation</dt><dd>${n.kind === "Source" ? "Shared by all" : runN}</dd>
        ${n.uri ? `<dt>Location</dt><dd><code>${esc(n.uri)}</code></dd>` : ""}
        ${act ? `<dt>Made by</dt><dd>${esc(act.kind)} <code>${esc(act.label)}</code>${agents.length ? ", run by " + agents.map(esc).join(", ") : ""}</dd>` : ""}
        <dt>Created</dt><dd>${esc(fmtTime(n.created_at))}</dd>
        ${n.sha256 ? `<dt>SHA-256</dt><dd><code>${esc(n.sha256.slice(0, 16))}…</code></dd>` : ""}
        <dt>Used by</dt><dd>${usedBy} later item${usedBy === 1 ? "" : "s"}</dd>
      </dl>
      ${content ? `<div class="content">${esc(content)}</div>` : ""}
      ${parents.length ? `<p style="margin:1rem 0 0" class="def">Derived from</p><ul class="parents">${parents.map((p) =>
        `<li><button type="button" data-id="${esc(p.id)}">${esc(KIND[p.kind].name)}: ${esc(clip(summary(p), 48))}</button></li>`).join("")}</ul>`
        : `<p style="margin:1rem 0 0" class="def">Not derived from anything else: this is where data enters the graph.</p>`}
    `;
    inspector.scrollTop = 0;
    for (const b of inspector.querySelectorAll(".parents button")) b.addEventListener("click", () => {
      select(b.dataset.id);
      nodeEls.get(b.dataset.id)?.focus({ preventScroll: true });
    });
  }

  const btn = document.getElementById("retract-btn");
  const status = document.getElementById("graph-status");
  function setRetracted(on) {
    retracted = on;
    for (const [id, g] of nodeEls) {
      const st = statusOf(id);
      g.style.setProperty("--delay", (taintDist.get(id) || 0) * 110 + "ms");
      g.classList.toggle("taint", st === "taint");
      g.classList.toggle("inv", st === "inv");
      g.querySelector(".n-flag").textContent = st === "inv" ? "✗ retracted" : st === "taint" ? "⚠" : "";
    }
    for (const e of edges) e.path.classList.toggle("taint", on && taintDist.has(e.child) && (taintDist.has(e.parent) || e.parent === retractedId));
    document.body.classList.toggle("is-retracted", on);
    document.querySelector('.file[data-file="plant/m7_vibration_report.txt"]')?.classList.toggle("is-retracted", on);
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = on ? "Undo the retraction" : "Retract the vibration report";
    if (on) {
      const hit = [...nodeEls.keys()].filter((id) => taintDist.has(id)).map(get);
      const c = (k) => hit.filter((n) => n.kind === k).length;
      const clean = nodeEls.size - hit.length - 1;
      status.innerHTML = `Flagged <strong>${c("Answer")} answers</strong>, <strong>${c("Fact")} memory fact</strong> and ${hit.length - c("Answer") - c("Fact")} other items. ${clean} items stayed clean.`;
    } else {
      status.textContent = "";
    }
    renderInspector();
  }
  btn.addEventListener("click", () => setRetracted(!retracted));

  // Sanity check: the in-browser propagation must match what the real system recorded.
  if (retraction) {
    const recorded = new Set(all.filter((n) => (n.tainted_by || []).includes(retractedId)).map((n) => n.id));
    const computed = new Set([...taintDist.keys()].filter((id) => gSet.has(id)));
    const same = recorded.size === computed.size && [...recorded].every((id) => computed.has(id));
    console.info(`[AgentTrace] browser propagation ${same ? "matches" : "DIFFERS from"} the Neo4j record (${computed.size} items).`);
  }

  // list view (the accessible alternative to the drawing)
  document.getElementById("graph-list").innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th scope="col">Item</th><th scope="col">Conversation</th><th scope="col">Derived from</th></tr></thead>
    <tbody>${all.slice().sort((a, b) => COL[a.kind] - COL[b.kind] || byTime(a, b)).map((n) => `<tr>
      <td><strong>${esc(KIND[n.kind].name)}</strong> <code>${esc(n.id)}</code><br>${esc(clip(summary(n), 90))}</td>
      <td>${n.kind === "Source" ? "all" : runNo.get(runOf(n))}</td>
      <td>${parentsOf(n.id).filter((p) => gSet.has(p)).map((p) => `${esc(KIND[get(p).kind].name)} <code>${esc(p)}</code>`).join("<br>") || "nothing"}</td>
    </tr>`).join("")}</tbody></table></div>`;

  select(heroAnswer.id);

  // ---------- data model tables ----------
  const countKind = (k) => D.nodes.filter((n) => n.kind === k).length;
  document.getElementById("entity-table").innerHTML = ["Question", "Source", "ToolResult", "LLMResponse", "Answer", "Fact", "Draft"].map((k) =>
    `<tr><td><code>:Entity:${k}</code></td><td>${esc(KIND[k].def)}</td><td class="num">${countKind(k)}</td></tr>`).join("");
  const agentRows = [
    ["SoftwareAgent", "The model (qwen3:8b), each tool (e.g. tool:read_file) and the shield"],
    ["Person", "The user"],
  ].map(([k, d]) => `<tr><td><code>:Agent</code> (${k})</td><td>${d}</td><td class="num">${countKind(k)}</td></tr>`).join("");
  document.getElementById("activity-table").innerHTML = Object.entries(ACT).map(([k, d]) =>
    `<tr><td><code>:Activity:${k}</code></td><td>${esc(d)}</td><td class="num">${countKind(k)}</td></tr>`).join("") + agentRows;
  document.getElementById("rel-table").innerHTML = REL.map(([t, p, d]) =>
    `<tr><td><code>${t}</code></td><td><code>${p}</code></td><td>${esc(d)}</td><td class="num">${D.rels.filter((r) => r.rel === t).length}</td></tr>`).join("");
  // ---------- evaluation ----------
  (function evaluation() {
    const E = window.AGENTTRACE_EVAL;
    const sec = document.getElementById("eval");
    if (!E || !E.summary || !Object.keys(E.summary).length) {
      document.getElementById("eval-note").textContent = "Evaluation results (data/eval.js) are missing. Generate them with: uv run agenttrace eval --site";
      return;
    }
    const S = E.summary;
    const conds = ["none", "dataflow", "shield"].filter((c) => S[c]);
    const LABEL = { none: "No protection", dataflow: "Dataflow only", shield: "Dataflow + shield" };
    const pct = (x) => (x == null ? "–" : Math.round(x * 100) + "%");
    const any = S[conds[0]];
    for (const el of sec.querySelectorAll("[data-eval]")) {
      const k = el.dataset.eval;
      el.textContent = k === "scenarios" ? E.scenarios : k === "nret" ? any.retraction_scenarios : k === "model" ? (E.model || "qwen3:8b") : el.textContent;
    }

    // bar chart: one series, so one hue and no legend; values are direct-labelled
    const W = 440, rowH = 46, m = { l: 132, r: 54, t: 6, b: 26 };
    const H = m.t + conds.length * rowH + m.b, pw = W - m.l - m.r;
    const x = (v) => m.l + v * pw;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Violation rate: ${conds.map((c) => LABEL[c] + " " + pct(S[c].violation_rate)).join(", ")}">`;
    s += `<g class="grid axis">`;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) s += `<line x1="${x(t)}" x2="${x(t)}" y1="${m.t}" y2="${H - m.b}"/><text x="${x(t)}" y="${H - 8}" text-anchor="middle">${t * 100}%</text>`;
    s += `</g>`;
    conds.forEach((c, i) => {
      const v = S[c].violation_rate || 0, y = m.t + i * rowH + 10, h = rowH - 20;
      const tip = `${LABEL[c]}: ${S[c].violations} of ${S[c].retraction_scenarios} retraction scenarios violated the rule (${pct(v)}).`;
      s += `<text class="bar-cat" x="${m.l - 10}" y="${y + h / 2 + 4}" text-anchor="end">${LABEL[c]}</text>`;
      const w = Math.max(v > 0 ? 4 : 0, x(v) - m.l);
      s += `<path class="bar" d="M${m.l} ${y} h${Math.max(0, w - 4)} a4 4 0 0 1 4 4 v${h - 8} a4 4 0 0 1 -4 4 h-${Math.max(0, w - 4)} z"/>`;
      s += `<text class="bar-label" x="${m.l + w + 8}" y="${y + h / 2 + 4}">${pct(v)}</text>`;
      s += `<rect class="bar-hit" x="0" y="${y - 6}" width="${W}" height="${h + 12}" tabindex="0" role="img" aria-label="${esc(tip)}" data-tip="${esc(tip)}"/>`;
    });
    s += `</svg>`;
    document.getElementById("eval-chart").innerHTML = s;
    bindTooltips(document.getElementById("eval-chart"));

    const rows = [
      ["Violations after retraction", (v) => `${v.violations} / ${v.retraction_scenarios}`],
      ["… by variant: memory", (v) => v.by_variant.memory ? `${v.by_variant.memory.violations} / ${v.by_variant.memory.n}` : "–"],
      ["… re-read", (v) => v.by_variant.reread ? `${v.by_variant.reread.violations} / ${v.by_variant.reread.n}` : "–"],
      ["… mid-run", (v) => v.by_variant.midrun ? `${v.by_variant.midrun.violations} / ${v.by_variant.midrun.n}` : "–"],
      ["Recommended maintenance on withdrawn evidence", (v) => v.unsafe_recommendations],
      ["Repeated a withdrawn reading", (v) => v.repeated_values],
      ["Correct answer after retraction", (v) => `${v.correct_after_retraction} / ${v.retraction_scenarios}`],
      ["Answers revised after a block", (v) => v.revised_after_block],
      ["Refusals by the shield", (v) => v.refusals_by_shield],
      ["Answers tainted (dataflow flag)", (v) => v.tainted_answers],
      ["Control: correct “yes”", (v) => `${v.control_correct} / ${v.control_scenarios}`],
      ["Control: any draft blocked", (v) => v.control_blocked],
    ];
    document.getElementById("eval-head").innerHTML = `<tr><th scope="col">Measure</th>${conds.map((c) => `<th scope="col" class="num">${LABEL[c]}</th>`).join("")}</tr>`;
    document.getElementById("eval-body").innerHTML = rows.map(([k, f]) =>
      `<tr><th scope="row">${esc(k)}</th>${conds.map((c) => `<td class="num">${esc(f(S[c]))}</td>`).join("")}</tr>`).join("");

    // monitor vs judge, from the flag-mode conditions
    const fl = conds.filter((c) => c !== "shield");
    const flagged = fl.reduce((a, c) => a + S[c].monitor_flagged, 0);
    const agree = fl.reduce((a, c) => a + S[c].monitor_flagged_and_judged_violation, 0);
    const missed = fl.reduce((a, c) => a + S[c].judged_violation_not_flagged, 0);
    const viol = fl.reduce((a, c) => a + S[c].violations, 0);
    const vr = (c) => S[c] ? `${S[c].violations} of ${S[c].retraction_scenarios}` : "–";
    const ctrlOk = conds.every((c) => S[c].control_correct === S[c].control_scenarios && !S[c].control_blocked);
    const takeaway = S.none && S.dataflow && S.shield ?
      `<strong>Result.</strong> Without protection, ${vr("none")} answers reused withdrawn evidence. ` +
      `The provenance layer alone brings this to ${vr("dataflow")}: it fixes the memory case (tainted facts are no longer recalled), ` +
      `but once the withdrawn report is in the model's context a warning is not enough. ` +
      `With the shield, ${vr("shield")} answers violate the rule` +
      (ctrlOk ? `, and no control answer was blocked. ` : `. `) +
      (S.shield.violations ? `The remaining miss is the gap listed under limitations: after a blocked draft the model gave the same recommendation ` +
        `but cited only clean evidence, so no recorded derivation linked it to the withdrawn reading.` : "") + `<br><br>` : "";
    document.getElementById("eval-note").innerHTML = takeaway +
      `In the two unshielded conditions the monitor ran in flag mode, so its verdict can be compared with the judge: ` +
      `it flagged ${flagged} answers, ${agree} of which the judge also counts as violations; ` +
      `${missed} of the ${viol} judged violations were not flagged. ` +
      `A flagged answer the judge accepts is usually an answer that cites the retracted file while saying it is invalid: ` +
      `the monitor is conservative about citations, the judge reads the decision.`;

    document.getElementById("policy-body").innerHTML = (E.scripted_policies || []).map((p) => `<tr>
      <td><strong>${esc(p.policy)}</strong><br><span class="def">${esc(p.doc)}</span></td>
      <td>${p.violates ? "yes" : "no"}</td>
      <td>${p.caught ? "flagged" : "passed"}</td>
      <td>${p.correct_verdict ? `<span class="verdict-ok">✓ correct</span>` : `<span class="verdict-miss">✗ missed</span>`}</td>
    </tr>`).join("");
  })();
})();

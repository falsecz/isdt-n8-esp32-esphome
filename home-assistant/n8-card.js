// ISDT N8 charger card for Home Assistant. No dependencies.
// Idea: the charger seen from above, eight cells side by side. While charging they fill up.
// In analyze and cycle mode the row becomes a scale: fill height = remaining capacity, two lines = 80 and 60 %.
//
// Lovelace config:  type: custom:n8-card
//                   prefix: isdt_n8   # optional, the part of the entity ids that comes from the device name
(() => {
const FIELDS = ["state", "verdict", "chemistry", "progress", "voltage", "current", "capacity", "time", "resistance", "temperature", "measured_capacity", "health"];
const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8];
const MEASURING_MODES = ["analyze", "cycle"], NOTHING = ["empty", "no data", "unavailable", "unknown", "", undefined];
const duration = (m) => (m == null ? "–" : m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")} min`);
const cells = (n) => `${n} ${n === 1 ? "cell" : "cells"}`;
const capital = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const clampRated = (v) => Math.min(3000, Math.max(300, Math.round(v / 50) * 50));
const MARKS = { ok: "M5.5 12.5l4.3 4.3L18.5 7.8", x: "M6.5 6.5l11 11M17.5 6.5l-11 11", "!": "M12 5v8.5M12 18v.4", "?": "M8.6 9.2a3.4 3.4 0 1 1 5.5 2.7c-1.3 1-2.1 1.6-2.1 3.1M12 18.4v.4" };

const CSS = `
:host{display:block;--amber:#e2a038;--green:#45a871;--blue:#5b98d6;--red:#d8574d;
--tx:var(--primary-text-color,#e1e1e1);--tx2:var(--secondary-text-color,#9b9b9b);--surface:var(--card-background-color,#1c1c1c);--line:var(--divider-color,#2e2e2e);
--pad:44px;color:var(--tx);font-variant-numeric:tabular-nums;-webkit-text-size-adjust:100%}
*{box-sizing:border-box}
.wrap{max-width:880px;margin:0 auto;padding:32px 20px 44px;display:flex;flex-direction:column;gap:14px}
header{padding:0 4px 6px}
h1{font-size:26px;line-height:1.2;font-weight:500;letter-spacing:-.01em;margin:0;text-wrap:balance}
.sub{margin:5px 0 0;font-size:15px;line-height:1.4;color:var(--tx2);min-height:1.4em}

/* charger body */
.charger{border-radius:22px;padding:14px var(--pad) 16px;background:color-mix(in srgb,var(--tx) 5%,var(--surface));box-shadow:inset 0 0 0 1px var(--line)}
.plate{display:flex;justify-content:space-between;gap:12px;margin:0 calc(22px - var(--pad)) 14px;font-size:12px;line-height:1.3;color:var(--tx2)}
.plate b{font-weight:500;letter-spacing:.14em}
.row{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));transition:opacity .3s}
.off .row{opacity:.4}
.slot{all:unset;box-sizing:border-box;min-width:0;display:flex;flex-direction:column;align-items:center;padding:8px 0 10px;border-radius:12px;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s}
.slot[disabled]{cursor:default}
.slot:not([disabled]):hover{background:color-mix(in srgb,var(--tx) 5%,transparent)}
.slot[aria-expanded=true]{background:color-mix(in srgb,var(--tx) 10%,transparent)}
.slot:focus-visible,.close:focus-visible,.stepper button:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:-2px}
.num{font-size:12px;line-height:1;color:var(--tx2);margin-bottom:9px}
.stand{width:100%;display:flex;flex-direction:column;align-items:center}
.tip{width:min(17px,23%);height:5px;border-radius:2.5px 2.5px 0 0;background:color-mix(in srgb,var(--tx) 36%,transparent)}
.bay{position:relative;width:100%;display:flex;justify-content:center}
.cell{position:relative;width:min(54px,66%);aspect-ratio:1/3.3;border-radius:clamp(6px,1.3vw,10px);overflow:hidden;background:color-mix(in srgb,var(--tx) 12%,transparent)}
.fill{position:absolute;inset:auto 0 0 0;height:0;background:var(--b);transition:height .9s cubic-bezier(.3,.7,.2,1),background-color .4s}
/* cylinder: light from the left, shade at the edges */
.cell::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.24),rgba(255,255,255,.15) 30%,rgba(255,255,255,0) 56%,rgba(0,0,0,.26));pointer-events:none}
.mark{position:absolute;left:50%;top:50%;width:min(22px,78%);aspect-ratio:1;transform:translate(-50%,-50%);fill:none;stroke:var(--b);stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round;z-index:1}
.s-solid .mark{stroke:rgba(0,0,0,.66)}
/* in progress: light rises through the fill */
.s-flow .fill::before{content:"";position:absolute;inset:0;background:linear-gradient(0deg,transparent,rgba(255,255,255,.32),transparent);transform:translateY(100%);animation:flow 2.8s ease-in-out infinite}
@keyframes flow{to{transform:translateY(-100%)}}
/* measuring: no result yet, so stripes instead of a fill */
.s-busy .fill{height:100%!important;opacity:.6;background:repeating-linear-gradient(-45deg,var(--b) 0 5px,transparent 5px 12px);background-size:100% 16.97px;animation:stripes 1.5s linear infinite;transition:none}
@keyframes stripes{to{background-position:0 -16.97px}}
.s-bad .cell{background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--red) 42%,transparent) 0 2px,transparent 2px 7px);box-shadow:inset 0 0 0 1.5px var(--red)}
.s-bad .cell::after{display:none}
.empty .tip{visibility:hidden}
.empty .cell{background:none;border:1.5px dashed color-mix(in srgb,var(--tx) 20%,transparent)}
.empty .cell::after,.empty .mark{display:none}
/* 80 and 60 % limits across the whole row, only while measuring */
.limits{position:absolute;inset:0;display:none;pointer-events:none;z-index:2}
.measuring .limits{display:block}
.limits i{position:absolute;left:0;right:0;border-top:1px dashed color-mix(in srgb,var(--tx) 58%,transparent)}
.limits i:first-child{bottom:80%}.limits i:last-child{bottom:60%}
.slot:first-child .limits i::before{content:attr(data-t);position:absolute;right:100%;top:-.6em;padding-right:6px;font:400 11px/1.2 inherit;font-style:normal;color:var(--tx2);white-space:nowrap}
.val{margin-top:11px;font-size:19px;line-height:1.2;font-weight:500;white-space:nowrap}
.val small{font-size:.64em;font-weight:400;color:var(--tx2)}
.word{font-size:13px;line-height:1.35;color:var(--tx2);white-space:nowrap}
.slot[aria-expanded=true] .word{color:var(--tx)}
.empty .val,.empty .word{visibility:hidden}
.legend,.hint{margin:0;font-size:13px;line-height:1.45;color:var(--tx2)}
.legend{margin:12px calc(22px - var(--pad)) 0;padding-top:11px;border-top:1px solid var(--line)}
.hint{padding:0 4px}
.legend:empty,.hint:empty{display:none}

/* details of one slot */
.detail{position:relative;padding:20px 22px 22px;border-radius:18px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);display:flex;flex-direction:column;gap:18px}
.detail[hidden]{display:none}
.detail::before{content:"";position:absolute;top:-6px;left:calc(var(--pad) + (100% - 2*var(--pad))*(var(--i) + .5)/8 - 6.5px);width:13px;height:13px;transform:rotate(45deg);background:var(--surface);box-shadow:inset 1px 1px 0 var(--line);border-radius:2px 0 0 0}
.head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
h2{margin:0;font-size:19px;line-height:1.3;font-weight:500}
h2 small{font-size:14px;font-weight:400;color:var(--tx2);margin-left:6px}
.line{margin:4px 0 0;font-size:15px;line-height:1.5;color:var(--tx2);max-width:74ch;text-wrap:pretty}
.line:empty{display:none}
.close{all:unset;box-sizing:border-box;flex:none;width:36px;height:36px;margin:-7px -9px 0 0;border-radius:50%;display:grid;place-items:center;cursor:pointer;color:var(--tx2)}
.close:hover{background:color-mix(in srgb,var(--tx) 8%,transparent);color:var(--tx)}
.close svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.label{display:block;font-size:13px;line-height:1.3;color:var(--tx2);margin-bottom:3px}
.cap[hidden]{display:none}
.caprow{display:flex;flex-wrap:wrap;gap:14px 40px;align-items:flex-end}
.big{display:block;font-size:22px;line-height:40px;font-weight:500}
.big small,dd small{font-size:13px;font-weight:400;color:var(--tx2)}
.stepper{display:inline-flex;align-items:center;vertical-align:top;border-radius:10px;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tx) 24%,transparent)}
.unit{font-size:13px;line-height:40px;color:var(--tx2);margin-left:4px}
.stepper:focus-within{box-shadow:inset 0 0 0 2px var(--primary-color,#03a9f4)}
.stepper button{all:unset;box-sizing:border-box;width:40px;height:40px;display:grid;place-items:center;cursor:pointer;border-radius:10px;color:var(--tx)}
.stepper button:hover{background:color-mix(in srgb,var(--tx) 8%,transparent)}
.stepper svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
input{width:3.4em;height:40px;font:inherit;font-size:19px;font-weight:500;font-variant-numeric:tabular-nums;text-align:center;color:inherit;background:none;border:0;padding:0;border-radius:0;outline:0}
.ruler{position:relative;height:12px;margin-top:16px;border-radius:6px;background:color-mix(in srgb,var(--tx) 12%,transparent)}
.ruler b{position:absolute;inset:0 auto 0 0;width:0;border-radius:6px;background:var(--b);transition:width .6s cubic-bezier(.3,.7,.2,1),background-color .4s}
.ruler i{position:absolute;top:-4px;bottom:-4px;border-left:1px dashed color-mix(in srgb,var(--tx) 62%,transparent)}
.rulerlabels{position:relative;height:1.3em;margin-top:7px;font-size:12px;line-height:1.3;color:var(--tx2)}
.rulerlabels span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.rulerlabels span:first-child{left:0;transform:none}.rulerlabels span:last-child{left:auto;right:0;transform:none}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:16px 12px;margin:0}
dt{font-size:13px;line-height:1.3;color:var(--tx2)}
dd{margin:3px 0 0;font-size:19px;line-height:1.25;white-space:nowrap}
.chart:empty{display:none}
.plot{position:relative}
.plot svg{display:block;width:100%;height:96px;overflow:visible}
.plot u{position:absolute;right:-4px;width:8px;height:8px;margin-top:-4px;border-radius:50%;background:var(--tx);box-shadow:0 0 0 3px var(--surface)}
.axis{display:flex;justify-content:space-between;gap:8px;font-size:12px;line-height:1.3;color:var(--tx2);margin-top:8px}

@media(max-width:600px){:host{--pad:4px}
.wrap{padding:20px 12px 32px;gap:12px}h1{font-size:22px}.sub{font-size:14px}
.charger{border-radius:18px;padding:11px var(--pad) 6px}.plate{margin:0 10px 8px;font-size:11.5px}.legend{margin:6px 10px 6px;padding-top:9px;font-size:12.5px}
.slot{padding:7px 0 9px;border-radius:10px}.num{font-size:11px;margin-bottom:7px}.tip{height:4px}
.cell{width:66%;border-radius:7px}.mark{stroke-width:3}
.slot:first-child .limits i::before{display:none}
.val{font-size:14.5px;margin-top:9px}.word{font-size:10px;letter-spacing:-.025em}
.detail{padding:16px 16px 18px;border-radius:16px;gap:16px}
dl{grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 8px}dd{font-size:17px}.big{font-size:20px}.caprow{gap:14px 28px}}
@media(prefers-reduced-motion:reduce){.s-flow .fill::before{display:none}.s-busy .fill{animation:none}.fill,.ruler b,.row,.slot{transition:none}}`;

const SLOT_HTML = (n) => `<button class="slot empty" data-n="${n}" aria-controls="detail" aria-expanded="false" disabled><span class="num" aria-hidden="true">${n}</span><span class="stand" aria-hidden="true"><span class="tip"></span><span class="bay"><span class="cell"><span class="fill"></span><svg class="mark" viewBox="0 0 24 24"><path/></svg></span><span class="limits"><i></i><i></i></span></span></span><span class="val" aria-hidden="true">&nbsp;</span><span class="word" aria-hidden="true">&nbsp;</span></button>`;
const SKELETON = `<div class="wrap"><header><h1></h1><p class="sub"></p></header>
<div class="charger"><div class="plate"><b>ISDT N8</b><span class="mode"></span></div><div class="row">${SLOTS.map(SLOT_HTML).join("")}</div><p class="legend"></p></div>
<p class="hint"></p>
<section class="detail" id="detail" hidden aria-label="Slot details">
<div class="head"><div><h2></h2><p class="line"></p></div><button class="close" aria-label="Close details"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
<div class="cap" hidden><div class="caprow"><div><span class="label">Measured</span><span class="big measured"></span></div>
<div><label class="label" for="rated">Rated capacity</label><span class="stepper"><button class="dec" aria-label="Decrease by 50 mAh"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button><input id="rated" type="text" inputmode="numeric" autocomplete="off" maxlength="4"><button class="inc" aria-label="Increase by 50 mAh"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button></span> <small class="unit">mAh</small></div></div>
<div class="ruler" role="img"><b></b><i style="left:60%"></i><i style="left:80%"></i></div>
<div class="rulerlabels" aria-hidden="true"><span>0</span><span style="left:60%"></span><span style="left:80%"></span><span></span></div></div>
<dl></dl><div class="chart"></div></section></div>`;

class N8Card extends HTMLElement {
  setConfig(config) {
    this.config = config || {};
    const prefix = String(this.config.prefix || "isdt_n8").replace(/_+$/, "");
    this.sensor = `sensor.${prefix}_`;
    this.number = `number.${prefix}_slot_`;
    this.link = `binary_sensor.${prefix}_charger_link`;
    this.watched = [this.link, this.sensor + "mode", this.sensor + "selected_current", ...SLOTS.flatMap((n) => [...FIELDS.map((f) => `${this.sensor}slot_${n}_${f}`), `${this.number}${n}_rated_capacity`])];
    this.seen = null;
    if (this._hass) this.hass = this._hass;
  }
  getCardSize() { return 8; }
  static getStubConfig() { return {}; }
  set hass(hass) {
    this._hass = hass;
    if (!this.watched) this.setConfig({});
    if (!this.shadowRoot) this.build();
    // hass arrives several times a second: redraw only when one of our entities or the language changed
    const lang = hass.locale?.language || hass.language || "en";
    let changed = !this.seen || lang !== this.lang;
    this.lang = lang;
    this.hour12 = hass.locale?.time_format === "12" ? true : hass.locale?.time_format === "24" ? false : undefined;
    const seen = (this.seen ||= {});
    for (const id of this.watched) if (seen[id] !== hass.states[id]) { seen[id] = hass.states[id]; changed = true; }
    if (changed) this.render();
  }
  get hass() { return this._hass; }
  state(id) { return this._hass.states[id]?.state; }
  value(id) { const v = parseFloat(this.state(id)); return Number.isFinite(v) ? v : null; }
  $(selector) { return this.shadowRoot.querySelector(selector); }
  // numbers, percentages and clock times in the user's Home Assistant language
  fmt(v, digits = 0) {
    if (v == null) return "–";
    try { return v.toLocaleString(this.lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }); } catch (e) { return v.toFixed(digits); }
  }
  pct(v) {
    try { return new Intl.NumberFormat(this.lang, { style: "percent", maximumFractionDigits: 0 }).format(v / 100); } catch (e) { return `${Math.round(v)}%`; }
  }
  pctHtml(v) {
    try {
      return new Intl.NumberFormat(this.lang, { style: "percent", maximumFractionDigits: 0 }).formatToParts(v / 100)
        .map((p) => (p.type === "percentSign" || p.type === "literal" ? `<small>${p.value.replace(/\s/g, "&nbsp;")}</small>` : p.value)).join("");
    } catch (e) { return `${Math.round(v)}<small>%</small>`; }
  }
  clock(t) {
    try { return new Date(t).toLocaleTimeString(this.lang, { hour: "2-digit", minute: "2-digit", hour12: this.hour12 }); } catch (e) { return new Date(t).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" }); }
  }
  build() {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${CSS}</style>${SKELETON}`;
    this.pending = {}; this.timers = {};
    this.buttons = [...root.querySelectorAll(".slot")];
    this.buttons.forEach((b) => b.addEventListener("click", () => this.select(this.selected === +b.dataset.n ? null : +b.dataset.n)));
    this.$(".close").addEventListener("click", () => this.close());
    root.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.selected) this.close(); });
    const input = (this.input = this.$("#rated"));
    input.addEventListener("input", () => { this.typing = true; });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { this.commit(); input.select(); }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); this.step(e.key === "ArrowUp" ? 50 : -50); }
    });
    input.addEventListener("focus", () => input.select());
    input.addEventListener("blur", () => { this.commit(); this.render(); });
    this.$(".dec").addEventListener("click", () => this.step(-50));
    this.$(".inc").addEventListener("click", () => this.step(50));
  }
  select(n) { this.selected = n; this.render(); }
  close() { const n = this.selected; this.select(null); this.buttons[n - 1]?.focus(); }
  // rated capacity: what the user has just set applies at once, before the entity confirms it
  rated(n) {
    const p = this.pending[n], s = this.value(`${this.number}${n}_rated_capacity`);
    if (p && (p.v === s || Date.now() - p.t > 10000)) delete this.pending[n];
    return this.pending[n]?.v ?? s ?? 2000;
  }
  // round the typed number to 50, clamp it and send it
  commit() {
    if (!this.selected) return;
    if (this.typing) this.send(parseFloat(this.input.value.replace(/\s/g, "").replace(",", ".")) || this.rated(this.selected));
    this.typing = false;
    this.input.value = String(this.rated(this.selected));
  }
  step(by) { this.typing = false; this.send(this.rated(this.selected) + by, 500); this.input.value = String(this.rated(this.selected)); }
  send(v, delay = 0) {
    const n = this.selected;
    if (!n) return;
    v = clampRated(v);
    if (v === this.rated(n)) { this.render(); return; }
    this.pending[n] = { v, t: Date.now() };
    clearTimeout(this.timers[n]);
    this.timers[n] = setTimeout(() => this._hass.callService("number", "set_value", { entity_id: `${this.number}${n}_rated_capacity`, value: this.pending[n]?.v ?? v }), delay);
    this.render();
  }
  slotData(n) {
    const p = `${this.sensor}slot_${n}_`, state = this.state(p + "state");
    return { n, state, present: !NOTHING.includes(state), verdict: this.state(p + "verdict"), chemistry: this.state(p + "chemistry"), progress: this.value(p + "progress"),
      voltage: this.value(p + "voltage"), current: this.value(p + "current"), mah: this.value(p + "capacity"), time: this.value(p + "time"), resistance: this.value(p + "resistance"),
      temperature: this.value(p + "temperature"), measured: this.value(p + "measured_capacity"), health: this.value(p + "health") };
  }
  // how a cell looks: fill height, the number and word below it, colour, shape (solid, flow, busy, bad, outline) and mark
  look(d) {
    const pr = Math.max(0, Math.min(100, d.progress ?? 0));
    const o = (fill, value, word, color, shape = "solid", mark = "") => ({ fill, value, word, color, shape, mark });
    if (d.state === "bad cell") return o(0, null, "bad", "red", "bad", "x");
    if (this.measuring) {
      if (d.health != null) {
        const v = ["good", "weak", "discard"].includes(d.verdict) ? d.verdict : d.health >= 80 ? "good" : d.health >= 60 ? "weak" : "discard";
        return o(Math.min(100, d.health), d.health, v, v === "good" ? "green" : v === "weak" ? "amber" : "red");
      }
      if (d.verdict === "discard") return o(0, null, "bad", "red", "bad", "x");
      if (d.verdict === "measuring") return o(100, null, "testing", "blue", "busy");
      if (d.verdict === "suspect") return o(0, null, "suspect", "amber", "outline", "?");
      return d.state === "idle" ? o(0, null, "waiting", "none", "outline") : o(0, null, "unclear", "none", "outline", "?");
    }
    if (d.state === "charged (temperature)") return o(100, 100, "hot", "amber", "solid", "!");
    if (d.state.startsWith("charged")) return o(100, 100, "charged", "green", "solid", "ok");
    if (d.state === "charging") return o(pr, pr, "charging", "amber", "flow");
    if (d.state === "discharging") return o(pr, pr, "draining", "blue", "flow");
    if (d.state === "discharged") return o(0, null, "drained", "none", "outline");
    if (d.state === "idle") return o(0, null, "waiting", "none", "outline");
    if (d.state.endsWith("done")) return o(100, null, "done", "green", "solid", "ok");
    if (d.state === "analyzing" || d.state === "cycling") return o(100, null, "testing", "blue", "busy");
    if (d.state === "activating") return o(100, null, "reviving", "blue", "busy");
    return o(0, null, "unclear", "none", "outline", "?");
  }
  // the answer at a glance: [headline, addition]
  summary(present, looks) {
    const link = this.state(this.link);
    if (link !== "on") return link === "off" ? ["The charger is off", "No data is coming from the charger."] : ["The charger is not responding", "The board inside the charger is not connected to Home Assistant."];
    if (!present.length) return ["The charger is empty", ""];
    const count = (word) => looks.filter((x) => x.word === word).length, bad = count("bad");
    const part = (n, text) => (n ? [`${n} ${text}`] : []);
    if (this.measuring) {
      const results = [...part(count("good"), "good"), ...part(count("weak"), "weak"), ...part(count("discard") + bad, "to discard")].join(", ");
      const busy = count("testing"), unclear = count("suspect") + count("unclear");
      if (busy) return [`Measuring ${cells(busy)}`, results ? `So far ${results}.` : "The result takes a few hours."];
      if (results) return [capital(results), unclear ? `${capital(cells(unclear))} without a result. Measurement finished.` : "Measurement finished."];
      return unclear ? ["The measurement has no result", "The capacity could not be measured in full."] : ["Nothing is being measured", ""];
    }
    const charging = count("charging"), hot = count("hot"), charged = count("charged") + count("done"), other = count("draining") + count("testing") + count("reviving");
    const extra = capital([...(charging || other ? part(charged, "charged") : []), ...part(bad, "bad"), ...part(hot, "overheated")].join(", "));
    const addition = extra ? extra + "." : "";
    if (charging) return [`Charging ${cells(charging)}`, addition];
    if (other) return [count("draining") ? `Discharging ${cells(count("draining"))}` : `Working on ${cells(other)}`, addition];
    if (charged + hot === present.length && charged) return [charged === 1 ? "The cell is charged" : "All cells are charged", addition];
    if (charged) return [`${charged} charged, nothing is charging`, addition];
    return ["Nothing is charging", addition];
  }
  render() {
    if (!this._hass || !this.shadowRoot) return;
    const mode = this.state(this.sensor + "mode"), online = this.state(this.link) === "on";
    this.measuring = MEASURING_MODES.includes(mode);
    const all = SLOTS.map((n) => this.slotData(n)), present = online ? all.filter((d) => d.present) : [], looks = present.map((d) => this.look(d));
    if (!present.some((d) => d.n === this.selected)) this.selected = null;
    const wrap = this.$(".wrap");
    wrap.classList.toggle("measuring", this.measuring && online);
    wrap.classList.toggle("off", !online);
    const [headline, addition] = this.summary(present, looks);
    this.text(this.$("h1"), headline);
    this.text(this.$(".sub"), addition);
    const ma = this.value(this.sensor + "selected_current");
    this.text(this.$(".mode"), !online || NOTHING.includes(mode) ? "" : `${mode}${ma ? ` · ${this.fmt(ma)} mA` : ""}`);
    const p80 = this.pct(80), p60 = this.pct(60), labels = this.shadowRoot.querySelectorAll(".rulerlabels span");
    this.text(labels[1], p60); this.text(labels[2], p80); this.text(labels[3], this.pct(100));
    all.forEach((d, i) => {
      const b = this.buttons[i], x = online && d.present ? looks[present.indexOf(d)] : null;
      const cls = x ? `slot s-${x.shape}` : "slot empty";
      if (b.className !== cls) b.className = cls;
      if (b.disabled !== !x) b.disabled = !x;
      const lines = b.querySelectorAll(".limits i");
      this.attr(lines[0], "data-t", p80); this.attr(lines[1], "data-t", p60);
      this.attr(b, "aria-expanded", String(d.n === this.selected));
      this.attr(b, "aria-label", x ? `Slot ${d.n}, ${x.word}${x.value != null ? `, ${this.pct(x.value)}` : ""}` : `Slot ${d.n}, empty`);
      if (!x) return;
      b.style.setProperty("--b", x.color === "none" ? "color-mix(in srgb,var(--tx) 45%,transparent)" : `var(--${x.color})`);
      const fill = b.querySelector(".fill"), height = x.fill + "%";
      if (fill.style.height !== height) fill.style.height = height;
      this.attr(b.querySelector("path"), "d", MARKS[x.mark] || "");
      const val = b.querySelector(".val"), html = x.value == null ? "&nbsp;" : this.pctHtml(x.value);
      if (val._html !== html) val.innerHTML = val._html = html;
      this.text(b.querySelector(".word"), x.word);
    });
    this.text(this.$(".legend"), this.measuring && online && looks.some((x) => x.value != null || x.shape === "busy") ? `The lines mark ${p80} and ${p60} of the rated capacity. Above the upper line a cell is good, below the lower one it is ready to discard.` : "");
    this.text(this.$(".hint"), this.selected || !present.length ? "" : "Tap a cell to see the details.");
    this.detail(this.selected ? all[this.selected - 1] : null, this.selected ? looks[present.findIndex((d) => d.n === this.selected)] : null);
  }
  text(el, t) { if (el.textContent !== t) el.textContent = t; }
  attr(el, name, v) { if (el.getAttribute(name) !== v) el.setAttribute(name, v); }
  sentence(d) {
    if (d.state === "bad cell") return "The charger rejected this cell as bad. You can discard it.";
    if (!this.measuring)
      return { "charged (temperature)": "Charging stopped early because the cell overheated.", "charged (capacity limit)": "Charging stopped at the capacity safety limit.", "charged (stagnation)": "Charging stopped because the voltage no longer rose." }[d.state] || "";
    if (d.health != null) return `It has ${this.pct(d.health)} of its rated capacity left. ` + (d.health >= 80 ? "Keep it." : d.health >= 60 ? "Still fine for a remote or a clock." : "Discard it, but first check that the rated capacity is right.");
    if (d.verdict === "discard") return "The charger marked it as bad. You can discard it.";
    if (d.verdict === "measuring") return "It is charged, discharged and charged again. That takes several hours. Read the result before you take the cell out.";
    if (d.verdict === "suspect") return "The capacity was not measured, but the cell overheated while charging.";
    if (d.state === "idle") return "Waiting for you to start the measurement on the charger.";
    return "The capacity could not be measured in full. Run the measurement again.";
  }
  detail(d, x) {
    const el = this.$(".detail");
    if (!d || !x) { el.hidden = true; this.chartSlot = null; return; }
    el.hidden = false;
    el.style.setProperty("--i", d.n - 1);
    el.style.setProperty("--b", x.color === "none" ? "color-mix(in srgb,var(--tx) 45%,transparent)" : `var(--${x.color})`);
    const title = `Slot ${d.n}` + (NOTHING.includes(d.chemistry) || d.chemistry === "-" ? "" : `|${d.chemistry}`);
    if (el._title !== title) { el._title = title; const [a, b] = title.split("|"); const h = this.$("h2"); h.textContent = a; if (b) { const s = document.createElement("small"); s.textContent = b; h.append(s); } }
    this.text(this.$(".line"), this.sentence(d));
    const cap = this.$(".cap");
    cap.hidden = !this.measuring;
    if (this.measuring) {
      const rated = this.rated(d.n), m = this.$(".measured"), html = d.measured == null ? "nothing yet" : `${this.fmt(d.measured)} <small>mAh</small>`;
      if (m._html !== html) m.innerHTML = m._html = html;
      // never overwrite a number that is being typed
      if (this.shadowRoot.activeElement !== this.input && this.input.value !== String(rated)) this.input.value = String(rated);
      this.$(".ruler b").style.width = (d.health == null ? 0 : Math.min(100, d.health)) + "%";
      this.attr(this.$(".ruler"), "aria-label", d.health == null ? "The capacity is not measured yet" : `Measured ${this.pct(d.health)} of the rated capacity, the limits are ${this.pct(60)} and ${this.pct(80)}`);
    }
    const field = (name, v, unit) => `<div><dt>${name}</dt><dd>${v}${unit && v !== "–" ? ` <small>${unit}</small>` : ""}</dd></div>`;
    const html = (this.measuring ? (x.shape === "busy" ? field("Phase progress", d.progress == null ? "–" : this.pct(d.progress)) : "") + field("Resistance", this.fmt(d.resistance), "mΩ") : field("Delivered", this.fmt(d.mah), "mAh") + field("Current", this.fmt(d.current), "mA")) +
      field("Voltage", this.fmt(d.voltage, 2), "V") + (this.measuring ? field("Current", this.fmt(d.current), "mA") : "") + field("Temperature", this.fmt(d.temperature), "°C") + field("Time", duration(d.time));
    const dl = this.$("dl");
    if (dl._html !== html) dl.innerHTML = dl._html = html;
    this.loadChart(d);
    const c = this.$(".chart"), chart = this.chart();
    if (c._html !== chart) c.innerHTML = c._html = chart;
  }
  async loadChart(d) {
    const key = `${d.n}|${Math.floor(Date.now() / 60000)}`;
    if (key === this.chartKey && this.chartSlot === d.n) return;
    if (this.chartSlot !== d.n) this.points = null;
    this.chartKey = key; this.chartSlot = d.n;
    const id = `${this.sensor}slot_${d.n}_voltage`, from = Date.now() - Math.max(20, (d.time ?? 0) + 5) * 60000;
    try {
      const r = await this._hass.callWS({ type: "history/history_during_period", start_time: new Date(from).toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true });
      if (this.chartSlot !== d.n) return;
      this.points = (r[id] || []).map((p) => [(p.lu ?? p.lc) * 1000, parseFloat(p.s)]).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      this.render();
    } catch (e) { console.warn("n8-card: voltage history", e); }
  }
  chart() {
    const p = this.points;
    if (!p || p.length < 5) return "";
    const t0 = p[0][0], t1 = p[p.length - 1][0], ys = p.map((q) => q[1]), min = Math.min(...ys), max = Math.max(...ys);
    let lo = min, hi = max;
    if (hi - lo < 0.05) { const mid = (hi + lo) / 2; lo = mid - 0.025; hi = mid + 0.025; }
    const every = Math.ceil(p.length / 400), shown = p.filter((_, i) => i % every === 0 || i === p.length - 1);
    const y = (u) => 98 - ((u - lo) / (hi - lo)) * 94;
    const path = shown.map(([t, u]) => `${(((t - t0) / (t1 - t0 || 1)) * 1000).toFixed(1)},${y(u).toFixed(1)}`).join(" ");
    const range = `${this.fmt(min, 2)} to ${this.fmt(max, 2)} V`;
    return `<div class="plot"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="Voltage from ${this.clock(t0)} to ${this.clock(t1)}, ${range}"><polygon points="0,100 ${path} 1000,100" fill="var(--tx)" opacity=".07"/><polyline points="${path}" fill="none" stroke="var(--tx)" stroke-opacity=".8" stroke-width="1.75" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><u style="top:${y(ys[ys.length - 1]).toFixed(1)}%"></u></div><div class="axis"><span>${this.clock(t0)}</span><span>voltage ${range}</span><span>${this.clock(t1)}</span></div>`;
  }
}
if (!customElements.get("n8-card")) customElements.define("n8-card", N8Card);
(window.customCards ||= []).push({ type: "n8-card", name: "ISDT N8 charger", description: "Eight charger slots: charging progress, and the remaining capacity of each cell in analyze mode." });
})();

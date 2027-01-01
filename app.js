// SPDX-License-Identifier: AGPL-3.0-or-later
// Sassy Scandal for phones (Android), Windows and web browsers (iPhone too).
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The puzzles, pages, sounds and letters are the same files the Linux app uses.
"use strict";
const NAME = "Sassy Scandal";
const $ = id => document.getElementById(id);
const native = window.AppNative || null;
const PIPER = !!(native && native.make);      // Windows and Android make Piper voices; a web page uses the device's voice
const VOICE_NAME = PIPER ? "The Piper voice" : "The voice";
SassyVoice.setup(native);
const KEY = "sassyscandal";
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.users) return v; } catch (e) { /* none yet */ } return { last: null, users: {} }; }
const P = load();
function persist() { if (!user) return; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { say("Could not save. The storage for this app may be full.", true); } }
const DEFAULTS = { speech: true, voice: "kristin", rate: 1, sounds: true, effectsVolume: 80, music: true, musicVolume: 25, sass: true, places: false, big: false, contrast: false };
function fillSettings(s) { s = s || {}; for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k]; for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k]; if (!SassyVoice.VOICES[s.voice]) s.voice = "kristin"; return s; }
let user = null, signedIn = false, S = fillSettings({ speech: !P.reader }), guestSave = newSave();
const prof = () => user ? P.users[user] : null;
function save() { const p = prof(); if (!p) return guestSave; p.save = fixSave(p.save); return p.save; }
async function hashPin(pin, salt) {
  const text = salt + ":" + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return "f" + h.toString(16);
}
const newSalt = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

// ---- Speech: letters are recordings; words come from Piper, or from the device's voice on a web page.
// text: words, or a list of words and letters ({ l: "CAT" }). short: what the line at the bottom shows instead.
let lastText = "", alt = false;
function say(text, urgent, short) {
  if (!text || !text.length) return;
  lastText = text; alt = !alt;
  $("status").textContent = (S.speech && short || (typeof text === "string" ? text : sayText(text))) + (alt ? "" : " ");
  if (S.speech) SassyVoice.say(text, !!urgent, S.rate, S.voice);
}
function hush() { SassyVoice.stop(); }

// ---- Sound: effects made when first needed; tunes made in the background (a Web Worker).
let ac = null; const buffers = {}; let musicSrc = null, musicGain = null, song = null; const pending = {};
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SK.SOUND_RATE }); } catch (e) { try { ac = new AudioContext(); } catch (e2) { ac = null; } } }
  if (ac && ac.state === "suspended") ac.resume();
  return ac;
}
function toBuffer(b) { const a = audio(); if (!a) return null; const buf = a.createBuffer(2, b.l.length, SK.SOUND_RATE); buf.copyToChannel(b.l, 0); buf.copyToChannel(b.r, 1); return buf; }
let worker = null, songLoud = false;
try {
  const src = "var SKIT=(" + SonaSoundKit.toString() + ")();onmessage=function(e){var b=SKIT.makeMusic(e.data);postMessage({name:e.data,l:b.l,r:b.r},[b.l.buffer,b.r.buffer]);};";
  worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  worker.onmessage = e => { buffers["m:" + e.data.name] = toBuffer(e.data); delete pending[e.data.name]; if (song === e.data.name) { song = null; music(e.data.name, songLoud); } };
} catch (e) { worker = null; }
function play(name, pan, vol) {
  if (!S.sounds) return; const a = audio(); if (!a) return;
  if (!buffers[name]) buffers[name] = toBuffer(SK.makeSound(name));
  if (!buffers[name]) return;
  const src = a.createBufferSource(); src.buffer = buffers[name];
  const g = a.createGain(); g.gain.value = (vol === undefined ? 1 : vol) * S.effectsVolume / 100;
  let node = src.connect(g);
  if (pan && a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node = node.connect(p); }
  node.connect(a.destination); src.start();
}
function stopMusic() { if (musicSrc) { try { musicSrc.stop(); } catch (e) { /* already stopped */ } musicSrc = null; } }
// loud: a song the player chose to hear, not music in the background.
function music(name, loud) {
  if (song === name && musicSrc) return;
  stopMusic(); song = name; songLoud = !!loud;
  if (!name || !S.music) return;
  const a = audio(); if (!a) return;
  const b = buffers["m:" + name];
  if (!b) { if (worker) { if (!pending[name]) { pending[name] = 1; worker.postMessage(name); } } else setTimeout(() => { if (song === name) { buffers["m:" + name] = toBuffer(SK.makeMusic(name)); song = null; music(name, songLoud); } }, 400); return; }
  musicSrc = a.createBufferSource(); musicSrc.buffer = b; musicSrc.loop = true;
  musicGain = a.createGain(); musicGain.gain.value = Math.max(S.musicVolume, songLoud ? 80 : 0) / 100;
  musicSrc.connect(musicGain).connect(a.destination); musicSrc.start();
}
function refreshMusic() { const s = song; stopMusic(); song = null; music(s, songLoud); }
// Who reads: the app's voice, or the screen reader. Remembered for the sign in page, guests and new players too.
const freshSettings = () => fillSettings({ speech: !P.reader });
function setReader(on) {
  if (on !== S.speech) return; S.speech = !on; P.reader = on; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* not kept */ }
  applyLooks(); hush(); if (G) toGrid(); const s = $("s_reader"); if (s) s.value = on ? "1" : "0";
  say(on ? "Your screen reader reads to you now. The app's voice is off. To bring it back, press F2, or choose it here in Settings." : VOICE_NAME + " reads to you now.", true);
}
function applyLooks() { document.body.classList.toggle("contrast", !!S.contrast); document.body.classList.toggle("big", !!S.big); 
  // While the app's own voice talks, a screen reader does not read the line at the bottom too.
  $("status").setAttribute("aria-live", S.speech ? "off" : "assertive"); }

// ---- Building pages -----------------------------------------------------------------------
let backFn = null, pageId = "";
function el(tag, props, kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) { if (k === "text") e.textContent = props[k]; else if (k === "cls") e.className = props[k]; else e.setAttribute(k, props[k]); }
  for (const kid of kids || []) if (kid) e.appendChild(kid);
  return e;
}
function btn(label, fn, desc, aria) {
  const b = el("button", { type: "button", text: label });
  if (aria || desc) b.setAttribute("aria-label", (aria || label) + (desc ? ". " + desc : ""));
  b.addEventListener("click", () => { audio(); play("click", 0, 0.5); fn(); });
  return b;
}
const p_ = (text, cls) => el("p", { text: text, cls: cls || "" });
function page(id, title, kids, focus, back) {
  stopGame();
  pageId = id; backFn = back || null;
  const m = $("main"); m.innerHTML = "";
  const h = el("h1", { text: title, tabindex: "-1" }); m.appendChild(h);
  for (const k of kids) if (k) m.appendChild(k);
  document.title = title.startsWith(NAME) ? title : title + " - " + NAME; (focus || h).focus(); window.scrollTo(0, 0);
}
function select(id, label, options, value, onChange) {
  const s = el("select", { id: id });
  options.forEach((o, i) => { const opt = el("option", { value: String(i), text: o }); if (i === value) opt.selected = true; s.appendChild(opt); });
  s.addEventListener("change", () => onChange(parseInt(s.value, 10)));
  return [el("label", { for: id, text: label }), s];
}

// ---- Pages shared with the Linux app (pages.js) -----------------------------------------------
let here = ["home"];
function show(spec) {
  persist(); here = spec.here || here;
  const buttons = spec.buttons.map(b => { const e = btn(b.label, () => doButton(b), b.desc); e._spec = b; return e; });
  const back = spec.back ? () => open(...spec.back) : spec.backAct ? () => act_(spec.backAct) : null;
  const words = spec.lines.map(l => p_(l.head || l, l.head ? "big" : "pagetext"));
  page(spec.id || here[0], spec.title, words.concat(buttons), spec.reading && !S.speech ? null : buttons[0], back);
  if (spec.music !== undefined) music(spec.music);
  say(spec.say, true, spec.short);
}
function open(name, ...args) { const spec = PAGES[name](save(), ...args); spec.here = [name, ...args]; show(spec); }
function act_(name) { ({ account: accountPage, settings: settingsPage, signin: () => signInPage() })[name](); }
function doButton(b) {
  if (b.go) { if (b.go[0] === "home") homePage(); else open(...b.go); } else if (b.play) startGame(...b.play); else if (b.game) startWords(...b.game); else if (b.act) act_(b.act);
}
function homePage(greet) { const spec = PAGES.home(save(), user, greet); spec.here = ["home"]; show(spec); backFn = null; }

// ---- Sign in ------------------------------------------------------------------------------------
const names = () => Object.keys(P.users).sort((a, b) => (b === P.last) - (a === P.last) || a.localeCompare(b));
function nameTaken(n, except) { return Object.keys(P.users).some(k => k !== except && k.toLowerCase() === n.toLowerCase()); }
function badName(n, except) { return !n ? "Please type a name first." : n === "__proto__" || n.length > 40 ? "Please choose a shorter name." : nameTaken(n, except) ? "There is already a player called " + n + ". Choose another name, or sign in as " + n + "." : ""; }
function field(id, label, type, auto) { const e = el("input", { type: type, id: id, autocomplete: auto || "off" }); if (type === "text") e.maxLength = 40; return [el("label", { for: id, text: label }), e]; }
const onEnter = (inputs, go) => inputs.forEach(i => i.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); go(); } }));
function problem(text, input) { play("wrong"); say(text, true); if (input) input.focus(); }
function signInPage(first) {
  user = null; signedIn = false; S = Object.assign({}, S, { speech: !P.reader }); applyLooks(); music("strut");
  const people = names().map(n => btn("Sign in as " + n, () => signIn(n), (P.users[n].salt ? "Has a password. " : "") + plural(totalStars(fixSave(P.users[n].save)), "star")));
  const fresh = btn("Sign up: make a new player", () => newPlayerPage(), "Your progress and settings are saved");
  page("signin", "Welcome to " + NAME, [p_(WELCOME), p_(people.length ? "Sign in with your name, sign up as a new player, or play as a guest." : "Sign up to save your progress, or play as a guest."),
    ...people, fresh, btn("Play as a guest", () => useProfile(null), "Nothing is saved"), btn("Help", () => helpPage())], people[0] || fresh);
  say((first ? NAME + ". " + WELCOME + " " : "") + (people.length ? "Sign in with your name, sign up as a new player, or play as a guest." : "Sign up to save your progress, or play as a guest."), true);
}
function signIn(n) {
  const u = P.users[n]; if (!u.salt) { useProfile(n); return; }
  const [l, inp] = field("pw", "Password", "password", "current-password");
  const go = async () => { if (await hashPin(inp.value, u.salt) === u.hash) useProfile(n); else { inp.value = ""; problem("That password is not right. Try again.", inp); } };
  onEnter([inp], go);
  page("password", "Password for " + n, [l, inp, btn("Sign in", go), btn("Back", () => signInPage())], inp, () => signInPage());
  say("Type the password for " + n + ", then press Sign in.", true);
}
function newPlayerPage(keepGuest) {
  const [l0, nm] = field("nm", "Your name", "text", "nickname"), [l1, pw] = field("p1", "Password (you can leave it empty)", "password", "new-password"), [l2, pw2] = field("p2", "Type the password again", "password", "new-password");
  const go = async () => {
    const n = nm.value.trim().replace(/\s+/g, " "), err = badName(n);
    if (err) { problem(err, nm); return; }
    if (pw.value !== pw2.value) { problem("The two passwords are not the same.", pw); return; }
    const salt = pw.value ? newSalt() : "";
    P.users[n] = { salt: salt, hash: salt ? await hashPin(pw.value, salt) : "", settings: keepGuest ? S : freshSettings(), save: keepGuest ? guestSave : newSave() };
    useProfile(n, true);
  };
  onEnter([nm, pw, pw2], go);
  page("newplayer", "Sign up", [p_("Your progress is saved on this device only. If you forget a password, it cannot be found again."), l0, nm, l1, pw, l2, pw2, btn("Make my player", go), btn("Back", () => signedIn ? accountPage() : signInPage())], nm, () => signedIn ? accountPage() : signInPage());
  say("Sign up. Type your name. A password is only needed if you want one. Then press Make my player.", true);
}
function changeNamePage() {
  const [l, nm] = field("nm", "New name", "text"); nm.value = user;
  const go = () => { const n = nm.value.trim().replace(/\s+/g, " "); if (n === user) { accountPage(); return; } const err = badName(n, user); if (err) { problem(err, nm); return; } P.users[n] = P.users[user]; delete P.users[user]; P.last = user = n; persist(); accountPage("Your name is now " + n + "."); };
  onEnter([nm], go);
  page("rename", "Change my name", [l, nm, btn("Use this name", go), btn("Back", () => accountPage())], nm, () => accountPage());
  say("Type your new name, then press Use this name.", true);
}
function useProfile(n, fresh) {
  user = n; signedIn = true;
  if (n) { const u = P.users[n]; u.settings = fillSettings(u.settings); u.save = fixSave(u.save); S = u.settings; P.last = n; persist(); }
  else { S = freshSettings(); guestSave = newSave(); }
  applyLooks(); refreshMusic(); play("hello");
  homePage(n ? (fresh ? "Welcome, " + n + "!" : "Welcome back, " + n + "!") : "Hello, guest! Your progress will not be saved.");
}

// ---- A puzzle -----------------------------------------------------------------------------------
// The letters are real buttons, so TalkBack and VoiceOver can go through them. With the app's own voice the
// keyboard focus stays on the whole grid; with the voice off it goes to each letter, for a screen reader.
let G = null, drag = null, cells = [], gridEl = null, linesEl = null, leftEl = null, wordEls = [], ending = false;
const SVG = "http://www.w3.org/2000/svg";
let W = null, wp = null, wb = [];
function stopGame() { W = null; if (G) { G.pause(); G = null; persist(); } drag = null; ending = false; }
function startGame(level, n) {
  stopGame(); const g = new Game(level, n, { save: save(), sass: S.sass, places: S.places }), size = g.p.size;
  gridEl = el("div", { id: "grid", role: "application", tabindex: "0", "aria-label": "Letters, " + size + " by " + size + ". Arrow keys move, Space picks a letter." });
  gridEl.style.setProperty("--n", size); cells = [];
  linesEl = document.createElementNS(SVG, "svg"); linesEl.setAttribute("viewBox", "0 0 " + size + " " + size); linesEl.setAttribute("aria-hidden", "true"); gridEl.appendChild(linesEl);
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    const b = el("button", { type: "button", tabindex: "-1", cls: "cell", text: g.p.grid[r][c] }); b.dataset.r = r; b.dataset.c = c;
    b.addEventListener("click", e => { if (!G || (e.detail && Date.now() - dragged < 400)) return; audio(); G.r = r; G.c = c; run(G.mark()); }); cells.push(b); gridEl.appendChild(b);
  }
  gridEl.addEventListener("pointerdown", e => { const c = cellAt(e); if (c && G) { drag = { from: c, to: c }; } });
  gridEl.addEventListener("pointermove", e => { const c = drag && cellAt(e); if (c && (c[0] !== drag.to[0] || c[1] !== drag.to[1])) { drag.to = c; drawLines(); } });
  leftEl = el("h2", {}); const words = el("div", { id: "words", role: "group", "aria-label": "Words to look for" });
  wordEls = g.p.words.map(w => { const b = btn(w.show, () => { if (G) run(G.hint(w)); }, "Press for a hint"); b.classList.add("word"); b._w = w; words.appendChild(b); return b; });
  const ask = (label, fn, desc) => btn(label, () => { if (G) run(fn()); }, desc);
  const ears = el("details", {}, [el("summary", { text: "Buttons that read to you" }), el("div", { cls: "row" }, [ask("Read the row", () => G.line("row"), "Key 1"), ask("Read the column", () => G.line("column"), "Key 2"), ask("Slanting down", () => G.line("down"), "Key 3"), ask("Slanting up", () => G.line("up"), "Key 4"), ask("Letters around me", () => G.around(), "Key 5"), ask("Where am I", () => G.where(), "Key 6"), ask("Words left", () => G.list(), "Key 7. W opens the list"), ask("Spell a word", () => G.spell(), "Key 0")])]);
  ears.open = !!(native && native.isScreenReaderOn && native.isScreenReaderOn());
  page("play", g.title(), [p_("Theme: " + g.p.about + ". " + LEVELS[level].how), el("div", { id: "board" }, [gridEl, el("div", { id: "side" }, [leftEl, words, el("div", { cls: "row" }, [ask("Hint", () => G.hint(), "Key 8"), btn("How to play", keysHelp, "Key 9"), btn("Leave the puzzle", leaveGame, "Escape. What you found is kept")]), ears])])], gridEl, leaveGame);
  G = g; music(null); persist(); refresh(); run(G.intro());
}
let dragged = 0;
function cellAt(e) { const t = document.elementFromPoint(e.clientX, e.clientY), b = t && t.closest && t.closest(".cell"); return b ? [+b.dataset.r, +b.dataset.c] : null; }
window.addEventListener("pointerup", () => { const d = drag; drag = null; if (!d || !G) return; if (d.from[0] === d.to[0] && d.from[1] === d.to[1]) return; dragged = Date.now(); audio(); run(G.choose(...d.from, ...d.to, true)); });
window.addEventListener("pointercancel", () => { drag = null; drawLines(); });
function run(evs) {
  let first = true; for (const e of evs) { if (e.sound) play(e.sound, e.pan); if (e.say) { say(e.say, first, e.short); first = false; } }
  refresh(); const g = G; if (g && g.over && !ending) { ending = true; persist(); setTimeout(() => { if (G === g) { persist(); show(resultSpec(save(), g, !!user)); } }, 2200); }
}
function band(a, cls) { const l = document.createElementNS(SVG, "line"), same = a[0] === a[2] && a[1] === a[3]; l.setAttribute("x1", a[1] + 0.5); l.setAttribute("y1", a[0] + 0.5); l.setAttribute("x2", a[3] + 0.5 + (same ? 0.001 : 0)); l.setAttribute("y2", a[2] + 0.5); l.setAttribute("class", cls); linesEl.appendChild(l); }
function drawLines() {
  if (!G) return; linesEl.textContent = "";
  G.p.words.forEach((w, i) => { if (G.found[w.w]) band([w.r, w.c, w.r + w.dr * (w.w.length - 1), w.c + w.dc * (w.w.length - 1)], "found f" + i % 8); });
  const b = G.band(drag); if (b) band(b, "pick");
}
function refresh() {
  if (!G) return; drawLines(); const n = G.left().length; leftEl.textContent = n ? plural(n, "word") + " to find" : "All found!";
  cells.forEach((b, i) => { const r = Math.floor(i / G.p.size), c = i % G.p.size, here = r === G.r && c === G.c, start = G.start && G.start.r === r && G.start.c === c; b.classList.toggle("here", here);
    const name = b.textContent + (S.places ? ", row " + (r + 1) + ", column " + (c + 1) : "") + (start ? ", start" : "") + (G.isFound(r, c) ? ", found" : ""); if (b.getAttribute("aria-label") !== name) b.setAttribute("aria-label", name); });
  for (const b of wordEls) { const f = !!G.found[b._w.w]; if (f !== b.classList.contains("done")) { b.classList.toggle("done", f); b.setAttribute("aria-label", b._w.show + (f ? ", found" : ". Press for a hint")); } }
}
function toGrid() { if (S.speech) { if (document.activeElement !== gridEl) gridEl.focus({ preventScroll: true }); } else cells[G.r * G.p.size + G.c].focus({ preventScroll: true }); }
function leaveGame() { const l = G.level; stopGame(); open("level", l); }
function keysHelp() { say(HELP_KEYS.join(" "), true, S.speech ? "Reading the keys. Press Escape to leave the puzzle, or any other key to go on." : ""); }
// The word list: W opens it, the arrows go from word to word, W or Escape goes back to the letters.
const inWords = () => !!G && !G.over && wordEls.includes(document.activeElement);
function toWord(w, open) { const b = wordEls.find(b => b._w === w), ev = G.look(open ? null : w); b.focus(); if (S.speech) run(ev); else if (open) say(ev[0].say, true); }
function leaveWordList() { const ev = G.go(G.r, G.c, true); toGrid(); if (S.speech) run(ev); }
function wordListKey(k) {   // true if it was used
  if (k === "w") { leaveWordList(); return true; }
  const to = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: "first", End: "last" }[k]; if (!to) return false;
  const w = G.nextWord(document.activeElement._w, to); if (w) toWord(w); else { play("bump"); say(to > 0 ? "Last word." : "First word.", true); } return true;
}
function gameKey(e) {   // a key in a puzzle; true if it was used
  const k = e.key, m = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k], on = gridEl.contains(document.activeElement), isW = k.toLowerCase() === "w"; let ev = null, letter = false;
  if (G.over && isW) return true;
  if (inWords() && wordListKey(isW && !e.shiftKey ? "w" : isW ? "" : k)) return true;
  if (m) { ev = G.move(...m); letter = true; }
  else if (k === " " || k === "Enter") { if (!on && document.activeElement !== document.body) return false; if (e.repeat) return true; ev = G.mark(); }
  else if (k === "Home") { ev = G.go(G.r, 0); letter = true; } else if (k === "End") { ev = G.go(G.r, G.p.size - 1); letter = true; }
  else if (k === "PageUp") { ev = G.go(0, G.c); letter = true; } else if (k === "PageDown") { ev = G.go(G.p.size - 1, G.c); letter = true; }
  else if (k === "Backspace") ev = G.cancel();
  else if (k === "9") { toGrid(); keysHelp(); return true; }
  else if (/^[0-8]$/.test(k)) ev = [() => G.spell(), () => G.line("row"), () => G.line("column"), () => G.line("down"), () => G.line("up"), () => G.around(), () => G.where(), () => G.list(), () => G.hint()][+k]();
  else if (isW && !e.shiftKey) { toWord(G.left()[0], true); return true; }
  else if (/^[a-zA-Z]$/.test(k)) ev = G.jump(k, e.shiftKey);
  if (!ev) return false;
  if (G.over) { run(ev); return true; }
  toGrid();
  // With the voice off the focus reads a plain move, so the line at the bottom stays quiet.
  if (letter && !S.speech) { for (const x of ev) if (x.sound) play(x.sound, x.pan); refresh(); if (ev[0].sound === "bump") run(ev.slice(1)); } else run(ev);
  return true;
}

// ---- A word or trivia game -----------------------------------------------------------------------
function startWords(id, level, n) {
  stopGame(); const w = new WordGame(id, level, { save: save(), sass: S.sass, n: n });
  const inp_ = el("input", { type: "text", id: "guess", inputmode: "numeric", autocomplete: "off" }), go = () => { const t = inp_.value; inp_.value = ""; if (W) runWords(W.guess(t)); }; onEnter([inp_], go);
  wp = { status: p_(""), prompt: p_("", "big"), lines: el("div", {}), list: el("div", { role: "group", "aria-label": "Answers" }), entry: el("div", {}, [el("label", { for: "guess", text: "Your guess" }), inp_, btn("Guess", go)]), input: inp_ }; wb = [];
  page("words", w.title, [wp.status, wp.prompt, wp.lines, wp.list, wp.entry, el("div", { cls: "row" }, [btn("Repeat", () => runWords([{ say: W.tell() }]), "Key R"), w.hintable ? btn("Hint", () => runWords(W.hint()), "Key H") : null, btn("Leave the game", leaveWords, "Escape")])], null, leaveWords);
  W = w; music(null); refreshWords(); runWords(W.intro());
}
function leaveWords() { const w = W; stopGame(); if (w) open("gamelevel", w.id, w.level); else open("games"); }
function runWords(evs) {
  if (!W) return; const w = W; for (const e of evs) if (e.sound) play(e.sound, e.pan);
  if (w.over) { persist(); show(gameResult(save(), w, !!user)); return; }
  refreshWords(); const t = evs.filter(e => e.say).map(e => e.say).join(" "); if (t) say(t, true, W.phase === "told" || W.entry ? "" : W.status());
}
function refreshWords() {
  wp.status.textContent = W.status(); wp.prompt.textContent = W.prompt; wp.lines.textContent = ""; for (const l of W.lines) wp.lines.appendChild(p_(l));
  const a = document.activeElement, had = a && a._b ? a._b.id : null; let focus = null;
  if (wb.length !== W.buttons.length || wb.some((b, i) => b._b.id !== W.buttons[i].id || !b._b.card && b._b.label !== W.buttons[i].label)) {
    wp.list.textContent = ""; const many = W.buttons.some(b => b.toggle); wp.list.className = W.buttons.some(b => b.card) ? "cards four" : many ? "cards" : "";
    wb = W.buttons.map(b => { const e = btn(b.label, () => { if (W) runWords(W.press(b.id)); }); e._b = b; if (!b.toggle && many) e.classList.add("whole"); wp.list.appendChild(e); return e; });
    focus = wb.find(b => b._b.id === had) || wb[0];
  }
  wb.forEach((e, i) => { const b = e._b = W.buttons[i]; if (b.toggle) { e.setAttribute("aria-pressed", String(!!b.on)); e.classList.toggle("picked", !!b.on); }
    // A flipped card changes in place, so that the focus stays on it.
    if (b.card) { if (e.textContent !== b.show) e.textContent = b.show; if (e.getAttribute("aria-label") !== b.label) e.setAttribute("aria-label", b.label); e.classList.toggle("picked", b.up); e.classList.toggle("done", b.done); } });
  wp.entry.hidden = !W.entry; if (W.entry) focus = wp.input; if (focus && focus !== document.activeElement) focus.focus();
}
function wordKey(e) {   // a key in a word game; true if it was used
  const k = e.key.toLowerCase(), m = { arrowdown: 1, arrowright: 1, arrowup: -1, arrowleft: -1 }[k];
  const at = wb.indexOf(document.activeElement);
  if (m && at >= 0 && W.buttons[at].card) {   // up and down go to the card above or below
    const cols = W.buttons[at].cols, to = at + (k === "arrowdown" ? cols : k === "arrowup" ? -cols : m);
    if (to >= 0 && to < wb.length && (k === "arrowdown" || k === "arrowup" || Math.floor(to / cols) === Math.floor(at / cols))) wb[to].focus(); else { play("bump"); say({ arrowdown: "Bottom row.", arrowup: "Top row.", arrowleft: "Left edge.", arrowright: "Right edge." }[k], true); }
    return true;
  }
  if (m) { const l = [...document.querySelectorAll("#main button")].filter(b => b.offsetParent), i = l.indexOf(document.activeElement); l[(i + m + l.length) % l.length].focus(); return true; }
  if (e.repeat) return false;
  if (k === "r") runWords([{ say: W.tell() }]); else if (k === "h") runWords(W.hint()); else if (k === "c" && W.id === "clique") runWords(W.press("check")); else if (k === "n") runWords(W.press("next"));
  else if (/^[1-9]$/.test(k)) { const b = W.buttons[k - 1]; if (b) runWords(W.press(b.id)); } else return false;
  return true;
}

// ---- Account, settings, help ---------------------------------------------------------------------------
function accountPage(note) {
  const kids = []; let text;
  if (user) {
    text = "You are signed in as " + user + ". Your progress saves by itself.";
    kids.push(btn("Save now", () => { persist(); play("saved"); say("Saved!", true); }), btn("Change my name", changeNamePage), btn("Change my password", passwordPage), btn("Switch player", () => signInPage()), btn("Make a new player", () => newPlayerPage()));
  } else {
    text = "You are playing as a guest, so nothing is saved yet. Make a player to keep your progress.";
    kids.push(btn("Make a player and keep my progress", () => newPlayerPage(true)), btn("Sign in", () => signInPage()));
  }
  kids.push(btn("Back", () => homePage()));
  page("account", "Sign in and save progress", [p_(text)].concat(kids), kids[0], () => homePage());
  say((note ? note + " " : "") + "Sign in and save progress. " + text, true);
}
function passwordPage() {
  const u = P.users[user], [lo, old] = field("op", "Old password", "password", "current-password"), [l1, p1] = field("np1", "New password (empty for none)", "password", "new-password"), [l2, p2] = field("np2", "Type the new password again", "password", "new-password");
  const go = async () => {
    if (u.salt && await hashPin(old.value, u.salt) !== u.hash) { problem("The old password is not right.", old); return; }
    if (p1.value !== p2.value) { problem("The two new passwords are not the same.", p1); return; }
    u.salt = p1.value ? newSalt() : ""; u.hash = u.salt ? await hashPin(p1.value, u.salt) : "";
    persist(); accountPage(u.salt ? "Your new password is saved." : "Your password is removed.");
  };
  onEnter([old, p1, p2], go);
  page("password2", "Change my password", (u.salt ? [lo, old] : []).concat([l1, p1, l2, p2, btn("Change password", go), btn("Back", () => accountPage())]), u.salt ? old : p1, () => accountPage());
  say("Change your password. " + (u.salt ? "Type your old password first." : "Type a new password, twice."), true);
}
function settingsPage() {
  const keep = () => { persist(); applyLooks(); };
  const check = (label, key, after) => { const id = "s_" + key, c = el("input", { type: "checkbox", id: id }); c.checked = !!S[key]; c.addEventListener("change", () => { S[key] = c.checked; keep(); if (after) after(); play("click"); }); return el("label", { for: id }, [c, document.createTextNode(" " + label)]); };
  const range = (label, key, lo, hi, step, after) => { const id = "s_" + key, r = el("input", { type: "range", id: id, min: String(lo), max: String(hi), step: String(step) }); r.value = S[key]; r.addEventListener("change", () => { S[key] = parseFloat(r.value); keep(); if (after) after(); }); return el("label", { for: id }, [document.createTextNode(label + " "), r]); };
  const who = Object.keys(SassyVoice.VOICES), voices = PIPER ? select("s_voice", "Piper voice", who.map(k => SassyVoice.VOICES[k]), who.indexOf(S.voice), v => { S.voice = who[v]; keep(); say("Hello, my name is " + SassyVoice.VOICES[S.voice].split(",")[0] + ". I will read to you.", true); }) : [];
  const reader = select("s_reader", "Who reads to me", [VOICE_NAME + " in this app", "My screen reader"], S.speech ? 0 : 1, v => setReader(v === 1));
  page("settings", "Settings", [...reader, ...voices, range("Voice speed", "rate", 0.5, 2, 0.1), check("Sassy comments", "sass"), check("Say the row and column with every letter", "places"),
    check("Sound effects", "sounds"), range("Effects volume", "effectsVolume", 0, 100, 5), check("Music", "music", refreshMusic), range("Music volume", "musicVolume", 0, 100, 5, () => { if (musicGain) musicGain.gain.value = S.musicVolume / 100; }),
    check("Large text", "big"), check("High contrast", "contrast"),
    p_(user ? "Settings are saved for " + user + "." : "You are a guest: only who reads to you is remembered. Sign in to save all settings."), btn("Sign in and save progress", () => accountPage()), btn("Back", () => homePage())], reader[1], () => homePage());
  say("Settings. First: who reads to you, the app's voice or your screen reader. Then sassy comments, sounds, music and text size.", true);
}
function helpPage() { const spec = PAGES.help(save(), !signedIn); spec.here = ["help"]; show(spec); }

// ---- Keys (Windows, or a keyboard on a phone or tablet) ---------------------------------------------------
document.addEventListener("keydown", e => {
  wakeUp();
  if (e.key === "Escape") { hush(); if (inWords()) { e.preventDefault(); leaveWordList(); return; } if (backFn) { e.preventDefault(); backFn(); } return; }
  if (e.key === "F1") { e.preventDefault(); if (pageId !== "help") helpPage(); return; }
  if (e.key === "F2") { e.preventDefault(); setReader(S.speech); return; }
  if (e.key === "F3") { e.preventDefault(); S.sounds = !S.sounds; persist(); say(S.sounds ? "Sound effects on." : "Sound effects off.", true); return; }
  if (e.key === "F4") { e.preventDefault(); S.music = !S.music; persist(); refreshMusic(); say(S.music ? "Music on." : "Music off.", true); return; }
  if (e.ctrlKey || e.altKey || e.metaKey || /INPUT|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
  if (pageId === "play" && G && gameKey(e)) e.preventDefault();
  else if (pageId === "words" && W && wordKey(e)) e.preventDefault();
});
// Phone browsers only speak after the first touch or key, so the first one repeats the welcome.
let firstTouch = true;
function wakeUp() { audio(); if (firstTouch) { firstTouch = false; if (!native && pageId === "signin" && lastText) say(lastText, true); } }
document.addEventListener("pointerdown", wakeUp, { once: true });
// Android: the Back button, and leaving the app.
window.appBack = () => { if (backFn) { hush(); backFn(); return true; } return false; };
window.appPause = () => { persist(); hush(); stopMusic(); song = null; if (G) { G.pause(); persist(); } };

applyLooks();
signInPage(true);

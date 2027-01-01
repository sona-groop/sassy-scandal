// SPDX-License-Identifier: AGPL-3.0-or-later
// Sassy Scandal: makes the 3,200 puzzles and plays them. No screen, no sound and no speech here:
// every action gives back a list of events ({ sound, pan, say }), and the apps play them.
// "say" is a list of pieces: plain words, or { l: "CAT" } for letters read out one by one.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var VERSION = "1.9.1";
var PER_LEVEL = 800;
var LEVELS = {
  easy: { name: "Easy", size: 8, count: 6, min: 3, max: 6, dirs: [[0, 1], [1, 0]], how: "Words go across and down." },
  medium: { name: "Medium", size: 11, count: 9, min: 4, max: 10, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1]], how: "Words go across, down and on a slant, always from left to right or top to bottom." },
  hard: { name: "Hard", size: 12, count: 11, min: 4, max: 11, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0]], how: "Words go across, down and on a slant, and some go backwards or straight up." },
  challenging: { name: "Challenging", size: 14, count: 13, min: 5, max: 12, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]], how: "Words go in all eight directions, backwards too." }
};
var LEVEL_IDS = ["easy", "medium", "hard", "challenging"];
var ALL_DIRS = LEVELS.challenging.dirs;
var DIR_NAMES = { "0,1": "across, to the right", "1,0": "straight down", "1,1": "down and to the right", "-1,1": "up and to the right", "0,-1": "backwards, to the left", "-1,0": "straight up", "-1,-1": "up and to the left", "1,-1": "down and to the left" };

// So that F and S, or M and N, are never mixed up.
var AS_IN = {}; "apple banana cookie diamond eagle flower giggle honey icicle jellybean kitten lemon muffin noodle orange popcorn queen rainbow sugar tiger umbrella violin waffle xylophone yellow zebra".split(" ").forEach(function (w) { AS_IN[w[0].toUpperCase()] = w; });

// ---- Chance that is the same on every device --------------------------------------------------
function makeRng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function seedOf(text) { var h = 2166136261; for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function shuffled(list, rng) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }
function lettersOf(w) { return w.toUpperCase().replace(/[^A-Z]/g, ""); }
function backwards(s) { return s.split("").reverse().join(""); }

// ---- Which theme and which words -----------------------------------------------------------------
// Every puzzle has a theme of its own. They are mixed, so that neighbors are not alike.
var PUZZLE_THEMES = {}; LEVEL_IDS.forEach(function (l) { PUZZLE_THEMES[l] = l === "hard" ? shuffled(HARD_THEMES, makeRng(seedOf("themes hard"))) : shuffled(MORE_THEMES[l], makeRng(seedOf("themes " + l))).concat(shuffled(NEW_THEMES[l], makeRng(seedOf("new themes " + l)))); });
function themeOf(level, n) { return PUZZLE_THEMES[level][n - 1]; }
function themeText(T) { return T.title === T.topic ? T.title : T.title + ", " + T.topic; }
function pickWords(level, n) {
  var L = LEVELS[level], out, rng = makeRng(seedOf("words " + level + n));
  for (var guard = 0; guard < 200; guard++) {
    out = [];
    shuffled(themeOf(level, n).words, rng).forEach(function (w) {   // no word may hide inside another one
      var a = lettersOf(w), b = backwards(a); if (out.length >= L.count || a.length < L.min || a.length > L.max) return;
      if (out.every(function (o) { var c = lettersOf(o); return c.indexOf(a) < 0 && c.indexOf(b) < 0 && a.indexOf(c) < 0 && b.indexOf(c) < 0; })) out.push(w);
    });
    if (out.length === L.count) break;
  }
  return out;
}
// ---- Building the grid --------------------------------------------------------------------------------
// Rude words that chance could spell in the filling letters, written so that nobody has to read them (ROT13).
var RUDE = "nff,fuvg,shpx,phag,qvpx,pbpx,ovgpu,juber,fyhg,snt,avttre,avttn,gvgf,cvff,encr,frk,phz,wvmm,anmv,xxx,gjng,cbea,erneq,xvxr,fcvp,puvax,ubzb,qlxr,chffl,cravf,ahqr,obbo,cbb,crr,qnza,uryy,xvyy,qvr"
  .split(",").map(function (w) { return w.replace(/[a-z]/g, function (c) { return String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97); }).toUpperCase(); });
function findAll(grid, word) {   // every place where the word can be read, each line of letters once
  var n = grid.length, out = [], seen = {};
  for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
    if (grid[r][c] !== word[0]) continue;
    for (var d = 0; d < 8; d++) {
      var dr = ALL_DIRS[d][0], dc = ALL_DIRS[d][1], er = r + dr * (word.length - 1), ec = c + dc * (word.length - 1);
      if (er < 0 || ec < 0 || er >= n || ec >= n) continue;
      var i = 1; while (i < word.length && grid[r + dr * i][c + dc * i] === word[i]) i++;
      if (i < word.length) continue;
      var a = r * n + c, b = er * n + ec, key = Math.min(a, b) + "-" + Math.max(a, b);
      if (!seen[key]) { seen[key] = 1; out.push({ r: r, c: c, dr: dr, dc: dc }); }
    }
  }
  return out;
}
function tryGrid(level, words, rng) {
  var L = LEVELS[level], n = L.size, grid = [], own = [], placed = [];
  for (var r = 0; r < n; r++) { grid.push(new Array(n).fill("")); own.push(new Array(n).fill(false)); }
  var order = words.slice().sort(function (a, b) { return lettersOf(b).length - lettersOf(a).length; }), dirs = [];
  for (var k = 0; k < order.length; k++) {
    var w = lettersOf(order[k]), spots = [];
    if (!dirs.length) dirs = shuffled(L.dirs, rng);      // each direction gets its turn
    var d = dirs.pop();
    for (var pass = 0; pass < 2 && !spots.length; pass++) {
      (pass ? L.dirs : [d]).forEach(function (dir) {
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
          var er = r + dir[0] * (w.length - 1), ec = c + dir[1] * (w.length - 1); if (er < 0 || ec < 0 || er >= n || ec >= n) continue;
          var cross = 0, i = 0; for (; i < w.length; i++) { var g = grid[r + dir[0] * i][c + dir[1] * i]; if (g === w[i]) cross++; else if (g) break; }
          if (i === w.length && cross < w.length) { spots.push([r, c, dir]); if (cross) spots.push([r, c, dir], [r, c, dir]); }
        }
      });
    }
    if (!spots.length) return null;
    var s = spots[Math.floor(rng() * spots.length)];
    for (var i = 0; i < w.length; i++) { grid[s[0] + s[2][0] * i][s[1] + s[2][1] * i] = w[i]; own[s[0] + s[2][0] * i][s[1] + s[2][1] * i] = true; }
    placed.push({ show: order[k], w: w, r: s[0], c: s[1], dr: s[2][0], dc: s[2][1] });
  }
  // Easy is filled with any letters. The harder levels use letters from the words themselves.
  var mix = "EEEAAAIIOOTTNNSSRRLLDDCCMMPPGGHHBBUFYWKV" + (level === "easy" ? "JXQZ" : placed.map(function (p) { return p.w; }).join("").repeat({ medium: 1, hard: 2, challenging: 3 }[level]));
  var fill = function () { return mix[Math.floor(rng() * mix.length)]; };
  for (r = 0; r < n; r++) for (var c = 0; c < n; c++) if (!own[r][c]) grid[r][c] = fill();
  // GRASS may be a word. Two words that cross may not spell something rude together.
  var insideOne = function (f, len) { return placed.some(function (p) { for (var i = 0; i < len; i++) { var hit = false; for (var j = 0; j < p.w.length && !hit; j++) hit = p.r + p.dr * j === f.r + f.dr * i && p.c + p.dc * j === f.c + f.dc * i; if (!hit) return false; } return true; }); };
  for (var round = 0; round < 60; round++) {
    var bad = [];
    var check = function (word, real) { findAll(grid, word).forEach(function (f) {
      if (real && ((f.r === real.r && f.c === real.c && f.dr === real.dr && f.dc === real.dc) || (f.r === real.r + real.dr * (word.length - 1) && f.c === real.c + real.dc * (word.length - 1) && f.dr === -real.dr && f.dc === -real.dc))) return;
      var free = []; for (var i = 0; i < word.length; i++) if (!own[f.r + f.dr * i][f.c + f.dc * i]) free.push([f.r + f.dr * i, f.c + f.dc * i]);
      if (free.length) bad.push(free); else if (real || !insideOne(f, word.length)) bad.push(null);
    }); };
    placed.forEach(function (p) { check(p.w, p); }); RUDE.forEach(function (w) { check(w); });
    if (!bad.length) return { grid: grid, placed: placed };
    if (bad.indexOf(null) >= 0) return null;      // the words themselves made a second one: start again
    bad.forEach(function (free) { var f = free[Math.floor(rng() * free.length)]; grid[f[0]][f[1]] = fill(); });
  }
  return null;
}
function makePuzzle(level, n) {
  var T = themeOf(level, n), words = pickWords(level, n), rng = makeRng(seedOf("grid " + level + n)), g = null;
  for (var i = 0; i < 500 && !g; i++) g = tryGrid(level, words, rng);
  if (!g) throw new Error("no grid for " + level + " " + n);
  g.placed.sort(function (a, b) { return a.show < b.show ? -1 : 1; });
  return { level: level, n: n, title: T.title, about: T.topic, size: LEVELS[level].size, grid: g.grid.map(function (r) { return r.join(""); }), words: g.placed };
}

// ---- What is saved ----------------------------------------------------------------------------------------
// done.easy[12] = { s: stars, t: best seconds }; now["easy 12"] = a puzzle that was started.
function newSave() { return { done: { easy: {}, medium: {}, hard: {}, challenging: {} }, now: {}, last: null, found: 0, days: [], games: {}, seen: {}, lastGame: null, themes: 2 }; }
function fixSave(s) {
  var d = newSave(); if (!s || typeof s !== "object") return d;
  if (!s.themes) { s.now = {}; s.seen = {}; }      // from before 1.2: puzzles that were half done have other words now. Stars stay.
  for (var k in d) if (s[k] === undefined || s[k] === null && k !== "last" && k !== "lastGame") s[k] = d[k];
  LEVEL_IDS.forEach(function (l) { if (!s.done[l]) s.done[l] = {}; });
  if (s.last && !(LEVELS[s.last[0]] && s.last[1] >= 1 && s.last[1] <= PER_LEVEL)) s.last = null;
  // Before 1.4 a game had one score for each level. Those stars are kept as they were.
  for (var g in s.games) for (var v in s.games[g]) { var r = s.games[g][v]; if (!r.d) { r.o = r.s || 0; r.d = {}; } }
  return s;
}
function doneCount(save, level) { return Object.keys(save.done[level]).length; }
function starCount(save, level) { var n = 0; for (var k in save.done[level]) n += save.done[level][k].s; return n; }
function totalStars(save) { return LEVEL_IDS.reduce(function (n, l) { return n + starCount(save, l); }, 0) + gameStars(save); }
function gameStars(save) { var n = 0; for (var g in save.games) for (var l in save.games[g]) { var r = save.games[g][l]; n += r.o || 0; for (var k in r.d || {}) n += r.d[k]; } return n; }
function nextPuzzle(save, level, after) { for (var i = 0; i < PER_LEVEL; i++) { var n = ((after || 0) + i) % PER_LEVEL + 1; if (!save.done[level][n]) return n; } return 0; }
function dayKey(date) { var d = date || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
// Always an easy one.
function puzzleOfTheDay(date) { var k = dayKey(date), rng = makeRng(seedOf("day " + k)); return ["easy", 1 + Math.floor(rng() * PER_LEVEL)]; }
function timeText(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; return (m ? plural(m, "minute") : "") + (m && s ? " and " : "") + (s || !m ? plural(s, "second") : ""); }

// ---- Sass -----------------------------------------------------------------------------------------------------
var SASS = {
  found: ["Well, look who came to play.", "Snatched it right up.", "That word never stood a chance.", "Honey, you are on fire.", "Somebody ate their vegetables today.", "And the crowd goes wild. Well, I do.", "Too easy for you, clearly.", "It thought it could hide from you. Cute.", "Oh, I saw that. Very smooth.", "Showing off now, are we?", "Put that one in your purse.", "Bless its heart, it tried to hide.", "You did not come here to lose.", "Smooth as butter.", "Now that is talent.", "I would clap, but my hands are full of letters.", "Go on with your bad self.", "That word is telling all its friends about you."],
  wrong: ["Nice try, sugar.", "Bold choice. Wrong, but bold.", "I admire the confidence.", "We are just making up words now?", "Not in my dictionary, darling.", "The letters are giggling.", "Close. Well, not really, but I like you.", "Sweetie, no.", "Creative. I will give you that.", "Let us pretend that never happened."],
  hint: ["Fine, since you asked nicely.", "I will not tell anybody.", "Lean in, here is the gossip.", "Oh, all right.", "You did not hear it from me."],
  last: ["One left, and it is sweating.", "Just one more. Do not get cocky.", "One word to go. Finish it with style."],
  finish: ["Somebody bring this genius a crown.", "You cleaned out the whole grid. Leave some for the rest of us.", "I would say I am surprised, but I am not.", "That puzzle is going to need a nap.", "Take a bow, superstar.", "Every last one. The letters want a rematch.", "Smart and fabulous. That is just unfair.", "Done and done. Fix your crown and carry on."],
  hinted: ["A little help never hurt anybody.", "You had help, but I will keep your secret.", "You finished, and that is what counts."],
  hello: ["I have thirty-two hundred word searches and plenty of opinions.", "The words are hiding. They are not very good at it.", "Sharpen your eyes, your ears or your fingers, whichever you brought.", "Go on, pick one. I do not have all day. Actually, I do."]
};

// ---- Playing ------------------------------------------------------------------------------------------------------
// opts: save, sass (true or false), places (say row and column with every move), rng, now (the time in ms).
function Game(level, n, opts) {
  this.o = opts; this.save = opts.save; this.rng = opts.rng || Math.random; this.p = makePuzzle(level, n); this.level = level; this.n = n; this.key = level + " " + n;
  var was = this.save.now[this.key]; this.found = {}; this.hints = 0; this.secs = 0;
  this.again = !!was && was.found.length > 0;
  if (was) { this.hints = was.hints || 0; this.secs = was.secs || 0; var me = this; was.found.forEach(function (w) { if (me.p.words.some(function (x) { return x.w === w; })) me.found[w] = Object.keys(me.found).length + 1; }); }
  this.r = 0; this.c = 0; this.start = null; this.steps = {}; this.shown = null; this.lastLine = ""; this.over = false; this.lastSass = {};
  this.since = this.now(); this.save.last = [level, n]; this.keep();
}
Game.prototype = {
  now: function () { return this.o.now ? this.o.now() : Date.now(); },
  title: function () { return LEVELS[this.level].name + " " + this.n + ": " + this.p.title; },
  // The clock stops when the page is left.
  pause: function () { if (this.over) return; this.secs += Math.min(3600, (this.now() - this.since) / 1000); this.since = this.now(); this.keep(); },
  keep: function () { if (this.over) return; var f = this.found; if (!Object.keys(f).length && !this.hints) { delete this.save.now[this.key]; return; } this.save.now[this.key] = { found: Object.keys(f).sort(function (a, b) { return f[a] - f[b]; }), hints: this.hints, secs: Math.round(this.secs) }; },
  sass: function (kind) { if (!this.o.sass) return ""; var l = SASS[kind], i; do i = Math.floor(this.rng() * l.length); while (l.length > 1 && i === this.lastSass[kind]); this.lastSass[kind] = i; return l[i]; },
  pan: function (c) { return ((c === undefined ? this.c : c) / (this.p.size - 1)) * 1.4 - 0.7; },
  letter: function (r, c) { return this.p.grid[r === undefined ? this.r : r][c === undefined ? this.c : c]; },
  place: function (r, c) { return "row " + ((r === undefined ? this.r : r) + 1) + ", column " + ((c === undefined ? this.c : c) + 1); },
  left: function () { var f = this.found; return this.p.words.filter(function (w) { return !f[w.w]; }); },
  cells: function (w) { var out = []; for (var i = 0; i < w.w.length; i++) out.push([w.r + w.dr * i, w.c + w.dc * i]); return out; },
  isFound: function (r, c) { var me = this; return this.p.words.some(function (w) { return me.found[w.w] && me.cells(w).some(function (x) { return x[0] === r && x[1] === c; }); }); },
  intro: function () {
    var L = LEVELS[this.level], f = Object.keys(this.found).length, t = [this.title() + ". " + (this.p.about === this.p.title ? "" : "The theme is " + this.p.about + ". ") + L.size + " rows and " + L.size + " columns. " + L.how];
    if (this.again) t.push("Welcome back. You already found " + f + " of " + this.p.words.length + ".");
    t.push((this.again ? "Still hiding: " : "Find these " + this.p.words.length + " words: ") + this.left().map(function (w) { return w.show; }).join(", ") + ".");
    t.push("You are at the top left letter."); t.push({ l: this.letter() });
    return [{ say: t, short: "Theme: " + this.p.about + ". " + plural(this.left().length, "word") + " to find." }];
  },
  says: function (extra) { var t = [{ l: this.letter() }]; if (this.o.places || extra) t.push("Row " + (this.r + 1) + ", column " + (this.c + 1) + "."); return t; },
  move: function (dr, dc) {
    var r = this.r + dr, c = this.c + dc, n = this.p.size;
    if (r < 0 || c < 0 || r >= n || c >= n) return [{ sound: "bump", pan: this.pan() }, { say: [dr < 0 ? "Top." : dr > 0 ? "Bottom." : dc < 0 ? "Left edge." : "Right edge."] }];
    return this.go(r, c);
  },
  go: function (r, c, extra) { this.r = r; this.c = c; var ev = []; if (this.isFound(r, c)) ev.push({ sound: "found", pan: this.pan() }); ev.push({ say: this.says(extra) }); return ev; },
  // To the next (or the one before) of a letter, reading order, around the corner.
  jump: function (ch, back) {
    var n = this.p.size, all = n * n, at = this.r * n + this.c; ch = ch.toUpperCase();
    for (var i = 1; i <= all; i++) { var k = ((at + (back ? -i : i)) % all + all) % all; if (this.p.grid[Math.floor(k / n)][k % n] === ch) return this.go(Math.floor(k / n), k % n, true); }
    return [{ sound: "bump" }, { say: ["There is no", { l: ch }, "in this puzzle."] }];
  },
  // Press once on the first letter of a word, and once on the last.
  mark: function () {
    if (this.over) return [];
    if (!this.start) { this.start = { r: this.r, c: this.c }; return [{ sound: "mark", pan: this.pan() }, { say: [{ l: this.letter() }, "Start. Go to the last letter and press again."] }]; }
    if (this.start.r === this.r && this.start.c === this.c) return this.cancel();
    return this.choose(this.start.r, this.start.c, this.r, this.c);
  },
  cancel: function () { if (!this.start) return []; this.start = null; return [{ sound: "click" }, { say: ["Let go of the start."] }]; },
  // The nearest letter that makes a straight line.
  snap: function (r0, c0, r1, c1) {
    var n = this.p.size, dr = r1 - r0, dc = c1 - c0, len = Math.max(Math.abs(dr), Math.abs(dc)), a = Math.round(Math.atan2(dr, dc) / (Math.PI / 4)) * (Math.PI / 4), sr = Math.round(Math.sin(a)), sc = Math.round(Math.cos(a));
    while (len > 0 && (r0 + sr * len < 0 || r0 + sr * len >= n || c0 + sc * len < 0 || c0 + sc * len >= n)) len--;
    return [r0 + sr * len, c0 + sc * len];
  },
  // The band to draw while a word is being picked: [row, column, row, column]. drag: from a mouse or finger.
  band: function (drag) {
    if (drag) return drag.from.concat(this.snap(drag.from[0], drag.from[1], drag.to[0], drag.to[1]));
    var s = this.start; if (!s) return null; var dr = this.r - s.r, dc = this.c - s.c;
    return dr && dc && Math.abs(dr) !== Math.abs(dc) ? [s.r, s.c, s.r, s.c] : [s.r, s.c, this.r, this.c];
  },
  // From one letter to another, in either direction. near: a finger or a mouse that is a little off still counts.
  choose: function (r0, c0, r1, c1, near) {
    if (this.over) return [];
    var dr = r1 - r0, dc = c1 - c0, len = Math.max(Math.abs(dr), Math.abs(dc));
    if (near && len) {
      var end = this.snap(r0, c0, r1, c1); r1 = end[0]; c1 = end[1]; dr = r1 - r0; dc = c1 - c0; len = Math.max(Math.abs(dr), Math.abs(dc));
    }
    if (!len) return [];
    if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return [{ sound: "wrong" }, { say: ["That is not a straight line. Your start is still at " + this.place(r0, c0) + "."] }];
    this.start = null; this.r = r1; this.c = c1;
    var sr2 = Math.sign(dr), sc2 = Math.sign(dc), text = ""; for (var i = 0; i <= len; i++) text += this.p.grid[r0 + sr2 * i][c0 + sc2 * i];
    var back = backwards(text), hit = this.p.words.filter(function (w) { return w.w === text || w.w === back; })[0];
    if (!hit) return [{ sound: "wrong" }, { say: [{ l: text }, "Not a word on the list. " + this.sass("wrong")] }];
    if (this.found[hit.w]) return [{ sound: "click" }, { say: ["You already found " + hit.show + "."] }];
    return this.hit(hit, true);
  },
  hit: function (w, cheer) {
    this.found[w.w] = Object.keys(this.found).length + 1; this.save.found++; this.shown = null;
    var left = this.left().length, pan = this.pan(w.c + w.dc * (w.w.length - 1) / 2);
    if (!left) return this.finish(w);
    this.keep();
    return [{ sound: "right", pan: pan }, { say: ["Found " + w.show + "! " + (left === 1 ? (this.sass("last") || "One word left.") : (cheer && this.o.sass ? this.sass("found") + " " : "") + left + " words left.")] }];
  },
  finish: function (w) {
    this.pause(); this.over = true; delete this.save.now[this.key];
    var old = this.save.done[this.level][this.n], stars = this.hints === 0 ? 3 : this.hints <= 3 ? 2 : 1, t = Math.max(1, Math.round(this.secs)), day = dayKey(new Date(this.now())), d = puzzleOfTheDay(new Date(this.now()));
    this.result = { stars: stars, secs: t, best: !!old && t < old.t, first: !old, hints: this.hints };
    this.save.done[this.level][this.n] = { s: Math.max(stars, old ? old.s : 0), t: old ? Math.min(old.t, t) : t };
    if (d[0] === this.level && d[1] === this.n && this.save.days.indexOf(day) < 0) { this.save.days.push(day); this.result.daily = true; }
    this.result.sass = this.sass(this.hints ? "hinted" : "finish");
    return [{ sound: "fanfare" }, { say: ["Found " + w.show + "! That is all of them!"] }];
  },
  // ---- Reading aids
  line: function (kind) {
    var n = this.p.size, r = this.r, c = this.c, text = "", key = kind + r + "," + c, back = this.lastLine === key, name;
    if (kind === "row") { text = this.p.grid[r]; name = "Row " + (r + 1); }
    else if (kind === "column") { for (var i = 0; i < n; i++) text += this.p.grid[i][c]; name = "Column " + (c + 1); }
    else {
      var up = kind === "up", dr = up ? -1 : 1, r0 = r, c0 = c; while (c0 > 0 && r0 - dr >= 0 && r0 - dr < n) { r0 -= dr; c0--; }
      for (var a = r0, b = c0; a >= 0 && a < n && b < n; a += dr, b++) text += this.p.grid[a][b];
      name = "Slanting " + (up ? "up" : "down") + " to the right, from " + this.place(r0, c0);
    }
    this.lastLine = back ? "" : key;      // the same key once more reads it backwards
    return [{ say: [name + (back ? ", backwards." : "."), { l: back ? backwards(text) : text }] }];
  },
  around: function () {
    var me = this, t = [{ l: this.letter() }], n = this.p.size;
    [["Up", -1, 0], ["Up right", -1, 1], ["Right", 0, 1], ["Down right", 1, 1], ["Down", 1, 0], ["Down left", 1, -1], ["Left", 0, -1], ["Up left", -1, -1]].forEach(function (d) { var r = me.r + d[1], c = me.c + d[2]; if (r >= 0 && c >= 0 && r < n && c < n) t.push(d[0] + ".", { l: me.p.grid[r][c] }); });
    return [{ say: t }];
  },
  where: function () {
    var me = this, t = [{ l: this.letter() }, "as in " + AS_IN[this.letter()] + ".", "Row " + (this.r + 1) + ", column " + (this.c + 1) + "."], inside = this.p.words.filter(function (w) { return me.found[w.w] && me.cells(w).some(function (x) { return x[0] === me.r && x[1] === me.c; }); });
    if (inside.length) t.push("Part of " + inside.map(function (w) { return w.show; }).join(" and ") + ", which you found.");
    if (this.start) t.push("Your start is", { l: this.letter(this.start.r, this.start.c) }, "at " + this.place(this.start.r, this.start.c) + ".");
    return [{ say: t }];
  },
  list: function () { var l = this.left(); return [{ say: [plural(l.length, "word") + " left: " + l.map(function (w) { return w.show; }).join(", ") + "."] }]; },
  // The word list, opened with W: first all the words, and then one at a time with the arrows.
  look: function (w) {
    var l = this.left(), t;
    if (w) return [{ say: [w.show + ", " + (l.indexOf(w) + 1) + " of " + l.length + "."] }];
    t = "Words to look for, " + l.length + " left: " + l.map(function (x) { return x.show; }).join(", ") + ".";
    if (!this.looked) t += " Arrow keys go from word to word. Enter gives a hint. W goes back to the letters.";
    this.looked = true; return [{ say: [t] }];
  },
  // The word that key goes to from word w (which may be found by now); nothing at either end.
  nextWord: function (w, key) {
    var l = this.left(), all = this.p.words, at = all.indexOf(w);
    if (key === "first") return l[0]; if (key === "last") return l[l.length - 1];
    return key > 0 ? l.filter(function (x) { return all.indexOf(x) > at; })[0] : l.filter(function (x) { return all.indexOf(x) < at; }).pop();
  },
  // Spells the next word that is left, a new one each time.
  spell: function () { var l = this.left(); if (!l.length) return []; this.speller = ((this.speller === undefined ? -1 : this.speller) + 1) % l.length; var w = l[this.speller]; return [{ say: [w.show + ".", { l: w.w }] }]; },
  // Three helps for each word: where it starts, which way it goes, and then the whole word.
  hint: function (which) {
    if (this.over) return [];
    var w = which || this.shown || this.left()[0], step = (this.steps[w.w] || 0) + 1; if (this.found[w.w]) return [{ say: ["You already found " + w.show + "."] }];
    this.steps[w.w] = step; this.hints++; this.shown = w; this.start = null; this.keep();
    var s = this.sass("hint"); s = s ? s + " " : "";
    if (step === 1) { this.r = w.r; this.c = w.c; return [{ sound: "hint", pan: this.pan() }, { say: [s + w.show + " starts at " + this.place() + ". I put you there.", { l: this.letter() }] }]; }
    if (step === 2) return [{ sound: "hint" }, { say: [w.show + " starts at " + this.place(w.r, w.c) + " and goes " + DIR_NAMES[w.dr + "," + w.dc] + "."] }];
    this.r = w.r; this.c = w.c; return this.hit(w, false);
  }
};
// What events say, as text for the screen: { l: "CAT" } is C A T.
function sayText(parts) { return parts.map(function (p) { return p.l ? p.l.split("").join(" ") + (p.l.length > 1 ? "." : "") : p; }).join(" "); }

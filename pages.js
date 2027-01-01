// SPDX-License-Identifier: AGPL-3.0-or-later
// Sassy Scandal: every page that the Linux app and the phone, Windows and web app share, as data.
// { title, lines, buttons: [{ label, desc, go: [page, ...], play: [level, number], act }], say, back }
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
var WELCOME = "Word searches with attitude, for blind and sighted players. 3,200 word searches: 800 easy, 800 medium, 800 hard and 800 challenging. And nine word and trivia games, with 800 puzzles on every level.";
var HELP_KEYS = [
  "Arrow keys: move one letter and hear it.",
  "Space or Enter: press on the first letter of a word, then go to the last letter and press again. Either end can be first.",
  "W: the list of words to look for. The arrow keys go from word to word, and Enter gives a hint. Press W or Escape to go back to the letters.",
  "Any other letter from A to Z: jump to the next one of that letter. Hold Shift to go back to the one before. To jump to a W, hold Shift and press W.",
  "1: read the whole row. 2: read the whole column. 3: read the slanting line that goes down to the right. 4: read the slanting line that goes up to the right. Press the same number again to hear the line backwards.",
  "5: hear the letters all around you. 6: where am I. 7: the words that are left. 8: a hint. 9: hear this help for the keys. 0: spell a word that is left, and the next one each time you press it.",
  "Home and End: the first and last letter of the row. Page Up and Page Down: the top and bottom of the column.",
  "Tab: go from the letters to the word list and the buttons. Press Enter on a word for a hint about it.",
  "Backspace: let go of the first letter you picked. Escape: leave the puzzle. What you found is kept."
];
function starsText(d) { return d ? plural(d.s, "star") : ""; }
function puzzleButton(save, level, n, withLevel) {
  var T = themeOf(level, n), d = save.done[level][n], w = save.now[level + " " + n];
  return { label: (withLevel ? LEVELS[level].name + " " : "") + n + ". " + themeText(T) + (d ? ". Done, " + starsText(d) : "") + (w ? ". Started, " + w.found.length + " of " + LEVELS[level].count + " found" : ""), play: [level, n] };
}
var PER_PAGE = 40;
// A button for every 40 puzzles, and the way from one 40 to the next.
function pageButtons(b, done, go) { for (var a = 1; a <= PER_LEVEL; a += PER_PAGE) { var k = 0; for (var i = a; i < a + PER_PAGE; i++) if (done(i)) k++; b.push({ label: "Puzzles " + a + " to " + (a + PER_PAGE - 1), desc: k ? k + " of " + PER_PAGE + " done" : "", go: go.concat([a]) }); } }
function moreButtons(b, a, go) {
  if (a + PER_PAGE <= PER_LEVEL) b.push({ label: "More puzzles: " + (a + PER_PAGE) + " to " + (a + 2 * PER_PAGE - 1), go: go.concat([a + PER_PAGE]) });
  if (a > 1) b.push({ label: "Earlier puzzles: " + (a - PER_PAGE) + " to " + (a - 1), go: go.concat([a - PER_PAGE]) });
}
// Every puzzle by the first letter of its theme.
var THEME_LETTERS = {}; LEVEL_IDS.forEach(function (l) { for (var n = 1; n <= PER_LEVEL; n++) { var c = themeOf(l, n).topic.charAt(0).toUpperCase(); (THEME_LETTERS[c] || (THEME_LETTERS[c] = [])).push([l, n]); } });
for (var c0 in THEME_LETTERS) THEME_LETTERS[c0].sort(function (a, b) { return themeOf(a[0], a[1]).topic.toLowerCase() < themeOf(b[0], b[1]).topic.toLowerCase() ? -1 : 1; });
var PAGES = {
  home: function (save, user, greet) {
    var b = [], day = puzzleOfTheDay(), last = save.last, today = save.days.indexOf(dayKey()) >= 0;
    if (last && save.now[last[0] + " " + last[1]]) b.push({ label: "Keep going: " + LEVELS[last[0]].name + " " + last[1] + ", " + themeOf(last[0], last[1]).title, desc: save.now[last[0] + " " + last[1]].found.length + " of " + LEVELS[last[0]].count + " words found", play: last });
    LEVEL_IDS.forEach(function (l) { b.push({ label: LEVELS[l].name, desc: doneCount(save, l) + " of " + PER_LEVEL + " puzzles done", go: ["level", l] }); });
    b.push({ label: "Word and trivia games", desc: "Nine games: matching cards, trivia and more", go: ["games"] });
    b.push({ label: "Puzzle of the day", desc: today ? "Done for today" : LEVELS[day[0]].name + ", " + themeOf(day[0], day[1]).title, play: day });
    b.push({ label: "Choose by theme", desc: "3,200 themes, from A to Z", go: ["topics"] }, { label: "My scores", go: ["scores"] }, { label: "How to play", go: ["help"] }, { label: "Settings", act: "settings" }, { label: "Sign in and save progress", act: "account" }, { label: user ? "Sign out" : "Back to the start", act: "signin" });
    var hi = (greet ? greet + " " : "") + SASS.hello[Math.floor(Math.random() * SASS.hello.length)];
    return { title: "Sassy Scandal" + (user ? ": " + user : ""), lines: [hi, "You have " + plural(totalStars(save), "star") + "."], buttons: b, say: hi + " You have " + plural(totalStars(save), "star") + ". Choose Easy, Medium, Hard or Challenging word searches, or Word and trivia games.", music: "strut" };
  },
  level: function (save, l) {
    var L = LEVELS[l], n = nextPuzzle(save, l), b = [], t = L.how + " Each puzzle has " + L.count + " words in " + L.size + " rows and " + L.size + " columns. You have done " + doneCount(save, l) + " of " + PER_LEVEL + ".";
    if (n) b.push({ label: "Play the next one: " + n + ", " + themeOf(l, n).title, desc: themeOf(l, n).topic === themeOf(l, n).title ? "" : themeOf(l, n).topic, play: [l, n] });
    var left = []; for (var i = 1; i <= PER_LEVEL; i++) if (!save.done[l][i] && i !== n) left.push(i);
    if (left.length) b.push({ label: "Surprise me", desc: "A puzzle you have not done", play: [l, left[Math.floor(Math.random() * left.length)]] });
    pageButtons(b, function (x) { return save.done[l][x]; }, ["list", l]);
    b.push({ label: "Back", go: ["home"] });
    return { title: L.name, lines: [t, "All puzzles are open. Play them in any order."], buttons: b, say: L.name + ". " + t, back: ["home"], music: "strut" };
  },
  list: function (save, l, a) {
    var b = [], end = a + PER_PAGE - 1; for (var n = a; n <= end; n++) b.push(puzzleButton(save, l, n));
    moreButtons(b, a, ["list", l]);
    b.push({ label: "Back", go: ["level", l] });
    return { title: LEVELS[l].name + " puzzles " + a + " to " + end, lines: [], buttons: b, say: LEVELS[l].name + " puzzles " + a + " to " + end + ". Pick one.", back: ["level", l], music: "strut" };
  },
  topics: function (save) {
    var t = "3,200 themes, a different one for every puzzle. Choose the first letter.";
    return { title: "Themes", lines: [t], buttons: Object.keys(THEME_LETTERS).sort().map(function (c) {
      var l = THEME_LETTERS[c], k = l.filter(function (x) { return save.done[x[0]][x[1]]; }).length;
      return { label: c, desc: plural(l.length, "theme") + (k ? ", " + k + " done" : ""), go: ["topic", c, 0] };
    }).concat([{ label: "Back", go: ["home"] }]), say: t, back: ["home"], music: "strut" };
  },
  topic: function (save, c, from) {
    var l = THEME_LETTERS[c], b = l.slice(from, from + 40).map(function (x) { var p = puzzleButton(save, x[0], x[1]), T = themeOf(x[0], x[1]); p.label = T.topic.charAt(0).toUpperCase() + T.topic.slice(1) + ". " + LEVELS[x[0]].name + " " + x[1] + p.label.slice((x[1] + ". " + themeText(T)).length); return p; });
    if (from + 40 < l.length) b.push({ label: "More themes with " + c, go: ["topic", c, from + 40] });
    if (from) b.push({ label: "Earlier themes with " + c, go: ["topic", c, from - 40] });
    return { title: "Themes with " + c, lines: [plural(l.length, "theme") + "."], buttons: b.concat([{ label: "Back", go: ["topics"] }]), say: "Themes with " + c + ". " + plural(l.length, "theme") + ". Pick one.", back: ["topics"], music: "strut" };
  },
  scores: function (save) {
    var lines = LEVEL_IDS.map(function (l) { return LEVELS[l].name + ": " + doneCount(save, l) + " of " + PER_LEVEL + " puzzles done, " + plural(starCount(save, l), "star") + "."; });
    lines.push("Words found: " + save.found + ".", "Puzzles of the day: " + save.days.length + ".", "Word and trivia games: " + plural(WORD_GAMES.reduce(function (n, g) { return n + LEVEL_IDS.reduce(function (m, l) { return m + gameCount(save, g.id, l); }, 0); }, 0), "puzzle") + " done, " + plural(gameStars(save), "star") + ".", "Three stars for a puzzle with no hints, two stars with up to three hints, one star with more.");
    return { title: "My scores", lines: lines, buttons: [{ label: "Back", go: ["home"] }], say: lines.join(" "), back: ["home"], music: "strut" };
  },
  help: function (save, start) {
    var lines = ["Every puzzle is a square full of letters. Words on one theme are hiding in it. Every puzzle has its own theme. Find them all.", { head: "With your eyes" }, "Drag from the first letter of a word to the last one with a finger or the mouse. Or click the first letter, and then the last one.",
      { head: "With your ears and the keyboard" }].concat(HELP_KEYS, [{ head: "With a phone screen reader" }, "Swipe through the letters. Double tap the first letter of a word, and then the last one. The buttons under the letters read whole lines to you.",
      { head: "The word and trivia games" }, "Tab or the arrow keys move through the answers, and Enter chooses. The numbers 1 to 9 choose an answer too. R repeats everything, N goes on, C checks a group, and H gives a hint in Break Up the Clique. Nothing is timed.", { head: "Who talks" }, "The app reads everything with its own voice. If you would rather hear your screen reader, or read in braille, choose My screen reader in Settings, or press F2. Then your screen reader gets every letter and every message. Press F2 again to bring the app's voice back.",
      { head: "Hints" }, "The first hint tells you where a word starts, the second which way it goes, and the third gives you the word. Without hints you earn three stars.",
      { head: "Keys that work everywhere" }, "Escape goes back. F1 help, F2 the app's voice or your screen reader, F3 sounds, F4 music.",
      "Copyright 2026 Carol and Josh, jhdrummer3. Free software: GNU Affero General Public License, version 3 or later. Version " + VERSION + "."]);
    var back = start ? null : ["home"], b = { label: "Back" }; if (start) b.act = "signin"; else b.go = ["home"];
    return { title: "How to play", lines: lines, buttons: [b], say: lines.map(function (l) { return l.head ? l.head + "." : l; }).join(" "), short: "How to play.", reading: true, back: back, backAct: start ? "signin" : null, music: "strut" };
  }
};
// After a puzzle. G is the finished Game.
function resultSpec(save, G, user) {
  var R = G.result, n = nextPuzzle(save, G.level, G.n), lines = [(R.sass ? R.sass + " " : "") + "You found all " + G.p.words.length + " words in " + timeText(R.secs) + (R.hints ? ", with " + plural(R.hints, "hint") : ", without any hints") + ".", plural(R.stars, "star") + "!" + (R.best ? " That is your best time for this puzzle." : "")], b = [];
  if (R.daily) lines.push("That was the puzzle of the day.");
  lines.push("You have done " + doneCount(save, G.level) + " of " + PER_LEVEL + " " + LEVELS[G.level].name.toLowerCase() + " puzzles.");
  if (!user) lines.push("You are a guest, so this is not saved. Choose Sign in and save progress to keep it.");
  if (n) b.push({ label: "Next puzzle: " + LEVELS[G.level].name + " " + n + ", " + themeOf(G.level, n).title, desc: themeOf(G.level, n).topic === themeOf(G.level, n).title ? "" : themeOf(G.level, n).topic, play: [G.level, n] });
  b.push({ label: "Play this one again", play: [G.level, G.n] }, { label: "More " + LEVELS[G.level].name.toLowerCase() + " puzzles", go: ["level", G.level] });
  if (!user) b.push({ label: "Sign in and save progress", act: "account" });
  b.push({ label: "Home", go: ["home"] });
  return { id: "result", title: "Puzzle done: " + G.p.title, lines: lines, buttons: b, say: lines.join(" "), back: ["home"] };
}

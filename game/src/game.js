// Lantern Current — duel engine and table rendering.
// One rule runs the whole game: every card played rotates the glowing
// Current suit (Tide -> Ember -> Leaf -> Star), and a card matching
// the Current lands +3 harder. Cheap cards turn the tide; heavy cards
// cash it in — but a greedy play hands the warden the next Current.

import { SUITS, POOL, suitById, nextSuit, buildDeck, seededRng, CURRENT_BONUS, KIND_LABEL, KIND_ICON } from "./cards.js";
import { WARDENS, ACTS, PLAYER } from "./wardens.js";
import { sfx } from "./audio.js";

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const rng = seededRng(Number(params.get("seed") || 7));

const state = {
  screen: "title",          // title | ladder | battle | win | loss
  unlocked: 0,              // highest warden index available
  wardenIdx: 0,
  current: "tide",
  turn: 1,
  busy: false,
  log: [],
  player: null,
  foe: null,
  lastPlayed: null,         // card shown face-up mid-table
  flash: "",                // big centre announcement
};

function newSide(hp, deck) {
  return { hp, maxHp: hp, shield: 0, energy: PLAYER.energy, deck, hand: [], discard: [] };
}

function drawCards(side, n) {
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0) { side.deck = side.discard; side.discard = []; }
    if (side.deck.length) side.hand.push(side.deck.pop());
  }
}

export function startDuel(idx) {
  const w = WARDENS[idx];
  state.wardenIdx = idx;
  state.current = w.suit;
  state.turn = 1;
  state.busy = false;
  state.lastPlayed = null;
  state.log = [`${w.name}: “${w.taunt}”`];
  state.player = newSide(PLAYER.hp, buildDeck(rng));
  state.foe = newSide(w.hp, buildDeck(rng, w.shift));
  drawCards(state.player, PLAYER.handSize);
  drawCards(state.foe, PLAYER.handSize);
  state.screen = "battle";
  render();
}

// Resolve one card for `side` against `other`. Returns true if boosted.
function resolveCard(side, other, card) {
  const boosted = card.suit === state.current;
  const power = card.power + (boosted && card.kind !== "surge" && card.kind !== "draw" ? CURRENT_BONUS : 0);
  if (card.kind === "strike") {
    const through = Math.max(0, power - other.shield);
    other.shield = Math.max(0, other.shield - power);
    other.hp -= through;
  } else if (card.kind === "shield") side.shield += power;
  else if (card.kind === "mend") side.hp = Math.min(side.maxHp, side.hp + power);
  else if (card.kind === "surge") side.energy += power;
  else if (card.kind === "draw") drawCards(side, power);
  state.current = nextSuit(state.current);   // the tide turns
  return boosted;
}

function describe(who, card, boosted) {
  const s = suitById(card.suit);
  return `${who} plays ${card.name} (${s.name} ${KIND_LABEL[card.kind]} ${card.power}${boosted ? " +3 CURRENT" : ""}) → Current turns to ${suitById(state.current).name}`;
}

export function playCard(i) {
  if (state.screen !== "battle" || state.busy) return;
  const p = state.player;
  const card = p.hand[i];
  if (!card || card.cost > p.energy) { shakeHand(); return; }
  p.energy -= card.cost;
  p.hand.splice(i, 1);
  p.discard.push(card);
  const boosted = resolveCard(p, state.foe, card);
  state.lastPlayed = { card, boosted, by: "you" };
  state.log.unshift(describe("You", card, boosted));
  sfx.playCard(card.suit, boosted);
  if (card.kind === "strike") sfx.hurt();
  if (card.kind === "shield") sfx.shield();
  if (card.kind === "mend") sfx.mend();
  if (card.kind === "draw") sfx.draw();
  render();
  checkEnd();
}

export function endTurn() {
  if (state.screen !== "battle" || state.busy) return;
  state.busy = true;
  const foe = state.foe, p = state.player, w = WARDENS[state.wardenIdx];
  foe.energy = PLAYER.energy + Math.min(2, Math.floor(state.turn / 3));
  render();
  let plays = 0;
  const step = () => {
    if (checkEnd()) return;
    // Warden brain: cash a boosted strike first, else turn the tide
    // toward its own suit, else play the heaviest affordable card.
    const affordable = foe.hand.filter((c) => c.cost <= foe.energy);
    if (plays >= w.plays || affordable.length === 0) return finishFoeTurn();
    affordable.sort((a, b) => scoreForFoe(b) - scoreForFoe(a));
    const card = affordable[0];
    foe.energy -= card.cost;
    foe.hand.splice(foe.hand.indexOf(card), 1);
    foe.discard.push(card);
    const boosted = resolveCard(foe, p, card);
    state.lastPlayed = { card, boosted, by: "foe" };
    state.log.unshift(describe(w.name.split(" ")[0], card, boosted));
    sfx.playCard(card.suit, boosted);
    if (card.kind === "strike") sfx.hurt();
    plays++;
    render();
    setTimeout(step, 850);
  };
  setTimeout(step, 650);
}

function scoreForFoe(card) {
  let s = card.power;
  if (card.suit === state.current) s += 6;                    // cash the Current
  if (nextSuit(state.current) === WARDENS[state.wardenIdx].suit && card.suit !== state.current) s += 2;
  if (card.kind === "mend" && state.foe.hp > state.foe.maxHp * 0.7) s -= 8;
  return s;
}

function finishFoeTurn() {
  state.turn++;
  state.player.energy = PLAYER.energy + Math.min(2, Math.floor(state.turn / 3));
  drawCards(state.player, Math.max(0, PLAYER.handSize - state.player.hand.length));
  drawCards(state.foe, Math.max(0, PLAYER.handSize - state.foe.hand.length));
  state.busy = false;
  sfx.turn();
  render();
  checkEnd();
}

function checkEnd() {
  if (state.screen !== "battle") return true;
  if (state.foe.hp <= 0) {
    state.screen = "win";
    state.unlocked = Math.max(state.unlocked, Math.min(WARDENS.length - 1, state.wardenIdx + 1));
    sfx.win();
    render();
    return true;
  }
  if (state.player.hp <= 0) {
    state.screen = "loss";
    sfx.lose();
    render();
    return true;
  }
  return false;
}

function shakeHand() {
  const el = $("#hand");
  if (!el) return;
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

// ---------- rendering ----------

function cardHtml(card, opts = {}) {
  const s = suitById(card.suit);
  const boosted = opts.boosted;
  const afford = opts.afford !== false;
  return `<button class="card ${card.tier} ${boosted ? "boosted" : ""} ${afford ? "" : "dim"}"
      style="--suit:${s.color};--deep:${s.deep};--glow:${s.glow}"
      ${opts.index !== undefined ? `data-play="${opts.index}"` : "disabled"}>
    <span class="cost" title="Energy cost">${card.cost}</span>
    <span class="power">${card.power}${boosted && card.kind !== "surge" && card.kind !== "draw" ? `<em>+${CURRENT_BONUS}</em>` : ""}</span>
    <span class="glyph">${s.glyph}</span>
    <span class="cname">${card.name}</span>
    <span class="kind">${KIND_ICON[card.kind]} ${KIND_LABEL[card.kind]} · ${s.name.toUpperCase()}</span>
    <span class="ctext">${card.text}${boosted && card.kind !== "surge" && card.kind !== "draw" ? " Current bonus!" : ""}</span>
    ${opts.key ? `<span class="key">${opts.key}</span>` : ""}
  </button>`;
}

function hpBar(side, label, face) {
  const pct = Math.max(0, Math.min(100, (side.hp / side.maxHp) * 100));
  return `<div class="combatant">
    <div class="face">${face}</div>
    <div class="cinfo">
      <div class="cname-row"><strong>${label}</strong>
        <span class="hpnum">❤ ${Math.max(0, side.hp)} / ${side.maxHp}${side.shield ? ` &nbsp;⛨ ${side.shield}` : ""}</span></div>
      <div class="hpbar"><div class="hpfill" style="width:${pct}%"></div></div>
    </div>
  </div>`;
}

function currentBanner() {
  const ring = SUITS.map((s) => {
    const on = s.id === state.current;
    return `<span class="ring-suit ${on ? "on" : ""}" style="--suit:${s.color};--glow:${s.glow}">${s.glyph} ${s.name}</span>`;
  }).join('<span class="ring-arrow">→</span>');
  const s = suitById(state.current);
  return `<div class="current-banner" style="--suit:${s.color};--glow:${s.glow}">
    <div class="current-title">🌊 THE CURRENT IS <strong>${s.glyph} ${s.name.toUpperCase()}</strong> — ${s.name} cards land +${CURRENT_BONUS}</div>
    <div class="ring">${ring}<span class="ring-arrow">↺</span></div>
    <div class="current-sub">Every card played turns the tide one step. Cheap cards turn it — heavy cards cash it.</div>
  </div>`;
}

function renderTitle() {
  const fan = [POOL_FAN[0], POOL_FAN[1], POOL_FAN[2], POOL_FAN[3], POOL_FAN[4]]
    .map((c, i) => `<div class="fan-card" style="--rot:${(i - 2) * 9}deg">${cardHtml(c, { boosted: i === 2 })}</div>`).join("");
  return `<section class="screen title-screen">
    <div class="lanterns">${"🏮".repeat(7)}</div>
    <h1 class="game-title">LANTERN<br>CURRENT</h1>
    <p class="tagline">Every card you play turns the tide.</p>
    <div class="fan">${fan}</div>
    <p class="pitch">96 named cards · 4 suits · 8 wardens · 3 acts<br>
    The glowing <strong>Current</strong> suit hits +${CURRENT_BONUS} — and <em>every</em> card played rotates it.
    Turn it cheap, cash it heavy, never hand the warden a free Current.</p>
    <button class="big-btn" data-go="ladder">▶ &nbsp;Light the first lantern</button>
    <p class="controls">Mouse or keys 1–5 to play a card · Space ends your turn</p>
  </section>`;
}

// A showpiece fan for the title: one legend per suit plus a boosted centre.
const POOL_FAN = [POOL[23], POOL[47], POOL[71], POOL[95], POOL[58]];

function renderLadder() {
  const acts = ACTS.map((act, ai) => `
    <h3 class="act">${act.name} <span>${act.note}</span></h3>
    <div class="ladder-row">${WARDENS.map((w, i) => w.act !== ai ? "" : `
      <button class="warden-card ${i <= state.unlocked ? "" : "locked"}" data-warden="${i}" ${i <= state.unlocked ? "" : "disabled"}
        style="--suit:${suitById(w.suit).color}">
        <span class="wface">${i <= state.unlocked ? w.face : "🔒"}</span>
        <strong>${w.name}</strong><small>${w.title}</small>
        <small class="wstats">❤ ${w.hp} · plays ${w.plays}/turn · ${suitById(w.suit).glyph} ${suitById(w.suit).name}</small>
      </button>`).join("")}
    </div>`).join("");
  return `<section class="screen">
    <h2 class="screen-title">🏮 The Warden Ladder</h2>
    <p class="pitch">Beat a warden to light the next lantern. Eight wardens, three acts, one turning tide.</p>
    ${acts}
    <button class="ghost-btn" data-go="title">← Title</button>
  </section>`;
}

function renderBattle() {
  const w = WARDENS[state.wardenIdx];
  const p = state.player, foe = state.foe;
  const foeHand = foe.hand.map(() => `<div class="card-back">🏮</div>`).join("");
  const hand = p.hand.map((c, i) => cardHtml(c, {
    index: i, key: i + 1, boosted: c.suit === state.current, afford: c.cost <= p.energy && !state.busy,
  })).join("");
  const played = state.lastPlayed
    ? `<div class="played">${cardHtml(state.lastPlayed.card, { boosted: state.lastPlayed.boosted })}
       <div class="played-by">${state.lastPlayed.by === "you" ? "You played" : `${w.name.split(" ")[0]} played`}</div></div>`
    : `<div class="played empty">Play a card —<br>watch the Current turn</div>`;
  return `<section class="screen battle">
    <header class="battle-top">
      ${hpBar(foe, `${w.name} · ${w.title}`, w.face)}
      <div class="turn-box">TURN ${state.turn}<br><span>Act ${["I", "II", "III"][w.act]} · Warden ${state.wardenIdx + 1}/8</span></div>
    </header>
    <div class="foe-hand">${foeHand}<span class="deck-count">🂠 ${foe.deck.length}</span></div>
    ${currentBanner()}
    <div class="mid-row">
      ${played}
      <div class="log">${state.log.slice(0, 4).map((l) => `<div>${l}</div>`).join("")}</div>
    </div>
    <footer class="battle-bottom">
      ${hpBar(p, PLAYER.name, "🏮")}
      <div class="energy" title="Energy">⚡ ${p.energy}</div>
      <button class="big-btn end-btn" data-end="1" ${state.busy ? "disabled" : ""}>${state.busy ? "Warden playing…" : "End turn ⏎"}</button>
    </footer>
    <div id="hand" class="hand">${hand}</div>
    <div class="deck-line">Your deck 🂠 ${p.deck.length} · discard ${p.discard.length} · keys 1–5 play · Space ends turn</div>
  </section>`;
}

function renderEnd(win) {
  const w = WARDENS[state.wardenIdx];
  const last = state.wardenIdx === WARDENS.length - 1;
  return `<section class="screen end-screen ${win ? "win" : "loss"}">
    <div class="end-face">${win ? "🏮✨🏮" : "🌧️🕯️🌧️"}</div>
    <h2 class="end-title">${win ? (last ? "FIRST LIGHT!" : "LANTERN LIT!") : "THE TIDE TAKES YOU"}</h2>
    <p class="pitch">${win
      ? (last ? "You turned the First Lantern's own current against it. The whole river glows — campaign complete!"
              : `${w.name} bows and lights your way onward. Next: ${WARDENS[state.wardenIdx + 1].name}.`)
      : `${w.name} keeps the lantern this time. “${w.taunt}”<br>Turn the Current cheaper, cash it heavier, try again.`}</p>
    <div class="end-stats">Turns ${state.turn} · Your HP ${Math.max(0, state.player.hp)}/${state.player.maxHp} · ${w.name} HP ${Math.max(0, state.foe.hp)}/${state.foe.maxHp}</div>
    ${win && !last ? `<button class="big-btn" data-warden="${state.wardenIdx + 1}">▶ Face ${WARDENS[state.wardenIdx + 1].name}</button>` : ""}
    <button class="big-btn" data-warden="${state.wardenIdx}">${win ? "↺ Duel again" : "↺ Retry the duel"}</button>
    <button class="ghost-btn" data-go="ladder">Warden ladder</button>
  </section>`;
}

export function render() {
  const root = $("#app");
  if (state.screen === "title") root.innerHTML = renderTitle();
  else if (state.screen === "ladder") root.innerHTML = renderLadder();
  else if (state.screen === "battle") root.innerHTML = renderBattle();
  else root.innerHTML = renderEnd(state.screen === "win");
  root.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => { state.screen = b.dataset.go; render(); }));
  root.querySelectorAll("[data-warden]").forEach((b) => b.addEventListener("click", () => startDuel(Number(b.dataset.warden))));
  root.querySelectorAll("[data-play]").forEach((b) => b.addEventListener("click", () => playCard(Number(b.dataset.play))));
  const end = root.querySelector("[data-end]");
  if (end) end.addEventListener("click", endTurn);
}

document.addEventListener("keydown", (e) => {
  if (state.screen === "battle") {
    if (e.key >= "1" && e.key <= "5") playCard(Number(e.key) - 1);
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); endTurn(); }
  } else if (e.key === "Enter" || e.key === " ") {
    if (state.screen === "title") { state.screen = "ladder"; render(); }
  }
});

// Screenshot hooks: ?screen=battle|win|loss|ladder&warden=4&seed=7
const shot = params.get("screen");
if (shot === "battle" || shot === "win" || shot === "loss") {
  startDuel(Number(params.get("warden") || 3));
  if (shot === "battle") {
    // Mid-duel table: a boosted card just played, damage on both sides.
    state.player.hp = 31; state.player.shield = 6; state.player.energy = 2;
    state.foe.hp = Math.round(state.foe.maxHp * 0.62); state.turn = 4;
    const demo = state.player.hand.find((c) => c.suit === state.current && c.kind === "strike")
      || state.player.hand.find((c) => c.kind === "strike") || state.player.hand[0];
    state.current = nextSuit(demo.suit);
    state.lastPlayed = { card: demo, boosted: true, by: "you" };
    state.log = [describe("You", demo, true), ...state.log];
  }
  if (shot === "win") { state.foe.hp = 0; state.turn = 9; state.player.hp = 18; checkEnd(); }
  if (shot === "loss") { state.player.hp = 0; state.turn = 7; checkEnd(); }
  render();
} else if (shot === "ladder") {
  state.unlocked = 4; state.screen = "ladder"; render();
} else {
  render();
}

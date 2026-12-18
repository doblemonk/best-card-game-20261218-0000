// Lantern Current — the card pool.
// Four suits turn in a ring: Tide -> Ember -> Leaf -> Star -> Tide.
// Every card anyone plays rotates the glowing Current one step around
// that ring, and a card whose suit matches the Current lands +3 harder.
// 96 named cards: 24 per suit, five kinds, three rarity tiers.

export const SUITS = [
  { id: "tide",  name: "Tide",  glyph: "◍", color: "#38bdf8", deep: "#0c4a6e", glow: "rgba(56,189,248,.55)" },
  { id: "ember", name: "Ember", glyph: "▲", color: "#fb923c", deep: "#7c2d12", glow: "rgba(251,146,60,.55)" },
  { id: "leaf",  name: "Leaf",  glyph: "◆", color: "#4ade80", deep: "#14532d", glow: "rgba(74,222,128,.5)" },
  { id: "star",  name: "Star",  glyph: "★", color: "#facc15", deep: "#713f12", glow: "rgba(250,204,21,.55)" },
];

export const suitById = (id) => SUITS.find((s) => s.id === id);
export const nextSuit = (id) => SUITS[(SUITS.findIndex((s) => s.id === id) + 1) % SUITS.length].id;

// 24 lantern-lit names per suit, weakest spark first, legend last.
const NAMES = {
  tide: ["Puddle Spark","Salt Moth","Low Ripple","Foam Pup","Reed Skiff","Moon Bucket","Harbor Bell","Silver Eel","Tide Postman","Lantern Jelly","Breakwater","Drowned Choir","Pearl Diver","Storm Lantern","Whale Road","Glass Tsunami","Abyssal Post","Moonpool Warden","Kingfisher Court","The Ninth Wave","Leviathan's Candle","Dawn Ferry","Ocean's Signature","First Tide"],
  ember: ["Matchhead","Cinder Imp","Coal Mouse","Spark Kite","Hearth Cat","Kiln Sprite","Ash Dancer","Forge Bellows","Ember Fox","Lantern Moth","Bonfire Twins","Coal Baron","Magma Postman","Phoenix Feather","Crucible Heart","Wildfire Choir","Obsidian Bull","Sunforge Smith","Ashen Crown","The Long Burn","Dragon's Teacup","Volcano Post","Heart of the Kiln","First Ember"],
  leaf: ["Seed Button","Moss Kitten","Fern Whistle","Acorn Guard","Rain Sprout","Bamboo Flute","Orchard Ghost","Thorn Postman","Firefly Jar","Willow Aunt","Mushroom Court","Canopy Bridge","Elder Sapling","Pollen Storm","Root Cathedral","Verdant Dragon","Moonlit Orchard","The Green Post","Ancient Treant","Forest's Lantern","Worldroot Sap","Spring Herald","Heart of the Grove","First Leaf"],
  star: ["Dust Mote","Pocket Comet","Twinkle Thief","Moon Crumb","Orbit Puppy","Nebula Jar","Astronomer's Cat","Meteor Postman","Constellation Key","Aurora Ribbon","Eclipse Moth","Gravity Well","Starforge Anvil","Void Lantern","Galactic Post","Supernova Seed","Celestial Court","The Bright Post","Pulsar Heart","Galaxy in a Bottle","Event Horizon","Dawn Star Herald","Heart of the Sky","First Star"],
};

// Kinds cycle so every suit holds a full toolbox, not just damage.
const KINDS = ["strike", "shield", "strike", "mend", "surge"];
export const KIND_LABEL = {
  strike: "STRIKE", shield: "SHIELD", mend: "MEND", surge: "SURGE", draw: "DRAW",
};
export const KIND_ICON = { strike: "⚔", shield: "⛨", mend: "✚", surge: "⚡", draw: "🂡" };

function buildPool() {
  const pool = [];
  for (const suit of SUITS) {
    NAMES[suit.id].forEach((name, i) => {
      const tier = i < 10 ? "common" : i < 19 ? "rare" : "legend";
      const kind = i % 7 === 6 ? "draw" : KINDS[i % KINDS.length];
      const cost = Math.min(5, Math.floor(i / 5));            // 0..4, legends cost 4
      let power = 2 + Math.round(i * 0.55) + (tier === "legend" ? 4 : tier === "rare" ? 2 : 0);
      if (kind === "mend") power = Math.max(2, Math.round(power * 0.7));
      if (kind === "surge") power = 1 + Math.floor(i / 8);    // energy gained
      if (kind === "draw") power = 1 + Math.floor(i / 12);    // cards drawn
      pool.push({
        id: `${suit.id}-${i}`, name, suit: suit.id, kind, tier, cost, power,
        text: cardText(kind, power),
      });
    });
  }
  return pool;
}

function cardText(kind, power) {
  switch (kind) {
    case "strike": return `Deal ${power} damage.`;
    case "shield": return `Gain ${power} shield.`;
    case "mend":   return `Restore ${power} HP.`;
    case "surge":  return `Gain ${power} energy.`;
    case "draw":   return `Draw ${power} card${power > 1 ? "s" : ""}.`;
    default: return "";
  }
}

export const POOL = buildPool();
export const CURRENT_BONUS = 3;

// A player's lantern deck: 30 cards weighted to the cheap end so the
// Current can be turned often, with a few legends to cash it in.
export function buildDeck(rng, powerShift = 0) {
  const deck = [];
  const pick = (lo, hi) => POOL[lo + Math.floor(rng() * (hi - lo))];
  for (let n = 0; n < 16; n++) deck.push(pick(0, 40));    // commons, all suits
  for (let n = 0; n < 10; n++) deck.push(pick(40, 76));   // rares
  for (let n = 0; n < 4; n++)  deck.push(pick(76, 96));   // legends
  return shuffle(deck.map((c) => ({ ...c, power: c.power + powerShift })), rng);
}

export function shuffle(cards, rng) {
  const a = [...cards];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Deterministic rng so screenshot seeds render the same table every time.
export function seededRng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Lantern Current — the warden ladder.
// Eight wardens guard the river of lanterns in three acts. Each one
// plays more cards, holds more HP, and bends the Current harder than
// the last, so reading which suit glows next is the whole duel.

export const ACTS = [
  { name: "Act I · The Low River",   note: "Learn to turn the tide." },
  { name: "Act II · The Lantern Reaches", note: "Wardens start cashing your Current." },
  { name: "Act III · The First Light", note: "The river itself fights back." },
];

export const WARDENS = [
  { name: "Pip the Ferryman",   title: "Warden of the Low Dock",   act: 0, hp: 26, plays: 1, shift: -2, face: "🧑‍✈️", suit: "tide",
    taunt: "Mind the current, kid. It minds you back." },
  { name: "Mothmother Sella",   title: "Keeper of Ember Jars",     act: 0, hp: 32, plays: 1, shift: -1, face: "🦋", suit: "ember",
    taunt: "Every flame you light, I get to warm my hands." },
  { name: "Old Root Bram",      title: "Warden of the Green Post", act: 0, hp: 38, plays: 2, shift: -1, face: "🌳", suit: "leaf",
    taunt: "Slow water. Deep roots. Your move." },
  { name: "Captain Vesper",     title: "Star-Post Courier",        act: 1, hp: 44, plays: 2, shift: 0, face: "🧭", suit: "star",
    taunt: "I deliver every lantern you light — to myself." },
  { name: "The Drowned Choir",  title: "Voices Under the Bridge",  act: 1, hp: 50, plays: 2, shift: 1, face: "🎶", suit: "tide",
    taunt: "Sing with us. The river already knows the words." },
  { name: "Ashen Baroness",     title: "Lady of the Long Burn",    act: 1, hp: 56, plays: 3, shift: 1, face: "👑", suit: "ember",
    taunt: "Turn the tide all you like, darling. I own the shore." },
  { name: "Treant of First Leaf", title: "Heart of the Grove",     act: 2, hp: 64, plays: 3, shift: 2, face: "🌲", suit: "leaf",
    taunt: "A thousand springs have tried your trick." },
  { name: "The First Lantern",  title: "Warden of First Light",    act: 2, hp: 76, plays: 3, shift: 3, face: "🏮", suit: "star",
    taunt: "I lit the first current. Come and turn it." },
];

export const PLAYER = { name: "You, the Lantern Runner", hp: 44, energy: 3, handSize: 5 };

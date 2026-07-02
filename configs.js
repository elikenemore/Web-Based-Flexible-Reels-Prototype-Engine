// configs.js, the game definitions. Prototyping a new concept means adding an
// object here (or pasting one into the in-page config editor); engine.js
// never changes.
//
// Config fields:
//   id          unique string (also seeds the deterministic strip shuffle)
//   reels/rows  grid size
//   symbols     { id, label, weight, pays: {count: payout}, wild?, image? }
//               label is text/emoji; set image (any url or data uri) to render
//               real art instead, which is how you swap in AI generated assets
//   strips      optional explicit reel strips; otherwise generated from weights
//   paylines    each line = row index per reel
//   evaluators  which evaluation passes run (registry in engine.js)
//   scatter     { symbol, minCount, payout } for the scatterBonus evaluator
const GAME_CONFIGS = {

  // A basic 3x3 fruit machine: one evaluation style, few symbols.
  classic3x3: {
    id: 'classic3x3',
    name: 'Classic 3x3 Fruit',
    reels: 3,
    rows: 3,
    symbols: [
      { id: 'CHERRY', label: '🍒', weight: 6, pays: { 3: 3 } },
      { id: 'LEMON',  label: '🍋', weight: 5, pays: { 3: 4 } },
      { id: 'GRAPE',  label: '🍇', weight: 5, pays: { 3: 5 } },
      { id: 'ORANGE', label: '🍊', weight: 4, pays: { 3: 6 } },
      { id: 'BELL',   label: '🔔', weight: 3, pays: { 3: 12 } },
      { id: 'SEVEN',  label: '7️⃣', weight: 1, pays: { 3: 60 } },
    ],
    paylines: [
      [1, 1, 1], // middle
      [0, 0, 0], // top
      [2, 2, 2], // bottom
      [0, 1, 2], // diagonal down
      [2, 1, 0], // diagonal up
    ],
    evaluators: ['paylines'],
  },

  // A 5x3 video-slot style game: more symbols, a wild, weighted rarity,
  // and a scatter-triggered bonus stacked on top of line evaluation.
  // Same engine, only this data differs.
  video5x3: {
    id: 'video5x3',
    name: 'Video 5x3 + Bonus',
    reels: 5,
    rows: 3,
    symbols: [
      { id: 'GEM_B',  label: '🔷', weight: 8, pays: { 3: 1, 4: 2, 5: 5 } },
      { id: 'GEM_G',  label: '🟢', weight: 7, pays: { 3: 1, 4: 2, 5: 6 } },
      { id: 'GEM_R',  label: '🔴', weight: 6, pays: { 3: 1, 4: 3, 5: 8 } },
      { id: 'CROWN',  label: '👑', weight: 3, pays: { 3: 3, 4: 8, 5: 25 } },
      { id: 'WILD',   label: '🃏', weight: 1, wild: true },
      { id: 'SCATTER', label: '⭐', weight: 1 },
    ],
    paylines: [
      [1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0],
      [2, 2, 2, 2, 2],
      [0, 1, 2, 1, 0],
      [2, 1, 0, 1, 2],
    ],
    evaluators: ['paylines', 'scatterBonus'],
    scatter: { symbol: 'SCATTER', minCount: 3, payout: 5 },
  },

  // Image-art demo: same engine, but symbols use `image` (inline SVGs here,
  // could just as easily be pngs or AI generated art) instead of emoji labels.
  neon4x4: {
    id: 'neon4x4',
    name: 'Neon 4x4 (image art)',
    reels: 4,
    rows: 4,
    symbols: [
      { id: 'TRI', weight: 6, pays: { 3: 1, 4: 3 },
        image: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><polygon points='20,6 35,33 5,33' fill='%2338bdf8'/></svg>" },
      { id: 'SQR', weight: 5, pays: { 3: 1, 4: 4 },
        image: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><rect x='8' y='8' width='24' height='24' rx='5' fill='%234ade80'/></svg>" },
      { id: 'HEX', weight: 5, pays: { 3: 2, 4: 5 },
        image: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><polygon points='20,4 34,12 34,28 20,36 6,28 6,12' fill='%23a78bfa'/></svg>" },
      { id: 'CIR', weight: 4, pays: { 3: 2, 4: 6 },
        image: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><circle cx='20' cy='20' r='13' fill='%23f472b6'/></svg>" },
      { id: 'DIA', weight: 2, pays: { 3: 3, 4: 18 },
        image: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><polygon points='20,4 36,20 20,36 4,20' fill='%23f5b642'/></svg>" },
      { id: 'WILD', weight: 1, wild: true,
        image: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><circle cx='20' cy='20' r='12' fill='none' stroke='%23e8eaf2' stroke-width='6'/></svg>" },
    ],
    paylines: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [2, 2, 2, 2],
      [3, 3, 3, 3],
      [0, 1, 2, 3],
      [3, 2, 1, 0],
    ],
    evaluators: ['paylines'],
  },
};

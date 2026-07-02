// engine.js, the reels engine. Pure logic: no DOM, no game-specific data,
// so it runs in the browser and headlessly in Node (see the sim button / README).
// Usage: const game = Engine.createGame(config); game.evaluate(game.spin(seed))
const Engine = (() => {

  // --- Seeded RNG (mulberry32) so spins are reproducible for debugging ---
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // --- Reel strips ---
  // A strip is an ordered list of symbol ids the reel "physically" cycles
  // through. If the config provides explicit strips, use them; otherwise
  // generate strips from symbol weights, shuffled deterministically per reel
  // so the same config always yields the same strips.
  function buildStrips(config) {
    if (config.strips) return config.strips;
    const strips = [];
    for (let r = 0; r < config.reels; r++) {
      const strip = [];
      for (const sym of config.symbols) {
        for (let i = 0; i < (sym.weight || 1); i++) strip.push(sym.id);
      }
      const rng = makeRng(hashString(config.id + ':reel' + r));
      for (let i = strip.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [strip[i], strip[j]] = [strip[j], strip[i]];
      }
      strips.push(strip);
    }
    return strips;
  }

  // --- Evaluators registry ---
  // Each evaluator: (spinResult, config, game) -> { wins: [...], totalPayout, ... }
  // New evaluation styles are added here and referenced by name from configs.
  const evaluators = {

    // Left-to-right payline matching. Supports wild substitution.
    paylines(spin, config) {
      const wins = [];
      const wildId = (config.symbols.find(s => s.wild) || {}).id;
      (config.paylines || []).forEach((line, lineIndex) => {
        const first = spin.matrix[0][line[0]];
        // A line starting on a wild counts as the first non-wild symbol.
        let target = first;
        let count = 0;
        for (let reel = 0; reel < config.reels; reel++) {
          const sym = spin.matrix[reel][line[reel]];
          if (target === wildId && sym !== wildId) target = sym;
          if (sym === target || sym === wildId) count++;
          else break;
        }
        const symDef = config.symbols.find(s => s.id === target);
        const payout = symDef && symDef.pays ? (symDef.pays[count] || 0) : 0;
        if (payout > 0) {
          wins.push({
            type: 'line', lineIndex, symbol: target, count, payout,
            cells: line.slice(0, count).map((row, reel) => ({ reel, row })),
          });
        }
      });
      return wins;
    },

    // Count a scatter symbol anywhere on the grid; trigger a feature at a
    // threshold. The feature itself is a stub, it just reports the trigger.
    scatterBonus(spin, config) {
      const { symbol, minCount, payout = 0 } = config.scatter || {};
      if (!symbol) return [];
      const cells = [];
      spin.matrix.forEach((col, reel) => col.forEach((sym, row) => {
        if (sym === symbol) cells.push({ reel, row });
      }));
      if (cells.length >= minCount) {
        return [{
          type: 'scatterBonus', symbol, count: cells.length, payout,
          cells, feature: 'BONUS_TRIGGERED (stub, no bonus game implemented)',
        }];
      }
      return [];
    },
  };

  function createGame(config) {
    const strips = buildStrips(config);

    function spin(seed) {
      const usedSeed = (seed === undefined || seed === null || seed === '')
        ? Math.floor(Math.random() * 0xFFFFFFFF)
        : (typeof seed === 'number' ? seed : hashString(String(seed)));
      const rng = makeRng(usedSeed);
      const stops = strips.map(strip => Math.floor(rng() * strip.length));
      // matrix[reel][row] = symbol id visible in that cell
      const matrix = strips.map((strip, r) =>
        Array.from({ length: config.rows }, (_, row) => strip[(stops[r] + row) % strip.length])
      );
      return { seed: usedSeed, stops, matrix };
    }

    function evaluate(spinResult) {
      const wins = [];
      for (const name of config.evaluators || []) {
        const fn = evaluators[name];
        if (!fn) throw new Error(`Unknown evaluator "${name}"`);
        wins.push(...fn(spinResult, config, { strips }));
      }
      const totalPayout = wins.reduce((sum, w) => sum + (w.payout || 0), 0);
      return { wins, totalPayout, featureTriggered: wins.some(w => w.feature) };
    }

    return { config, strips, spin, evaluate };
  }

  return { createGame, evaluators, makeRng, hashString };
})();

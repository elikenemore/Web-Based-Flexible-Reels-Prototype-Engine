// ui.js, the DOM layer. Renders whatever the active config describes and shows
// whatever the engine returns. No payout logic lives here.
(() => {
  const els = {
    configSelect: document.getElementById('configSelect'),
    seedInput: document.getElementById('seedInput'),
    spinBtn: document.getElementById('spinBtn'),
    reelArea: document.getElementById('reelArea'),
    banner: document.getElementById('banner'),
    credits: document.getElementById('credits'),
    bet: document.getElementById('bet'),
    lastWin: document.getElementById('lastWin'),
    debugResult: document.getElementById('debugResult'),
    debugEval: document.getElementById('debugEval'),
    debugConfig: document.getElementById('debugConfig'),
    debugSim: document.getElementById('debugSim'),
    simBtn: document.getElementById('simBtn'),
    editorText: document.getElementById('editorText'),
    applyBtn: document.getElementById('applyBtn'),
    resetBtn: document.getElementById('resetBtn'),
    editorError: document.getElementById('editorError'),
  };

  const BET = 10;
  const GAP = 8; // must match the flex gap on .reel in style.css
  let credits = 1000;
  let game = null;
  let spinning = false;

  const symbolDef = (id) => game.config.symbols.find(s => s.id === id) || { label: id };

  // Symbols render as text/emoji by default. If a symbol has an `image` url
  // (file path, data uri, AI generated art, whatever) it renders that instead.
  function setCellContent(cell, symId) {
    const def = symbolDef(symId);
    if (def.image) {
      cell.innerHTML = '';
      const img = document.createElement('img');
      img.src = def.image;
      img.alt = def.id || symId;
      cell.appendChild(img);
    } else {
      cell.textContent = def.label || symId;
    }
  }

  function makeCell(reel, row, symId) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.reel = reel;
    cell.dataset.row = row;
    setCellContent(cell, symId);
    return cell;
  }

  function renderGrid(matrix) {
    const { reels, rows } = game.config;
    els.reelArea.style.setProperty('--reels', reels);
    els.reelArea.innerHTML = '';
    for (let r = 0; r < reels; r++) {
      const col = document.createElement('div');
      col.className = 'reel';
      for (let row = 0; row < rows; row++) {
        const symId = matrix ? matrix[r][row] : game.strips[r][row % game.strips[r].length];
        col.appendChild(makeCell(r, row, symId));
      }
      els.reelArea.appendChild(col);
    }
  }

  function setGame(config) {
    game = Engine.createGame(config);
    renderGrid();
    els.debugConfig.textContent = JSON.stringify(game.config, null, 2);
    els.editorText.value = JSON.stringify(game.config, null, 2);
    els.editorError.textContent = '';
    els.debugResult.textContent = 'Spin to see result data.';
    els.debugEval.textContent = '-';
    els.debugSim.textContent = 'Runs the current config headlessly and reports hit rate / RTP.';
    els.banner.classList.remove('show');
    els.lastWin.textContent = '-';
  }

  function loadGame(configId) {
    setGame(GAME_CONFIGS[configId]);
  }

  // Live config editor: parse the JSON, do a quick sanity check, rebuild the
  // game. Only touches memory. Saving a config means pasting it back into
  // configs.js since a static page can't write files.
  function applyEditedConfig() {
    try {
      const cfg = JSON.parse(els.editorText.value);
      if (!cfg.reels || !cfg.rows) throw new Error('config needs "reels" and "rows"');
      if (!Array.isArray(cfg.symbols) || cfg.symbols.length === 0)
        throw new Error('config needs a non-empty "symbols" array');
      for (const name of cfg.evaluators || []) {
        if (!Engine.evaluators[name])
          throw new Error(`unknown evaluator "${name}" (have: ${Object.keys(Engine.evaluators).join(', ')})`);
      }
      const text = els.editorText.value;
      setGame(cfg);
      els.editorText.value = text; // keep the user's formatting
    } catch (err) {
      els.editorError.textContent = 'Error: ' + err.message;
    }
  }

  // Headless batch run over the current game, same engine the UI uses,
  // just without the animation. Deterministic (seeds 0..N-1) so the same
  // config always reports the same stats.
  function runSimulation() {
    const N = 10000;
    let wins = 0, features = 0, paid = 0, best = 0;
    for (let i = 0; i < N; i++) {
      const e = game.evaluate(game.spin(i));
      if (e.totalPayout > 0) wins++;
      if (e.featureTriggered) features++;
      paid += e.totalPayout;
      if (e.totalPayout > best) best = e.totalPayout;
    }
    els.debugSim.textContent = [
      `spins:         ${N}`,
      `hit rate:      ${(wins / N * 100).toFixed(1)}%`,
      `feature rate:  ${(features / N * 100).toFixed(2)}%`,
      `RTP:           ${(paid / N * 100).toFixed(1)}%`,
      `best win:      ${best}x bet`,
    ].join('\n');
  }

  // Animation: each reel becomes a vertical track with the real result at the
  // top and filler symbols below, starts shifted up, then eases down onto the
  // result so symbols scroll downward like a physical reel, stopping left to
  // right. Cosmetic only, the engine already decided the outcome.
  function animateSpin(result, done) {
    const { reels, rows } = game.config;
    els.banner.classList.remove('show');
    const cols = [...els.reelArea.querySelectorAll('.reel')];
    const cellH = cols[0].querySelector('.cell').offsetHeight;
    const viewH = rows * cellH + (rows - 1) * GAP;
    let finished = 0;

    cols.forEach((col, r) => {
      const strip = game.strips[r];
      const fillerCount = 10 + r * 4; // later reels travel further = spin longer
      const seq = [];
      for (let row = 0; row < rows; row++) seq.push(result.matrix[r][row]);
      for (let i = 0; i < fillerCount; i++) {
        seq.push(strip[Math.floor(Math.random() * strip.length)]);
      }

      col.classList.add('rolling');
      col.style.height = viewH + 'px';
      col.innerHTML = '';
      const track = document.createElement('div');
      track.className = 'track';
      for (const symId of seq) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.style.height = cellH + 'px';
        setCellContent(cell, symId);
        track.appendChild(cell);
      }
      col.appendChild(track);

      const distance = (seq.length - rows) * (cellH + GAP);
      const duration = 700 + r * 220;
      track.style.transform = `translateY(-${distance}px)`; // start above, land on the result

      let settled = false;
      const settle = () => {
        if (settled) return;
        settled = true;
        col.classList.remove('rolling');
        col.style.height = '';
        col.innerHTML = '';
        for (let row = 0; row < rows; row++) {
          col.appendChild(makeCell(r, row, result.matrix[r][row]));
        }
        finished++;
        if (finished === reels) done();
      };

      requestAnimationFrame(() => requestAnimationFrame(() => {
        track.style.transition = `transform ${duration}ms cubic-bezier(0.15, 0.55, 0.2, 1)`;
        track.style.transform = 'translateY(0)';
      }));
      track.addEventListener('transitionend', settle, { once: true });
      setTimeout(settle, duration + 200); // fallback if transitionend never fires
    });
  }

  function showEvaluation(result, evaluation) {
    for (const win of evaluation.wins) {
      for (const { reel, row } of win.cells) {
        const cell = document.querySelector(`.cell[data-reel="${reel}"][data-row="${row}"]`);
        if (cell) cell.classList.add('win');
      }
    }
    const winCredits = evaluation.totalPayout * BET; // pays are bet multipliers
    credits += winCredits;
    els.credits.textContent = credits;
    els.lastWin.textContent = winCredits > 0 ? `+${winCredits}` : '0';

    if (evaluation.featureTriggered) {
      els.banner.textContent = 'BONUS TRIGGERED! (feature stub, see README)';
      els.banner.classList.add('show');
    } else if (winCredits > 0) {
      els.banner.textContent = `WIN +${winCredits}`;
      els.banner.classList.add('show');
    }

    els.debugResult.textContent = JSON.stringify({
      seed: result.seed,
      stops: result.stops,
      matrix: result.matrix,
    }, null, 2);
    els.debugEval.textContent = JSON.stringify(evaluation, null, 2);
  }

  function onSpin() {
    if (spinning || credits < BET) return;
    spinning = true;
    els.spinBtn.disabled = true;
    credits -= BET;
    els.credits.textContent = credits;

    const seedValue = els.seedInput.value.trim();
    const result = game.spin(seedValue === '' ? undefined : seedValue);
    const evaluation = game.evaluate(result);

    animateSpin(result, () => {
      showEvaluation(result, evaluation);
      spinning = false;
      els.spinBtn.disabled = false;
    });
  }

  // --- init ---
  for (const [id, cfg] of Object.entries(GAME_CONFIGS)) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = cfg.name;
    els.configSelect.appendChild(opt);
  }
  els.configSelect.addEventListener('change', e => loadGame(e.target.value));
  els.spinBtn.addEventListener('click', onSpin);
  els.applyBtn.addEventListener('click', applyEditedConfig);
  els.resetBtn.addEventListener('click', () => loadGame(els.configSelect.value));
  els.simBtn.addEventListener('click', runSimulation);
  els.bet.textContent = BET;
  loadGame(Object.keys(GAME_CONFIGS)[0]);
})();

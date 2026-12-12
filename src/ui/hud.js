export function createHUD(callbacks) {
  const root = document.createElement('div');
  root.id = 'ui-root';
  root.innerHTML = `
    <div id="hud-top">
      <div class="hud-group">
        <div class="hud-card">
          <div class="hud-label">Lives</div>
          <div class="hud-value" id="hud-lives">♥ ♥ ♥ (3)</div>
        </div>
        <div class="hud-card">
          <div class="hud-label">Score</div>
          <div class="hud-value" id="hud-score">0</div>
        </div>
      </div>

      <div class="hud-card" style="text-align:right">
        <div class="hud-label">Distance to Planet</div>
        <div class="hud-value" id="hud-dist">3810 m</div>
        <div class="hud-progress"><div class="hud-progress-fill" id="hud-progress"></div></div>
      </div>
    </div>

    <div id="mode-banner" class="hidden"></div>

    <div id="crosshair" class="hidden"><div id="crosshair-ring"></div></div>

    <div id="hud-bottom">
      <div class="hud-pill" id="hud-telemetry">Speed: 40 u/s · Camera: Chase · 60 fps</div>
      <div class="hud-keys" id="hud-keys">
        <b>WASD / Arrows</b> steer · <b>E / Q</b> speed · <b>Space</b> laser · <b>C</b> view · <b>P</b> pause · <b>G</b> god mode · <b>R</b> restart
      </div>
    </div>

    <div id="overlay-start" class="overlay">
      <div class="panel">
        <h1>CS405 · Space Racer</h1>
        <p class="subtitle">
          Fly your spacecraft to the target planet ahead. Shoot asteroids with your laser (+1 score)
          or dodge them. You have <b>3 lives</b> — reach the planet before losing them all.
        </p>
        <div class="controls-grid">
          <div class="ctrl-row"><span class="ctrl-key">W A S D / Arrows</span><span class="ctrl-desc">Steer up/down/left/right</span></div>
          <div class="ctrl-row"><span class="ctrl-key">E / Q (Shift / Ctrl)</span><span class="ctrl-desc">Speed up / slow down</span></div>
          <div class="ctrl-row"><span class="ctrl-key">Space / Click</span><span class="ctrl-desc">Fire twin laser</span></div>
          <div class="ctrl-row"><span class="ctrl-key">C</span><span class="ctrl-desc">Switch Chase / Cockpit</span></div>
          <div class="ctrl-row"><span class="ctrl-key">P</span><span class="ctrl-desc">Pause / resume</span></div>
          <div class="ctrl-row"><span class="ctrl-key">G</span><span class="ctrl-desc">God mode free camera</span></div>
          <div class="ctrl-row"><span class="ctrl-key">R</span><span class="ctrl-desc">Restart run</span></div>
          <div class="ctrl-row"><span class="ctrl-key">God: Drag / WASD / QE</span><span class="ctrl-desc">Look &amp; fly (Shift fast)</span></div>
        </div>
        <button class="btn" id="btn-start">Launch Mission (Enter)</button>
      </div>
    </div>

    <div id="overlay-pause" class="overlay hidden">
      <div class="panel">
        <h1>Paused</h1>
        <p class="subtitle">Game simulation clock is frozen (<code>dt = 0</code>) while the scene continues rendering.</p>
        <div style="display:flex;gap:10px;justify-content:center">
          <button class="btn" id="btn-resume">Resume (P)</button>
          <button class="btn" id="btn-pause-god">God Mode (G)</button>
          <button class="btn" id="btn-pause-restart">Restart (R)</button>
        </div>
      </div>
    </div>

    <div id="overlay-gameover" class="overlay hidden">
      <div class="panel">
        <h1 class="lose">Game Over</h1>
        <p class="subtitle">Your spacecraft lost all 3 lives in the asteroid belt.</p>
        <div class="summary-stats">
          <div class="stat-box"><div class="k">Final Score</div><div class="v" id="go-score">0</div></div>
          <div class="stat-box"><div class="k">Remaining Dist</div><div class="v" id="go-dist">0 m</div></div>
          <div class="stat-box"><div class="k">Time</div><div class="v" id="go-time">0s</div></div>
        </div>
        <button class="btn" id="btn-go-restart">Try Again (R)</button>
      </div>
    </div>

    <div id="overlay-win" class="overlay hidden">
      <div class="panel">
        <h1 class="win">Planet Reached!</h1>
        <p class="subtitle">You safely navigated the asteroid field and entered planetary orbit.</p>
        <div class="summary-stats">
          <div class="stat-box"><div class="k">Final Score</div><div class="v" id="win-score">0</div></div>
          <div class="stat-box"><div class="k">Lives Left</div><div class="v" id="win-lives">3</div></div>
          <div class="stat-box"><div class="k">Run Time</div><div class="v" id="win-time">0s</div></div>
        </div>
        <button class="btn" id="btn-win-restart">Play Again (R)</button>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  const el = {
    lives: root.querySelector('#hud-lives'),
    score: root.querySelector('#hud-score'),
    dist: root.querySelector('#hud-dist'),
    progress: root.querySelector('#hud-progress'),
    telemetry: root.querySelector('#hud-telemetry'),
    keys: root.querySelector('#hud-keys'),
    banner: root.querySelector('#mode-banner'),
    crosshair: root.querySelector('#crosshair'),
    start: root.querySelector('#overlay-start'),
    pause: root.querySelector('#overlay-pause'),
    gameover: root.querySelector('#overlay-gameover'),
    win: root.querySelector('#overlay-win'),
    goScore: root.querySelector('#go-score'),
    goDist: root.querySelector('#go-dist'),
    goTime: root.querySelector('#go-time'),
    winScore: root.querySelector('#win-score'),
    winLives: root.querySelector('#win-lives'),
    winTime: root.querySelector('#win-time'),
  };

  root.querySelector('#btn-start').addEventListener('click', () => callbacks.onStart());
  root.querySelector('#btn-resume').addEventListener('click', () => callbacks.onTogglePause());
  root.querySelector('#btn-pause-god').addEventListener('click', () => callbacks.onToggleGod());
  root.querySelector('#btn-pause-restart').addEventListener('click', () => callbacks.onRestart());
  root.querySelector('#btn-go-restart').addEventListener('click', () => callbacks.onRestart());
  root.querySelector('#btn-win-restart').addEventListener('click', () => callbacks.onRestart());

  function setState(state, summary = {}) {
    el.start.classList.toggle('hidden', state !== 'start');
    el.pause.classList.toggle('hidden', state !== 'paused');
    el.gameover.classList.toggle('hidden', state !== 'gameover');
    el.win.classList.toggle('hidden', state !== 'win');
    el.crosshair.classList.toggle('hidden', state !== 'playing');

    el.banner.classList.remove('god');
    if (state === 'intro') {
      el.banner.classList.remove('hidden');
      el.banner.textContent = 'Intro Fly-In (Piecewise C¹ Cubic Bézier) · Press Space or Enter to skip';
    } else if (state === 'god') {
      el.banner.classList.remove('hidden');
      el.banner.classList.add('god');
      el.banner.textContent = 'GOD MODE (Frozen, dt = 0) · Drag to look · W A S D move · Q/E down/up · Shift fast · G return';
    } else if (state === 'god_return') {
      el.banner.classList.remove('hidden');
      el.banner.classList.add('god');
      el.banner.textContent = 'Returning to spacecraft along Cubic Bézier curve…';
    } else {
      el.banner.classList.add('hidden');
    }

    if (state === 'god') {
      el.keys.innerHTML = '<b>Drag</b> look · <b>W A S D</b> move · <b>Q / E</b> down/up · <b>Shift</b> fast · <b>Wheel</b> dolly · <b>G</b> Bézier return';
    } else {
      el.keys.innerHTML = '<b>WASD / Arrows</b> steer · <b>E / Q</b> speed · <b>Space</b> laser · <b>C</b> view · <b>P</b> pause · <b>G</b> god mode · <b>R</b> restart';
    }

    if (state === 'gameover') {
      el.goScore.textContent = String(summary.score ?? 0);
      el.goDist.textContent = `${Math.max(0, Math.round(summary.distance ?? 0))} m`;
      el.goTime.textContent = `${(summary.runTime ?? 0).toFixed(1)}s`;
    } else if (state === 'win') {
      el.winScore.textContent = String(summary.score ?? 0);
      el.winLives.textContent = String(summary.lives ?? 0);
      el.winTime.textContent = `${(summary.runTime ?? 0).toFixed(1)}s`;
    }
  }

  function update({ lives, maxLives, invuln, score, distance, totalDistance, speed, cameraLabel, passes, fps, backend }) {
    const filled = '♥ '.repeat(Math.max(0, lives));
    const empty = '♡ '.repeat(Math.max(0, maxLives - lives));
    el.lives.textContent = `${filled}${empty}(${lives})`;
    el.lives.classList.toggle('lives-low', lives <= 1);
    el.lives.classList.toggle('invuln', invuln > 0);

    el.score.textContent = String(score);
    const d = Math.max(0, Math.round(distance));
    el.dist.textContent = `${d} m`;

    const pct = Math.max(0, Math.min(100, (1 - distance / totalDistance) * 100));
    el.progress.style.width = `${pct.toFixed(1)}%`;

    el.telemetry.textContent =
      `Speed ${speed.toFixed(0)} u/s · Cam: ${cameraLabel} · ${passes} passes/frame · ${fps.toFixed(0)} fps · ${backend}`;
  }

  return { setState, update };
}

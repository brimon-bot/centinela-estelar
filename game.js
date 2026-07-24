(() => {
  'use strict';
  const canvas = document.querySelector('#game-canvas'), ctx = canvas.getContext('2d');
  let W = canvas.width, H = canvas.height, SAFE_Y = H - 150;
  const MAX_ENERGY = 5;
  const LEVELS = [
    { name: 'Órbita exterior', mission: 'Nueve exploradores han cruzado el perímetro. Usa A/D o las flechas y dispara con ESPACIO.', scouts: 9, fighters: 0, speed: .62, meteorEvery: 5.2, shootEvery: 4.8 },
    { name: 'Cinturón de asteroides', mission: 'La flota se mezcla con el campo de rocas. Mantén el corredor de reaparición despejado.', scouts: 8, fighters: 6, speed: .88, meteorEvery: 2.25, shootEvery: 2.4 },
    { name: 'El corazón de la flota', mission: 'Sobrevive a la oleada final. La nave nodriza aparecerá cuando el último invasor caiga.', scouts: 9, fighters: 9, speed: 1.25, meteorEvery: 1.12, shootEvery: 1.16 }
  ];
  const ui = {
    score: $('#score'), energy: $('#energy-bars'), level: $('#level'), message: $('#mission-message'), welcome: $('#welcome-screen'), instructions: $('#instructions-screen'), pause: $('#pause-screen'), levelScreen: $('#level-screen'), bossIntro: $('#boss-intro-screen'), gameOver: $('#game-over-screen'), victory: $('#victory-screen'), reason: $('#game-over-reason'), victorySummary: $('#victory-summary'), levelTitle: $('#level-title'), levelMission: $('#level-mission'), transitionScore: $('#transition-score'), transitionEnergy: $('#transition-energy'), next: $('#next-level-button')
  };
  const keys = new Set();
  let stars = [], player, shots, enemyShots, enemies, meteors, particles, boss, powerGem, lifeCore, state, lastTime = 0, messageTimer = 0, damageFlash = 0, touchFiring = false;
  let audioContext = null, soundEnabled = true, audioUnlocked = false, audioAllowed = false;
  function $(selector) { return document.querySelector(selector); }
  // El tablero conserva 16:10 en escritorio. En móvil vertical se vuelve más alto
  // internamente, en vez de estirarse con CSS; por eso las naves nunca se deforman.
  function configureBoardForScreen() {
    const portraitPhone = window.matchMedia('(max-width: 560px) and (orientation: portrait)').matches;
    canvas.width = 960;
    if (portraitPhone) {
      const viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const boardWidth = canvas.parentElement.clientWidth || Math.max(320, window.innerWidth - 20);
      const usableHeight = Math.max(400, viewportHeight - 215);
      const boardRatio = Math.max(1.05, Math.min(1.36, usableHeight / boardWidth));
      canvas.height = Math.round(canvas.width * boardRatio);
    } else {
      canvas.height = 600;
    }
    W = canvas.width;
    H = canvas.height;
    SAFE_Y = H - 150;
  }
  function setPlayMode(active) { document.body.classList.toggle('is-playing', active); $('#touch-controls').setAttribute('aria-hidden', 'false'); }

  // Minimal synthesized effects keep the project self-contained; replace them with files in assets/audio when desired.
  function unlockAudio() {
    if (!soundEnabled || audioUnlocked) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    audioContext = new AudioCtor(); audioUnlocked = true;
    if (audioContext.state === 'suspended') audioContext.resume();
  }
  function sound(name) {
    if (!soundEnabled || !audioAllowed || !audioUnlocked || !audioContext) return;
    const notes = { button:[520,.05,'sine'], shot:[760,.045,'square'], hit:[120,.16,'sawtooth'], blast:[210,.12,'triangle'], collect:[920,.17,'sine'], level:[420,.16,'sine'], win:[660,.35,'sine'], lose:[105,.35,'sawtooth'] };
    const [frequency, duration, type] = notes[name] || notes.button, now = audioContext.currentTime;
    const osc = audioContext.createOscillator(), gain = audioContext.createGain(); osc.type = type; osc.frequency.setValueAtTime(frequency, now); osc.frequency.exponentialRampToValueAtTime(Math.max(55, frequency * .55), now + duration); gain.gain.setValueAtTime(.035, now); gain.gain.exponentialRampToValueAtTime(.001, now + duration); osc.connect(gain).connect(audioContext.destination); osc.start(now); osc.stop(now + duration);
  }

  function newCampaign() {
    player = { x: W / 2, y: H - 70, w: 48, h: 36, speed: 400, energy: 3, invulnerable: 0, cooldown: 0, tilt: 0, powerUp: 0 };
    state = { running: false, paused: false, score: 0, level: 1, phase: 'transition', meteorTimer: 0, enemyFireTimer: 0, gems: { 2: { stage: 0, retryAvailable: false, retryTimer: 0 }, 3: { stage: 0, retryAvailable: false, retryTimer: 0 }, boss: { stage: 0, retryAvailable: false, retryTimer: 0 } }, bossTime: 0, lifeSpawned: false, level3LifeSpawned: false };
    stars = Array.from({ length: 108 }, () => ({ x: Math.random() * W, y: Math.random() * H, size: Math.random() * 1.8 + .35, speed: 16 + Math.random() * 42 }));
    damageFlash = 0; touchFiring = false; keys.clear(); setPlayMode(false); clearField(); updateHud(); hideAll(); showLevelIntro(1);
  }
  function clearField() { shots = []; enemyShots = []; enemies = []; meteors = []; particles = []; boss = null; powerGem = null; lifeCore = null; }
  function gemState() { return state.gems[state.phase === 'boss' ? 'boss' : state.level]; }
  function updateHud() {
    ui.score.textContent = String(state.score).padStart(6, '0'); ui.level.textContent = String(state.level).padStart(2, '0');
    ui.energy.innerHTML = Array.from({ length: Math.max(0, player.energy) }, () => '<i class="energy-unit"></i>').join('');
    ui.energy.setAttribute('aria-label', `${player.energy} unidades de energía`);
  }
  function hideAll() { [ui.welcome,ui.instructions,ui.pause,ui.levelScreen,ui.bossIntro,ui.gameOver,ui.victory].forEach(el => { el.hidden = true; el.classList.remove('active'); }); }
  function show(el) { el.hidden = false; el.classList.add('active'); }
  function showMessage(text, duration = 1600) { ui.message.textContent = text; ui.message.classList.add('visible'); messageTimer = duration; }
  function showLevelIntro(level) { const data = LEVELS[level - 1]; state.running = false; state.paused = false; state.phase = 'transition'; touchFiring = false; setPlayMode(false); ui.levelTitle.textContent = `Nivel ${String(level).padStart(2, '0')} · ${data.name}`; ui.levelMission.textContent = data.mission; ui.transitionScore.textContent = String(state.score).padStart(6, '0'); ui.transitionEnergy.textContent = `${player.energy} / ${MAX_ENERGY}`; ui.next.textContent = level === 1 ? 'Iniciar defensa' : 'Comenzar nivel'; hideAll(); show(ui.levelScreen); sound('level'); }
  function startLevel() {
    // The transition button may receive duplicate taps; only one level start is valid.
    if (state.phase !== 'transition') return;
    clearField(); player.powerUp = 0; const data = LEVELS[state.level - 1]; state.running = true; state.phase = 'wave'; state.meteorTimer = data.meteorEvery; state.enemyFireTimer = data.shootEvery; setPlayMode(true);
    const total = data.scouts + data.fighters;
    for (let i = 0; i < total; i++) { const type = i < data.scouts ? 'scout' : 'fighter'; enemies.push(makeEnemy(type, i, total, data.speed, state.level)); }
    if (state.level === 3) {
      [150, W / 2, W - 150].forEach((x, i) => { const green = makeEnemy('green', i, 3, data.speed * .72, 3); green.x = green.baseX = x; green.baseY = 118 + i * 18; green.y = green.baseY; green.greenMode = 'wait'; green.greenTimer = 1.6 + i * 1.25; green.greenTargetX = x; enemies.push(green); });
    }
    ui.levelScreen.hidden = true; showMessage(`NIVEL ${state.level} · ${data.name.toUpperCase()}`, 2600); sound('level');
  }
  function makeEnemy(type, index, total, speed, level) {
    const cols = Math.min(total, 7), row = Math.floor(index / cols), col = index % cols, pink = type === 'fighter', green = type === 'green';
    const baseY = 74 + row * 62, laneOffset = row % 2 ? 42 : -24, baseX = Math.max(70, Math.min(W - 70, 100 + col * ((W - 200) / Math.max(cols - 1, 1)) + laneOffset));
    return { x: baseX, y: baseY, baseX, baseY, w: green ? 44 : pink ? 38 : 32, h: green ? 32 : pink ? 28 : 24, hp: green ? 4 : pink ? 2 : 1, maxHp: green ? 4 : pink ? 2 : 1, type, speed, drift: index * .88, t: level === 3 ? 0 : Math.random() * 8, verticalAmp: level === 3 ? (green ? 0 : pink ? 32 : 24) : 13, verticalSpeed: level === 3 ? 1.65 : 1, divePhase: index * .52, dead: false };
  }
  function spawnMeteor() { meteors.push({ x: 38 + Math.random() * (W - 76), y: -32, r: 15 + Math.random() * 15, vy: 84 + Math.random() * 76 + state.level * 18, vx: (Math.random() - .5) * 36, spin: Math.random() * 7, rot: Math.random() * 6 }); }
  function spawnPowerGem() { const progress = gemState(); if (!progress || powerGem || progress.stage >= 2) return; powerGem = { x: 90 + Math.random() * (W - 180), y: -28, w: 28, h: 28, vy: 112, vx: (Math.random() - .5) * 24, spin: 0 }; progress.stage++; progress.retryAvailable = false; showMessage('SEÑAL DE ENERGÍA DETECTADA', 1800); }
  function collectPowerGem() { powerGem = null; player.powerUp = 10; burst(player.x, player.y - 20, '#ffe86b', 22); showMessage('MEJORA DE ARMAMENTO ACTIVADA', 1900); sound('collect'); }
  function showBossIntro() { state.running = false; state.phase = 'boss-intro'; hideAll(); show(ui.bossIntro); }
  function startBoss() { if (boss || state.phase === 'boss') return; state.phase = 'boss'; state.running = true; state.bossTime = 0; boss = { x: W / 2, y: 112, baseY: 112, w: 194, h: 106, hp: 32, maxHp: 32, vx: 112, t: 0, fireTimer: 1.2, dead: false }; ui.bossIntro.hidden = true; showMessage('ALERTA · MONSTRUO ALIENÍGENA DETECTADO', 3000); sound('level'); }
  function fire() { if (!state.running || state.paused || player.cooldown > 0) return; const offsets = player.powerUp > 0 ? [-11, 11] : [0]; offsets.forEach(offset => shots.push({ x: player.x + offset, y: player.y - 27, vy: -830, r: 4, damage: 1 })); player.cooldown = .11; burst(player.x, player.y - 24, player.powerUp > 0 ? '#ffe86b' : '#76f7ff', player.powerUp > 0 ? 7 : 4); sound('shot'); }
  function enemyFire(enemy) { const green = enemy.type === 'green', shot = { x: enemy.x, y: enemy.y + enemy.h / 2, vy: green ? 235 : enemy.type === 'fighter' ? 250 : 205, vx: (player.x - enemy.x) * (green ? .18 : .13), r: green || enemy.type === 'fighter' ? 5 : 4, color: green ? '#68ff91' : enemy.type === 'fighter' ? '#ff4cc7' : '#5db5ff' }; enemyShots.push(shot); if (green) enemyShots.push({ ...shot, x: enemy.x + 8, vx: shot.vx + 16, delay: .32 }); }
  function bossFire() { [-150, -72, 0, 72, 150].forEach(vx => enemyShots.push({ x: boss.x, y: boss.y + boss.h * .35, vy: 235, vx, r: 6, color: '#ff6be2' })); }
  function burst(x, y, color, count = 15) { for (let i = 0; i < count; i++) particles.push({ x, y, vx: (Math.random() - .5) * 200, vy: (Math.random() - .5) * 200, life: .35 + Math.random() * .45, color, size: 2 + Math.random() * 3 }); }
  function hitPlayer(reason) {
    if (player.invulnerable > 0 || !state.running) return;
    const hadPowerUp = player.powerUp > 0;
    player.energy--; player.invulnerable = 1.55; player.x = W / 2; player.y = H - 70;
    enemyShots = enemyShots.filter(s => s.y < SAFE_Y - 30); meteors = meteors.filter(m => Math.abs(m.x - player.x) > 90 || m.y < SAFE_Y - 60);
    if (hadPowerUp) {
      player.powerUp = 0;
      showMessage('MEJORA DE ARMAMENTO PERDIDA', 1500);
      const progress = gemState();
      if (progress && progress.stage === 1) { progress.retryAvailable = true; progress.retryTimer = 3.8; }
    } else showMessage('IMPACTO · REAPARICIÓN PROTEGIDA', 1400);
    damageFlash = .28; burst(player.x, player.y, '#36e6ff', 24); updateHud(); sound('hit'); if (player.energy <= 0) endGame(reason);
  }
  function killEnemy(enemy) { enemy.dead = true; state.score += enemy.type === 'green' ? 250 : enemy.type === 'fighter' ? 150 : 100; burst(enemy.x, enemy.y, enemy.type === 'green' ? '#78ff9a' : enemy.type === 'fighter' ? '#ff4cc7' : '#36a9ff'); updateHud(); sound('blast'); }
  function endGame(reason) { if (state.phase === 'ended' || state.phase === 'won') return; state.running = false; state.phase = 'ended'; touchFiring = false; setPlayMode(false); ui.reason.textContent = reason; show(ui.gameOver); sound('lose'); }
  function win() { if (state.phase === 'won') return; state.running = false; state.phase = 'won'; touchFiring = false; setPlayMode(false); ui.victorySummary.textContent = `Nivel 03 completado · Puntuación final: ${String(state.score).padStart(6, '0')} · Tu defensa salvó a las colonias humanas.`; burst(W / 2, H * .35, '#ffe86b', 90); show(ui.victory); sound('win'); }
  function togglePause() { if (!state.running) return; state.paused = !state.paused; state.paused ? show(ui.pause) : (ui.pause.hidden = true); }
  function returnToMenu() { state.running = false; state.paused = false; state.phase = 'menu'; touchFiring = false; keys.clear(); setPlayMode(false); clearField(); hideAll(); show(ui.welcome); }
  function toggleSound() { unlockAudio(); soundEnabled = !soundEnabled; const label = soundEnabled ? 'Sonido: sí' : 'Sonido: no'; $('#sound-button').setAttribute('aria-pressed', String(soundEnabled)); $('#sound-button').setAttribute('title', soundEnabled ? 'Desactivar sonido' : 'Activar sonido'); $('#sound-button').lastElementChild.textContent = label; if (soundEnabled) sound('button'); }
  function overlaps(a, b) { return Math.abs(a.x - b.x) < ((a.w || a.r * 2) + (b.w || b.r * 2)) / 2 && Math.abs(a.y - b.y) < ((a.h || a.r * 2) + (b.h || b.r * 2)) / 2; }
  function finishWave() { if (state.phase !== 'wave') return; if (state.level < 3) { state.level++; updateHud(); showLevelIntro(state.level); } else showBossIntro(); }
  function update(dt) {
    // A paused or completed mission freezes every gameplay and visual timer.
    if (!state.running || state.paused) return;
    stars.forEach(s => { s.y += s.speed * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } });
    particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }); particles = particles.filter(p => p.life > 0);
    if (messageTimer > 0) { messageTimer -= dt * 1000; if (messageTimer <= 0) ui.message.classList.remove('visible'); }
    damageFlash = Math.max(0, damageFlash - dt);
    const dir = (keys.has('arrowleft') || keys.has('a') ? -1 : 0) + (keys.has('arrowright') || keys.has('d') ? 1 : 0);
    player.x = Math.max(player.w / 2 + 8, Math.min(W - player.w / 2 - 8, player.x + dir * player.speed * dt)); player.tilt += (dir * .23 - player.tilt) * Math.min(1, dt * 12); player.cooldown -= dt; player.invulnerable -= dt;
    if (player.powerUp > 0) { player.powerUp -= dt; if (player.powerUp <= 0) showMessage('MEJORA DE ARMAMENTO FINALIZADA', 1500); }
    if (touchFiring) fire();
    const data = LEVELS[state.level - 1]; state.meteorTimer -= dt; if (state.meteorTimer <= 0) { spawnMeteor(); state.meteorTimer = data.meteorEvery * (.72 + Math.random() * .5); }
    shots.forEach(s => s.y += s.vy * dt); shots = shots.filter(s => s.y > -25);
    enemyShots.forEach(s => { if (s.delay > 0) { s.delay -= dt; return; } s.y += s.vy * dt; s.x += s.vx * dt; }); enemyShots = enemyShots.filter(s => s.delay > 0 || (s.y < H + 25 && s.x > -25 && s.x < W + 25));
    meteors.forEach(m => { m.y += m.vy * dt; m.x += m.vx * dt; m.rot += m.spin * dt; }); meteors = meteors.filter(m => m.y < H + m.r + 8 && m.x > -m.r && m.x < W + m.r);
    if (powerGem) { powerGem.y += powerGem.vy * dt; powerGem.x += powerGem.vx * dt; powerGem.spin += dt * 3.5; if (powerGem.y > H + 36) powerGem = null; }
    if (state.phase === 'wave') {
      enemies.forEach(e => {
        e.t += dt;
        if (e.type !== 'green') e.x = Math.max(e.w / 2 + 8, Math.min(W - e.w / 2 - 8, e.baseX + Math.sin(e.t * e.speed * 1.15 + e.drift) * (e.type === 'fighter' ? 36 : 27)));
        if (state.level === 3 && e.type === 'green') {
          const lowerZone = SAFE_Y - 82;
          if (e.greenMode === 'wait') { e.greenTimer -= dt; e.x += Math.max(-28 * dt, Math.min(28 * dt, (e.baseX + Math.sin(e.t * .7 + e.drift) * 28) - e.x)); e.y = e.baseY + Math.sin(e.t * .9 + e.drift) * 9; if (e.greenTimer <= 0) { e.greenMode = 'descend'; e.greenTargetX = Math.max(70, Math.min(W - 70, player.x + (Math.random() - .5) * 110)); } }
          if (e.greenMode === 'descend') {
            e.x += Math.max(-72 * dt, Math.min(72 * dt, e.greenTargetX - e.x));
            e.y = Math.min(lowerZone, e.y + 76 * dt);
            if (e.y >= lowerZone) { e.greenMode = 'rise'; e.greenTimer = .45; }
          } else if (e.greenMode === 'rise') {
            e.x += Math.max(-58 * dt, Math.min(58 * dt, e.baseX - e.x));
            e.y = Math.max(e.baseY, e.y - 96 * dt);
            if (e.y <= e.baseY) { e.greenMode = 'wait'; e.greenTimer = 2.6 + Math.random() * 2.2; }
          }
        } else if (state.level === 3) {
          const diveDepth = Math.max(115, SAFE_Y - 148 - e.baseY);
          const naturalCycle = (1 - Math.cos(e.t * .48 + e.divePhase)) / 2;
          e.y = Math.max(e.h / 2 + 26, Math.min(SAFE_Y - 148, e.baseY + naturalCycle * diveDepth));
        } else e.y = Math.max(e.h / 2 + 26, Math.min(SAFE_Y - 125, e.baseY + Math.sin(e.t * e.speed * e.verticalSpeed + e.drift) * e.verticalAmp));
      });
      state.enemyFireTimer -= dt; if (state.enemyFireTimer <= 0 && enemies.length) { enemyFire(enemies[Math.floor(Math.random() * enemies.length)]); state.enemyFireTimer = data.shootEvery * (.7 + Math.random() * .55); }
      const progress = gemState();
      const initialGemPoint = state.level === 2 ? .5 : .42;
      if (progress && progress.stage === 0 && !powerGem && enemies.length <= (data.scouts + data.fighters) * initialGemPoint) spawnPowerGem();
      if (state.level === 3 && !state.level3LifeSpawned && enemies.length <= (data.scouts + data.fighters) * .48) { lifeCore = { x: 90 + Math.random() * (W - 180), y: -24, w: 28, h: 28, vy: 96, vx: 0, spin: 0 }; state.level3LifeSpawned = true; }
      if (progress && progress.retryAvailable && !powerGem) { progress.retryTimer -= dt; if (progress.retryTimer <= 0) spawnPowerGem(); }
    }
    if (boss) { state.bossTime += dt; boss.t += dt; boss.x += boss.vx * dt; if (boss.x < boss.w / 2 + 16 || boss.x > W - boss.w / 2 - 16) boss.vx *= -1; boss.y = boss.baseY + Math.sin(boss.t * .55) * 25; boss.fireTimer -= dt; if (boss.fireTimer <= 0) { bossFire(); boss.fireTimer = 1.15; } const progress = gemState(); if (progress.stage === 0 && boss.hp <= boss.maxHp * .62) spawnPowerGem(); if (!state.lifeSpawned && state.bossTime > 10) { lifeCore = { x: 90 + Math.random() * (W - 180), y: -24, w: 28, h: 28, vy: 96, vx: 0, spin: 0 }; state.lifeSpawned = true; } if (progress.retryAvailable && !powerGem) { progress.retryTimer -= dt; if (progress.retryTimer <= 0) spawnPowerGem(); } }
    for (const shot of shots) {
      for (const enemy of enemies) if (!enemy.dead && overlaps(shot, enemy)) { shot.y = -40; if (--enemy.hp <= 0) killEnemy(enemy); }
      if (boss && !boss.dead && overlaps(shot, boss)) { shot.y = -40; boss.hp -= shot.damage || 1; burst(shot.x, shot.y, '#fff0fb', 3); if (boss.hp <= 0) { boss.dead = true; burst(boss.x, boss.y, '#ff4cc7', 64); state.score += 2500; updateHud(); win(); } }
    }
    enemies = enemies.filter(e => !e.dead);
    enemies.forEach(e => { if (e.type === 'green' && e.greenMode === 'descend' && overlaps(player, e)) { e.greenMode = 'rise'; hitPlayer('Una nave verde embistió al Centinela.'); } });
    if (powerGem && overlaps(player, powerGem)) collectPowerGem();
    if (lifeCore) { lifeCore.y += lifeCore.vy * dt; lifeCore.spin += dt * 2; if (lifeCore.y > H + 30) lifeCore = null; else if (overlaps(player, lifeCore)) { player.energy = Math.min(MAX_ENERGY, player.energy + 1); lifeCore = null; updateHud(); burst(player.x, player.y, '#ff6bae', 20); showMessage('ENERGÍA RESTAURADA', 1700); sound('collect'); } }
    meteors.forEach(m => { if (overlaps(player, { x: m.x, y: m.y, w: m.r * 1.55, h: m.r * 1.55 })) { m.hit = true; burst(m.x, m.y, '#ffab6e'); sound('blast'); hitPlayer('Un meteorito impactó en el Centinela.'); } }); meteors = meteors.filter(m => !m.hit);
    enemyShots.forEach(s => { if (overlaps(player, s)) { s.hit = true; burst(s.x, s.y, s.color); hitPlayer('Los disparos enemigos agotaron la energía del Centinela.'); } }); enemyShots = enemyShots.filter(s => !s.hit);
    if (boss && overlaps(player, boss)) hitPlayer('El monstruo alienígena atravesó la zona de defensa.');
    if (state.phase === 'wave' && enemies.length === 0) finishWave();
  }
  function ship(x, y, w, h, color, flip = false, tilt = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); if (flip) ctx.scale(-1, 1); ctx.shadowBlur = 16; ctx.shadowColor = color; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(0, h / 3); ctx.lineTo(-w / 2, h / 2); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#d9fbff'; ctx.fillRect(-4, -h / 6, 8, h / 3); ctx.fillStyle = 'rgba(54,230,255,.65)'; ctx.fillRect(-w / 2 + 4, h / 2 - 2, 8, 10); ctx.fillRect(w / 2 - 12, h / 2 - 2, 8, 10); ctx.restore(); }
  function drawStation() { ctx.save(); ctx.translate(W / 2, H - 6); ctx.fillStyle = '#172754'; ctx.fillRect(-145, -18, 290, 20); ctx.fillStyle = '#2d4f8a'; ctx.fillRect(-62, -44, 124, 32); ctx.fillStyle = '#36e6ff'; ctx.shadowBlur = 16; ctx.shadowColor = '#36e6ff'; ctx.fillRect(-50, -37, 100, 6); ctx.restore(); }
  function drawMeteor(m) { ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.rot); ctx.fillStyle = '#8e7190'; ctx.strokeStyle = '#e1a17d'; ctx.lineWidth = 2; ctx.beginPath(); for (let i=0;i<8;i++) { const a = i * Math.PI / 4, r = m.r * (.78 + (i % 3) * .1); i ? ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r) : ctx.moveTo(Math.cos(a)*r, Math.sin(a)*r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  function drawPowerGem(gem) {
    ctx.save(); ctx.translate(gem.x, gem.y); ctx.rotate(gem.spin); ctx.shadowBlur = 24; ctx.shadowColor = '#ffe86b';
    ctx.fillStyle = '#ffde4f'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(12, 0); ctx.lineTo(0, 18); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 0); ctx.lineTo(0, 9); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawLifeCore(core) { ctx.save(); ctx.translate(core.x, core.y); ctx.rotate(core.spin); ctx.shadowBlur = 20; ctx.shadowColor = '#ff6bae'; ctx.fillStyle = '#ff6bae'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff0f7'; ctx.fillRect(-4, -9, 8, 18); ctx.fillRect(-9, -4, 18, 8); ctx.restore(); }
  function drawBoss() {
    if (!boss) return;
    ctx.save(); ctx.translate(boss.x, boss.y); ctx.shadowBlur = 24; ctx.shadowColor = '#ff4cc7';
    // Extensiones mecánicas animadas; solo el núcleo central forma parte de la colisión.
    ctx.strokeStyle = '#d79026'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) { const startX = i * 24; const wave = Math.sin(boss.t * 3.2 + i) * 16; ctx.beginPath(); ctx.moveTo(startX, 18); ctx.quadraticCurveTo(startX + wave, 47, startX - wave * .65, 70); ctx.stroke(); }
    ctx.fillStyle = '#a66b16'; ctx.beginPath(); ctx.moveTo(-76, -15); ctx.lineTo(-42, -48); ctx.lineTo(0, -57); ctx.lineTo(48, -43); ctx.lineTo(83, -7); ctx.lineTo(58, 35); ctx.lineTo(9, 47); ctx.lineTo(-50, 37); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f1b52d'; ctx.beginPath(); ctx.moveTo(-42, -48); ctx.lineTo(-9, -31); ctx.lineTo(-31, 8); ctx.lineTo(-67, 1); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(48, -43); ctx.lineTo(70, -7); ctx.lineTo(35, 20); ctx.lineTo(12, -24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff080'; [-34, 0, 34].forEach((x, index) => { const y = 4 + Math.sin(boss.t * 2 + index) * 4; ctx.fillRect(x - 9, y - 7, 18, 14); });
    ctx.fillStyle = '#d9ffff'; ctx.fillRect(-15, -20, 30, 8); ctx.restore();
    const bw = 220; ctx.fillStyle = '#1b2345'; ctx.fillRect(boss.x - bw / 2, 18, bw, 10); ctx.fillStyle = '#ffd54a'; ctx.fillRect(boss.x - bw / 2, 18, bw * (boss.hp / boss.maxHp), 10); ctx.strokeStyle = '#fff0a0'; ctx.strokeRect(boss.x - bw / 2, 18, bw, 10); ctx.fillStyle = '#fff4bd'; ctx.font = '10px system-ui'; ctx.textAlign = 'center'; ctx.fillText('MONSTRUO ALIENÍGENA', boss.x, 13);
  }
  function draw() {
    ctx.clearRect(0, 0, W, H); const nebula = ctx.createRadialGradient(W*.55,H*.1,20,W*.55,H*.1,W*.8); nebula.addColorStop(0,'#152653'); nebula.addColorStop(1,'#040615'); ctx.fillStyle = nebula; ctx.fillRect(0, 0, W, H);
    stars.forEach(s => { ctx.fillStyle = `rgba(190,225,255,${.35 + s.size / 3})`; ctx.fillRect(s.x, s.y, s.size, s.size); });
    ctx.strokeStyle = 'rgba(54,230,255,.22)'; ctx.setLineDash([6, 9]); ctx.beginPath();ctx.moveTo(10,SAFE_Y);ctx.lineTo(W-10,SAFE_Y);ctx.stroke();ctx.setLineDash([]); drawStation();
    meteors.forEach(drawMeteor); if (powerGem) drawPowerGem(powerGem); if (lifeCore) drawLifeCore(lifeCore); enemies.forEach(e => ship(e.x, e.y, e.w, e.h, e.type === 'green' ? '#68ff91' : e.type === 'fighter' ? '#ff4cc7' : '#36a9ff', true)); drawBoss();
    shots.forEach(s => { const empowered = player.powerUp > 0; ctx.shadowBlur=14;ctx.shadowColor=empowered ? '#ffe86b' : '#36e6ff';ctx.fillStyle=empowered ? '#fff5a8' : '#d6ffff';ctx.fillRect(s.x-2,s.y-12,4,18); }); enemyShots.forEach(s => { ctx.shadowBlur=12;ctx.shadowColor=s.color;ctx.fillStyle=s.color;ctx.fillRect(s.x-s.r/2,s.y-s.r,s.r,s.r*2); });ctx.shadowBlur=0;
    if (!player.invulnerable || Math.floor(player.invulnerable * 12) % 2 === 0) ship(player.x, player.y, player.w, player.h, '#36e6ff', false, player.tilt);
    particles.forEach(p => { ctx.globalAlpha=Math.min(1,p.life*2);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size); });ctx.globalAlpha=1;if(damageFlash>0){ctx.fillStyle=`rgba(255,68,130,${damageFlash*1.6})`;ctx.fillRect(0,0,W,H);}ctx.fillStyle='#6f87b7';ctx.font='11px system-ui';ctx.textAlign='left';ctx.fillText('AURORA // CORREDOR SEGURO',16,H-28);
  }
  function loop(time) { const dt = Math.min(.035, (time - lastTime) / 1000 || 0); lastTime = time; update(dt); draw(); requestAnimationFrame(loop); }
  // UI handlers also unlock sound, satisfying browser autoplay policies before game effects start.
  $('#play-button').addEventListener('click', () => { audioAllowed = true; unlockAudio(); sound('button'); newCampaign(); }); $('#instructions-button').addEventListener('click', () => { unlockAudio(); sound('button'); ui.welcome.hidden=true; show(ui.instructions); }); $('#back-button').addEventListener('click', () => { sound('button'); ui.instructions.hidden=true; show(ui.welcome); });
  $('#restart-button').addEventListener('click', () => { unlockAudio(); sound('button'); newCampaign(); }); $('#pause-button').addEventListener('click', () => { unlockAudio(); sound('button'); togglePause(); }); $('#sound-button').addEventListener('click', toggleSound); document.querySelectorAll('.restart-action').forEach(b => b.addEventListener('click', () => { unlockAudio(); sound('button'); newCampaign(); })); document.querySelectorAll('.menu-action').forEach(b => b.addEventListener('click', () => { sound('button'); returnToMenu(); })); $('#resume-button').addEventListener('click', () => { sound('button'); togglePause(); }); ui.next.addEventListener('click', () => { sound('button'); startLevel(); }); $('#boss-start-button').addEventListener('click', () => { unlockAudio(); sound('level'); startBoss(); });
  document.addEventListener('keydown', e => { const key=e.key.toLowerCase(); if(['arrowleft','arrowright',' ','a','d','p'].includes(key)) e.preventDefault(); if(key==='p') togglePause(); else if(key===' ') fire(); else keys.add(key); }); document.addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); window.addEventListener('blur', () => keys.clear());
  // Pointer events work for touchscreens and do not interfere with the keyboard controls.
  document.querySelectorAll('[data-touch-key]').forEach(button => {
    const key = button.dataset.touchKey === 'left' ? 'arrowleft' : 'arrowright';
    const release = event => { keys.delete(key); button.classList.remove('is-pressed'); if (event) event.preventDefault(); };
    button.addEventListener('pointerdown', event => { event.preventDefault(); unlockAudio(); keys.add(key); button.classList.add('is-pressed'); button.setPointerCapture?.(event.pointerId); });
    ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach(type => button.addEventListener(type, release));
  });
  const touchFire = $('#touch-fire');
  touchFire.addEventListener('pointerdown', event => { event.preventDefault(); unlockAudio(); touchFiring = true; touchFire.classList.add('is-pressed'); touchFire.setPointerCapture?.(event.pointerId); fire(); });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach(type => touchFire.addEventListener(type, event => { touchFiring = false; touchFire.classList.remove('is-pressed'); event.preventDefault(); }));
  $('#touch-pause').addEventListener('pointerdown', event => { event.preventDefault(); unlockAudio(); sound('button'); togglePause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state.running && !state.paused) togglePause(); });
  configureBoardForScreen();
  newCampaign(); state.running = false; hideAll(); show(ui.welcome); requestAnimationFrame(loop);
})();

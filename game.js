(() => {
  'use strict';

  // ===== CONSTANTS =====
  const CANVAS_W = 1080;
  const CANVAS_H = 580;
  const ROWS = 5;
  const COLS = 9;
  const GRID_X = 122;
  const GRID_Y = 50;
  const CELL_W = 94;
  const CELL_H = 98;
  const MATCH_DURATION = 180; // 3 minutes
  const SUDDEN_TIME = 45;     // last 45s = 1.5x economy

  const PLANT_DEFS = [
    { id: 'sunflower', name: 'Hướng Dương', icon: '🌻', cost: 50, cd: 4.5, hp: 90, key: 'Q', maxCol: 5 },
    { id: 'peashooter', name: 'Đậu Bắn', icon: '🌿', cost: 100, cd: 4.0, hp: 110, key: 'W', maxCol: 5 },
    { id: 'snowpea', name: 'Đậu Băng', icon: '❄️', cost: 150, cd: 5.5, hp: 110, key: 'E', maxCol: 5 },
    { id: 'wallnut', name: 'Hạt Dẻ Đá', icon: '🥔', cost: 50, cd: 7.5, hp: 460, key: 'R', maxCol: 5 },
    { id: 'cherry', name: 'Bom Anh Đào', icon: '🍒', cost: 150, cd: 12.0, hp: 999, key: 'T', maxCol: 6 }
  ];

  const ZOMBIE_DEFS = [
    { id: 'grave', name: 'Bia Mộ', icon: '🪦', cost: 50, cd: 6.5, hp: 165, speed: 0, dps: 0, key: '1', isGrave: true },
    { id: 'walker', name: 'Thường', icon: '🧟', cost: 50, cd: 1.8, hp: 135, speed: 24, dps: 18, key: '2' },
    { id: 'cone', name: 'Đội Nón', icon: '🚧', cost: 100, cd: 3.2, hp: 295, speed: 23, dps: 21, key: '3' },
    { id: 'sprinter', name: 'Chạy Nhanh', icon: '🏃', cost: 125, cd: 4.0, hp: 195, speed: 44, dps: 23, key: '4' },
    { id: 'garg', name: 'Khổng Lồ', icon: '👹', cost: 225, cd: 9.0, hp: 620, speed: 15, dps: 52, key: '5', isBoss: true }
  ];

  const PLANT_MAP = Object.fromEntries(PLANT_DEFS.map((d) => [d.id, d]));
  const ZOMBIE_MAP = Object.fromEntries(ZOMBIE_DEFS.map((d) => [d.id, d]));

  // ===== AUDIO SYNTH =====
  let audioCtx = null;
  let soundEnabled = true;

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSfx(type) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'shoot') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.08);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.start(t); osc.stop(t + 0.08);
    } else if (type === 'ice') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.11);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.start(t); osc.stop(t + 0.11);
    } else if (type === 'plant') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.09);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t); osc.stop(t + 0.1);
    } else if (type === 'sun') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.setValueAtTime(880, t + 0.06);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.start(t); osc.stop(t + 0.19);
    } else if (type === 'brain') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.setValueAtTime(520, t + 0.06);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.start(t); osc.stop(t + 0.18);
    } else if (type === 'boom') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.38);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.start(t); osc.stop(t + 0.4);
    } else if (type === 'mower') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(90, t);
      osc.frequency.linearRampToValueAtTime(175, t + 0.35);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.start(t); osc.stop(t + 0.38);
    } else if (type === 'spawn') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(120, t + 0.1);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t); osc.stop(t + 0.1);
    } else if (type === 'win') {
      [523, 659, 784, 1046].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, t + i * 0.1);
        g.gain.setValueAtTime(0.11, t + i * 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.28);
        o.start(t + i * 0.1); o.stop(t + i * 0.1 + 0.3);
      });
    } else if (type === 'err') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(150, t);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.start(t); osc.stop(t + 0.09);
    }
  }

  // ===== GAME & NETWORK STATE =====
  // mode: 'online-host' | 'online-guest' | 'local' | 'solo-plant' | 'solo-zombie'
  let mode = null;
  let myRole = 'both'; // 'plant' | 'zombie' | 'both'
  let running = false;
  let rafId = null;
  let lastFrameTime = 0;
  let animClock = 0;
  let syncTimer = 0;

  // Input selection
  let selectedPlant = 'peashooter';
  let shovelActive = false;
  let selectedZombie = 'walker';
  let zombieCursorRow = 2; // keyboard lane selector (0..4)
  let hoverCell = null;    // { row, col, x, y }

  // Network handles (PeerJS + BroadcastChannel)
  let peer = null;
  let conn = null;
  let roomCode = '';
  let bc = null;

  // Simulation state (authoritative on Host / Local / Solo)
  let sim = null;

  function createFreshSim() {
    return {
      timeLeft: MATCH_DURATION,
      over: false,
      winner: null, // 'plant' | 'zombie'
      winReason: '',
      sun: 150,
      brains: 125,
      skySunTimer: 3.5,
      brainOrbTimer: 6.5,
      nextId: 1,
      plants: [],      // { id, type, row, col, hp, maxHp, timer, recoil, hitFlash }
      zombies: [],     // { id, type, row, col, x, hp, maxHp, speed, dps, slowTimer, hitFlash, eating, graveTimer, phase }
      bullets: [],     // { id, row, x, y, speed, dmg, ice }
      orbs: [],        // { id, kind: 'sun'|'brain', x, y, targetY, life, value }
      particles: [],   // { x, y, vx, vy, r, color, life, maxLife }
      floats: [],      // { x, y, text, color, life }
      mowers: [0, 1, 2, 3, 4].map((row) => ({ row, active: true, running: false, x: GRID_X - 42 })),
      plantCd: {},
      zombieCd: {},
      shake: 0,
      stats: { plantsPlaced: 0, zombiesSpawned: 0, zombiesKilled: 0 },
      aiTimer: 1.5,
      suddenTriggered: false
    };
  }

  // ===== DOM =====
  const el = (id) => document.getElementById(id);
  const canvas = el('gameCanvas');
  const ctx = canvas.getContext('2d');

  function toast(msg, kind = 'info') {
    const wrap = el('toastWrap');
    const div = document.createElement('div');
    div.className = `toast ${kind === 'err' ? 'err' : kind === 'info' ? 'info' : ''}`;
    div.textContent = msg;
    wrap.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity 0.25s ease';
      setTimeout(() => div.remove(), 260);
    }, 3000);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // ===== NETWORKING (PeerJS P2P) =====
  function cleanupNetwork() {
    if (conn) {
      try { conn.close(); } catch {}
      conn = null;
    }
    if (peer) {
      try { peer.destroy(); } catch {}
      peer = null;
    }
    if (bc) {
      try { bc.close(); } catch {}
      bc = null;
    }
  }

  function randomRoomCode() {
    return 'PVZ' + String(Math.floor(1000 + Math.random() * 8999));
  }

  function peerIdFor(code) {
    return `viewcash-pvz-v1-${code.trim().toUpperCase()}`;
  }

  function sendNet(data) {
    if (conn && conn.open) {
      try { conn.send(data); } catch {}
    } else if (bc) {
      try { bc.postMessage(data); } catch {}
    }
  }

  function handleNetMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (mode === 'online-host') {
      if (msg.type === 'join') {
        el('hostStatusText').textContent = '✅ Đã kết nối phe Zombie! Đang vào trận...';
        toast('Người chơi phe Zombie đã vào phòng!', 'ok');
        if (!running) startGame('online-host');
      } else if (msg.type === 'cmd') {
        if (msg.cmd === 'spawnZombie') {
          trySpawnZombie(msg.kind, msg.row, msg.col, false);
        } else if (msg.cmd === 'collectOrb') {
          tryCollectOrbAt(msg.x, msg.y, 'zombie');
        } else if (msg.cmd === 'rematch') {
          restartMatch();
        }
      }
    } else if (mode === 'online-guest') {
      if (msg.type === 'start') {
        sim = msg.state || createFreshSim();
        enterGameScreen();
      } else if (msg.type === 'state') {
        const wasOver = sim?.over;
        sim = msg.state;
        updateHud();
        if (sim.over && !wasOver) {
          showResultModal();
        } else if (!sim.over && wasOver) {
          el('resultModal').hidden = true;
        }
      } else if (msg.type === 'sfx') {
        playSfx(msg.sound);
      }
    }
  }

  function createOnlineRoom() {
    cleanupNetwork();
    roomCode = randomRoomCode();
    mode = 'online-host';
    myRole = 'plant';

    el('roomCodeArea').hidden = false;
    el('hostRoomCode').textContent = roomCode;
    el('hostStatusText').textContent = 'Đang tạo phòng Online...';

    // BroadcastChannel allows 2-tab testing on same PC even without internet
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(peerIdFor(roomCode));
      bc.onmessage = (e) => handleNetMessage(e.data);
    }

    if (typeof window.Peer !== 'function') {
      el('hostStatusText').textContent = 'Không tải được PeerJS — hỗ trợ chơi 2 tab cùng máy bằng mã phòng này.';
      toast('Không tải được PeerJS CDN; vẫn có thể mở 2 tab cùng máy!', 'info');
      return;
    }

    peer = new window.Peer(peerIdFor(roomCode), { debug: 0 });
    peer.on('open', () => {
      el('hostStatusText').textContent = '✅ Sẵn sàng! Gửi mã phòng cho bạn bè (phe Zombie)...';
    });
    peer.on('connection', (c) => {
      conn = c;
      conn.on('open', () => {
        el('hostStatusText').textContent = '✅ Bạn bè đã kết nối! Đang bắt đầu...';
        if (!running) startGame('online-host');
      });
      conn.on('data', handleNetMessage);
      conn.on('close', () => {
        if (running) toast('Người chơi phe Zombie đã ngắt kết nối.', 'err');
      });
    });
    peer.on('error', (err) => {
      el('hostStatusText').textContent = `Lỗi kết nối (${err.type}). Bạn có thể thử tạo lại phòng.`;
      toast('Lỗi PeerJS: ' + err.type, 'err');
    });
  }

  function joinOnlineRoom() {
    const code = (el('joinCodeInput').value || '').trim().toUpperCase();
    if (code.length < 4) {
      toast('Vui lòng nhập mã phòng hợp lệ.', 'err');
      return;
    }
    cleanupNetwork();
    roomCode = code;
    mode = 'online-guest';
    myRole = 'zombie';
    el('guestStatusText').textContent = `Đang kết nối tới phòng ${code}...`;

    // First try BroadcastChannel (same machine 2 tabs)
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(peerIdFor(code));
      bc.onmessage = (e) => handleNetMessage(e.data);
      bc.postMessage({ type: 'join' });
    }

    if (typeof window.Peer !== 'function') {
      el('guestStatusText').textContent = 'Không tải được PeerJS (đang thử kết nối cùng máy qua 2 tab...).';
      return;
    }

    peer = new window.Peer({ debug: 0 });
    peer.on('open', () => {
      conn = peer.connect(peerIdFor(code), { reliable: true });
      conn.on('open', () => {
        el('guestStatusText').textContent = '✅ Đã kết nối! Chờ chủ phòng bắt đầu...';
        toast('Đã vào phòng phe Zombie!', 'ok');
      });
      conn.on('data', handleNetMessage);
      conn.on('close', () => {
        if (running) toast('Mất kết nối với chủ phòng (phe Cây).', 'err');
      });
      conn.on('error', () => {
        el('guestStatusText').textContent = 'Không tìm thấy phòng hoặc kết nối bị chặn.';
      });
    });
    peer.on('error', (err) => {
      el('guestStatusText').textContent = `Không thể kết nối phòng (${err.type}).`;
      toast('Không tìm thấy phòng ' + code, 'err');
    });
  }

  // ===== START / STOP / DECKS =====
  function startGame(newMode) {
    mode = newMode;
    if (mode === 'online-host' || mode === 'solo-plant') myRole = 'plant';
    else if (mode === 'online-guest' || mode === 'solo-zombie') myRole = 'zombie';
    else myRole = 'both';

    sim = createFreshSim();
    shovelActive = false;
    selectedPlant = 'peashooter';
    selectedZombie = 'walker';
    zombieCursorRow = 2;

    if (mode === 'online-host') {
      sendNet({ type: 'start', state: serializeState() });
    }
    enterGameScreen();
  }

  function restartMatch() {
    if (mode === 'online-guest') {
      sendNet({ type: 'cmd', cmd: 'rematch' });
      return;
    }
    sim = createFreshSim();
    el('resultModal').hidden = true;
    el('waveBanner').hidden = true;
    if (mode === 'online-host') {
      sendNet({ type: 'start', state: serializeState() });
    }
    playSfx('plant');
    renderDecks();
    updateHud();
  }

  function enterGameScreen() {
    ensureAudio();
    el('lobbyScreen').hidden = true;
    el('gameScreen').hidden = false;
    el('resultModal').hidden = true;
    el('waveBanner').hidden = true;

    const netPill = el('netStatusPill');
    if (mode === 'online-host') {
      netPill.textContent = `Online · ${roomCode}`;
      netPill.className = 'net-pill online';
      el('plantRoleChip').textContent = 'BẠN (Cây)';
      el('zombieRoleChip').textContent = 'Đối thủ (Zombie)';
      el('arenaHint').textContent = 'Click ô cỏ (cột 1–6) để trồng · Click Nắng rơi để thu nhanh!';
    } else if (mode === 'online-guest') {
      netPill.textContent = `Online · ${roomCode}`;
      netPill.className = 'net-pill online';
      el('plantRoleChip').textContent = 'Đối thủ (Cây)';
      el('zombieRoleChip').textContent = 'BẠN (Zombie)';
      el('arenaHint').textContent = 'Click cột 7–9 (hoặc phím 1–5 + ↑↓ + Enter) để thả Zombie & Bia Mộ!';
    } else if (mode === 'local') {
      netPill.textContent = '2P · 1 máy';
      netPill.className = 'net-pill';
      el('plantRoleChip').textContent = 'P1 (Chuột)';
      el('zombieRoleChip').textContent = 'P2 (1-5 + ↑↓ + Enter)';
      el('arenaHint').textContent = 'P1 Cây: Chuột/Q-T · P2 Zombie: 1-5 chọn quân, ↑↓ chọn hàng, Enter thả!';
    } else if (mode === 'solo-plant') {
      netPill.textContent = 'Đấu Máy';
      netPill.className = 'net-pill';
      el('plantRoleChip').textContent = 'BẠN (Cây)';
      el('zombieRoleChip').textContent = 'Máy (Zombie)';
      el('arenaHint').textContent = 'Trồng Hoa Hướng Dương lấy Nắng, giữ vườn vững trong 3 phút!';
    } else {
      netPill.textContent = 'Đấu Máy';
      netPill.className = 'net-pill';
      el('plantRoleChip').textContent = 'Máy (Cây)';
      el('zombieRoleChip').textContent = 'BẠN (Zombie)';
      el('arenaHint').textContent = 'Đặt Bia Mộ ở cột 7–9 để tăng Não, sau đó dồn Zombie xuyên 1 làn!';
    }

    renderDecks();
    updateHud();

    running = true;
    lastFrameTime = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function leaveGame() {
    running = false;
    cancelAnimationFrame(rafId);
    cleanupNetwork();
    el('gameScreen').hidden = true;
    el('lobbyScreen').hidden = false;
    el('resultModal').hidden = true;
    el('roomCodeArea').hidden = true;
    el('hostStatusText').textContent = '';
    el('guestStatusText').textContent = '';
  }

  function renderDecks() {
    const pDeck = el('plantDeck');
    const zDeck = el('zombieDeck');
    const div = el('deckDivider');

    const showPlant = myRole === 'plant' || myRole === 'both';
    const showZombie = myRole === 'zombie' || myRole === 'both';

    pDeck.hidden = !showPlant;
    zDeck.hidden = !showZombie;
    div.hidden = !(showPlant && showZombie);

    if (showPlant) {
      pDeck.innerHTML =
        PLANT_DEFS.map(
          (d) => `
          <button class="unit-card" type="button" data-plant="${d.id}" title="${d.name} (${d.cost} Nắng)">
            <span class="unit-key">${d.key}</span>
            <span class="unit-icon">${d.icon}</span>
            <span class="unit-name">${d.name}</span>
            <span class="unit-cost">${d.cost}☀️</span>
            <div class="cd-overlay" data-pcd="${d.id}" style="height:0%"></div>
          </button>`
        ).join('') +
        `<button class="unit-card shovel-card" type="button" data-shovel="1" title="Xẻng đào cây (hoàn 30% Nắng)">
          <span class="unit-key">X</span>
          <span class="unit-icon">🪏</span>
          <span class="unit-name">Xẻng</span>
          <span class="unit-cost">+30%</span>
        </button>`;
    }

    if (showZombie) {
      zDeck.innerHTML = ZOMBIE_DEFS.map(
        (d) => `
        <button class="unit-card zombie-card" type="button" data-zombie="${d.id}" title="${d.name} (${d.cost} Não)">
          <span class="unit-key">${d.key}</span>
          <span class="unit-icon">${d.icon}</span>
          <span class="unit-name">${d.name}</span>
          <span class="unit-cost">${d.cost}🧠</span>
          <div class="cd-overlay" data-zcd="${d.id}" style="height:0%"></div>
        </button>`
      ).join('');
    }
    updateHud();
  }

  function updateHud() {
    if (!sim) return;
    el('sunCount').textContent = Math.floor(sim.sun);
    el('brainCount').textContent = Math.floor(sim.brains);
    el('gameTimer').textContent = formatTime(sim.timeLeft);
    const urgent = sim.timeLeft <= SUDDEN_TIME;
    el('timerBox').classList.toggle('urgent', urgent);
    el('waveLabel').textContent = urgent ? 'ĐỢT CUỐI' : 'Còn lại';
    if (urgent && !sim.over) el('waveBanner').hidden = false;

    // Plant deck state
    document.querySelectorAll('[data-plant]').forEach((btn) => {
      const id = btn.dataset.plant;
      const def = PLANT_MAP[id];
      const cdLeft = sim.plantCd[id] || 0;
      btn.classList.toggle('selected', !shovelActive && selectedPlant === id);
      btn.classList.toggle('cant-afford', sim.sun < def.cost || cdLeft > 0);
      const ov = btn.querySelector(`[data-pcd="${id}"]`);
      if (ov) ov.style.height = `${Math.min(100, (cdLeft / def.cd) * 100)}%`;
    });
    const shv = document.querySelector('[data-shovel]');
    if (shv) shv.classList.toggle('selected', shovelActive);

    // Zombie deck state
    document.querySelectorAll('[data-zombie]').forEach((btn) => {
      const id = btn.dataset.zombie;
      const def = ZOMBIE_MAP[id];
      const cdLeft = sim.zombieCd[id] || 0;
      btn.classList.toggle('selected', selectedZombie === id);
      btn.classList.toggle('cant-afford', sim.brains < def.cost || cdLeft > 0);
      const ov = btn.querySelector(`[data-zcd="${id}"]`);
      if (ov) ov.style.height = `${Math.min(100, (cdLeft / def.cd) * 100)}%`;
    });
  }

  // ===== PARTICLES & FLOATING TEXT =====
  function spawnParticles(x, y, color, count = 10, speed = 110) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      sim.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        r: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function spawnFloat(x, y, text, color = '#fff') {
    sim.floats.push({ x, y, text, color, life: 0.9 });
  }

  // ===== ACTIONS =====
  function cellCenter(row, col) {
    return {
      x: GRID_X + col * CELL_W + CELL_W / 2,
      y: GRID_Y + row * CELL_H + CELL_H / 2
    };
  }

  function tryPlacePlant(type, row, col, isLocalUser = true) {
    if (!sim || sim.over) return false;
    const def = PLANT_MAP[type];
    if (!def) return false;
    if (row < 0 || row >= ROWS || col < 0 || col > def.maxCol) {
      if (isLocalUser) {
        toast(type === 'cherry' ? 'Bom Anh Đào đặt tối đa ở cột 7.' : 'Cây chỉ trồng được ở cột 1–6!', 'err');
        playSfx('err');
      }
      return false;
    }
    if ((sim.plantCd[type] || 0) > 0) {
      if (isLocalUser) playSfx('err');
      return false;
    }
    if (sim.sun < def.cost) {
      if (isLocalUser) { toast('Không đủ Nắng ☀️!', 'err'); playSfx('err'); }
      return false;
    }
    if (sim.plants.some((p) => p.row === row && p.col === col)) {
      if (isLocalUser) { toast('Ô này đã có cây rồi.', 'err'); playSfx('err'); }
      return false;
    }
    if (sim.zombies.some((z) => z.type === 'grave' && z.row === row && z.col === col)) {
      if (isLocalUser) { toast('Không thể trồng lên Bia Mộ!', 'err'); playSfx('err'); }
      return false;
    }

    sim.sun -= def.cost;
    sim.plantCd[type] = def.cd;
    sim.stats.plantsPlaced += 1;
    sim.plants.push({
      id: sim.nextId++,
      type,
      row,
      col,
      hp: def.hp,
      maxHp: def.hp,
      timer: type === 'sunflower' ? 4.5 : type === 'cherry' ? 0.75 : 0.8,
      recoil: 0,
      hitFlash: 0
    });
    const c = cellCenter(row, col);
    spawnParticles(c.x, c.y + 18, '#86efac', 8, 70);
    playSfx('plant');
    if (mode === 'online-host') sendNet({ type: 'sfx', sound: 'plant' });
    updateHud();
    return true;
  }

  function tryDigPlant(row, col) {
    const idx = sim.plants.findIndex((p) => p.row === row && p.col === col);
    if (idx === -1) return false;
    const p = sim.plants[idx];
    const refund = Math.round((PLANT_MAP[p.type].cost || 0) * 0.3);
    sim.plants.splice(idx, 1);
    sim.sun += refund;
    const c = cellCenter(row, col);
    spawnParticles(c.x, c.y + 12, '#a16207', 10, 80);
    spawnFloat(c.x, c.y - 10, `+${refund}☀️`, '#facc15');
    playSfx('plant');
    shovelActive = false;
    updateHud();
    return true;
  }

  function trySpawnZombie(type, row, col, isLocalUser = true) {
    if (!sim || sim.over) return false;
    const def = ZOMBIE_MAP[type];
    if (!def) return false;
    if (row < 0 || row >= ROWS) return false;

    const spawnCol = Math.max(6, Math.min(8, Number.isFinite(col) ? col : 8));
    if ((sim.zombieCd[type] || 0) > 0) {
      if (isLocalUser) playSfx('err');
      return false;
    }
    if (sim.brains < def.cost) {
      if (isLocalUser) { toast('Không đủ Não 🧠!', 'err'); playSfx('err'); }
      return false;
    }
    if (def.isGrave && sim.zombies.some((z) => z.type === 'grave' && z.row === row && z.col === spawnCol)) {
      if (isLocalUser) { toast('Ô này đã có Bia Mộ rồi.', 'err'); playSfx('err'); }
      return false;
    }

    sim.brains -= def.cost;
    sim.zombieCd[type] = def.cd;
    sim.stats.zombiesSpawned += 1;

    const spawnX = def.isGrave
      ? GRID_X + spawnCol * CELL_W + CELL_W / 2
      : Math.max(GRID_X + spawnCol * CELL_W + CELL_W * 0.65, GRID_X + 6 * CELL_W + 40);

    sim.zombies.push({
      id: sim.nextId++,
      type,
      row,
      col: spawnCol,
      x: spawnX,
      hp: def.hp,
      maxHp: def.hp,
      speed: def.speed,
      dps: def.dps,
      slowTimer: 0,
      hitFlash: 0,
      eating: false,
      graveTimer: 6.5,
      phase: Math.random() * Math.PI * 2
    });
    spawnParticles(spawnX, GRID_Y + row * CELL_H + 58, def.isGrave ? '#94a3b8' : '#c084fc', 8, 65);
    playSfx('spawn');
    if (mode === 'online-host') sendNet({ type: 'sfx', sound: 'spawn' });
    updateHud();
    return true;
  }

  function tryCollectOrbAt(x, y, actorRole) {
    if (!sim) return false;
    for (let i = sim.orbs.length - 1; i >= 0; i--) {
      const o = sim.orbs[i];
      const dx = x - o.x;
      const dy = y - o.y;
      if (dx * dx + dy * dy <= 34 * 34) {
        if (o.kind === 'sun' && (actorRole === 'plant' || actorRole === 'both')) {
          sim.sun += o.value;
          spawnFloat(o.x, o.y - 8, `+${o.value}☀️`, '#fef08a');
          playSfx('sun');
          sim.orbs.splice(i, 1);
          updateHud();
          return true;
        }
        if (o.kind === 'brain' && (actorRole === 'zombie' || actorRole === 'both')) {
          sim.brains += o.value;
          spawnFloat(o.x, o.y - 8, `+${o.value}🧠`, '#f5d0fe');
          playSfx('brain');
          sim.orbs.splice(i, 1);
          updateHud();
          return true;
        }
      }
    }
    return false;
  }

  function explodeCherry(plant) {
    const cx = GRID_X + plant.col * CELL_W + CELL_W / 2;
    const cy = GRID_Y + plant.row * CELL_H + CELL_H / 2;
    sim.shake = 12;
    spawnParticles(cx, cy, '#ef4444', 28, 220);
    spawnParticles(cx, cy, '#facc15', 18, 170);
    spawnFloat(cx, cy - 22, 'BÙM!!', '#fef08a');
    playSfx('boom');
    if (mode === 'online-host') sendNet({ type: 'sfx', sound: 'boom' });

    for (let i = sim.zombies.length - 1; i >= 0; i--) {
      const z = sim.zombies[i];
      const zCol = (z.x - GRID_X) / CELL_W;
      if (Math.abs(z.row - plant.row) <= 1 && Math.abs(zCol - (plant.col + 0.5)) <= 1.85) {
        z.hp -= 275;
        z.hitFlash = 0.25;
        if (z.hp <= 0) {
          spawnParticles(z.x, GRID_Y + z.row * CELL_H + 52, '#7e22ce', 12, 110);
          sim.zombies.splice(i, 1);
          sim.stats.zombiesKilled += 1;
        }
      }
    }
  }

  // ===== AI (SOLO MODE) =====
  function runAi(dt) {
    if (mode !== 'solo-plant' && mode !== 'solo-zombie') return;
    sim.aiTimer -= dt;
    if (sim.aiTimer > 0) return;

    if (mode === 'solo-plant') {
      // Zombie AI
      const graves = sim.zombies.filter((z) => z.type === 'grave').length;
      const rush = sim.timeLeft <= SUDDEN_TIME;
      sim.aiTimer = rush ? 1.1 : 2.1;

      if (graves < 2 && sim.brains >= 50 && Math.random() < 0.45) {
        const r = Math.floor(Math.random() * ROWS);
        const c = 7 + Math.floor(Math.random() * 2);
        trySpawnZombie('grave', r, c, false);
        return;
      }

      // Pick a lane (often pressure a lane with fewer shooters)
      const laneScores = [0, 1, 2, 3, 4].map((r) =>
        sim.plants.filter((p) => p.row === r && (p.type === 'peashooter' || p.type === 'snowpea')).length
      );
      const minDef = Math.min(...laneScores);
      const targetRow = Math.random() < 0.65
        ? laneScores.indexOf(minDef)
        : Math.floor(Math.random() * ROWS);

      if (sim.brains >= 225 && (rush || Math.random() < 0.35)) {
        trySpawnZombie('garg', targetRow, 8, false);
      } else if (sim.brains >= 125 && Math.random() < 0.42) {
        trySpawnZombie('sprinter', targetRow, 8, false);
      } else if (sim.brains >= 100 && Math.random() < 0.55) {
        trySpawnZombie('cone', targetRow, 8, false);
      } else if (sim.brains >= 50) {
        trySpawnZombie('walker', targetRow, 8, false);
      }
    } else if (mode === 'solo-zombie') {
      // Plant AI
      sim.aiTimer = 1.6;
      const sunflowers = sim.plants.filter((p) => p.type === 'sunflower').length;

      // Auto collect sun
      for (let i = sim.orbs.length - 1; i >= 0; i--) {
        if (sim.orbs[i].kind === 'sun' && sim.orbs[i].life < 6.5) {
          sim.sun += sim.orbs[i].value;
          sim.orbs.splice(i, 1);
        }
      }

      // Find threatened rows
      const rowThreats = [0, 1, 2, 3, 4].map((r) =>
        sim.zombies.filter((z) => z.row === r && z.type !== 'grave')
      );
      const hotRow = rowThreats.findIndex((arr) => arr.length >= 2 && arr.some((z) => z.x < GRID_X + 5.2 * CELL_W));
      if (hotRow !== -1 && sim.sun >= 150 && (sim.plantCd.cherry || 0) <= 0) {
        const z = rowThreats[hotRow][0];
        const col = Math.max(0, Math.min(5, Math.floor((z.x - GRID_X) / CELL_W)));
        if (tryPlacePlant('cherry', hotRow, col, false)) return;
      }

      // Build economy first
      if (sunflowers < 4 && sim.sun >= 50) {
        for (let r = 0; r < ROWS; r++) {
          if (!sim.plants.some((p) => p.row === r && p.col === 0)) {
            if (tryPlacePlant('sunflower', r, 0, false)) return;
          }
        }
      }

      // Defend lanes with active zombies
      for (let r = 0; r < ROWS; r++) {
        if (rowThreats[r].length > 0) {
          const shooters = sim.plants.filter((p) => p.row === r && (p.type === 'peashooter' || p.type === 'snowpea')).length;
          if (shooters < 2) {
            for (const col of [1, 2, 3]) {
              if (!sim.plants.some((p) => p.row === r && p.col === col)) {
                const pick = sim.sun >= 150 && Math.random() < 0.45 ? 'snowpea' : 'peashooter';
                if (tryPlacePlant(pick, r, col, false)) return;
              }
            }
          }
          const hasWall = sim.plants.some((p) => p.row === r && p.type === 'wallnut');
          if (!hasWall && sim.sun >= 50) {
            if (tryPlacePlant('wallnut', r, 4, false)) return;
          }
        }
      }

      // Idle shooter placement
      if (sim.sun >= 100) {
        const r = Math.floor(Math.random() * ROWS);
        for (const col of [1, 2]) {
          if (!sim.plants.some((p) => p.row === r && p.col === col)) {
            if (tryPlacePlant('peashooter', r, col, false)) return;
          }
        }
      }
    }
  }

  // ===== UPDATE SIMULATION =====
  function updateSim(dt) {
    if (!sim || sim.over) return;

    sim.timeLeft = Math.max(0, sim.timeLeft - dt);
    const econMult = sim.timeLeft <= SUDDEN_TIME ? 1.5 : 1.0;

    if (sim.timeLeft <= SUDDEN_TIME && !sim.suddenTriggered) {
      sim.suddenTriggered = true;
      toast('⚡ Đợt tấn công cuối! Nắng & Não tăng ×1.5!', 'info');
    }

    // Cooldowns
    Object.keys(sim.plantCd).forEach((k) => {
      sim.plantCd[k] = Math.max(0, sim.plantCd[k] - dt);
    });
    Object.keys(sim.zombieCd).forEach((k) => {
      sim.zombieCd[k] = Math.max(0, sim.zombieCd[k] - dt);
    });

    // Passive Brain income
    sim.brains = Math.min(999, sim.brains + 12.5 * econMult * dt);

    // Sky Sun drops
    sim.skySunTimer -= dt * econMult;
    if (sim.skySunTimer <= 0) {
      sim.skySunTimer = 5.6;
      const col = Math.floor(Math.random() * 6);
      const row = Math.floor(Math.random() * ROWS);
      sim.orbs.push({
        id: sim.nextId++,
        kind: 'sun',
        x: GRID_X + col * CELL_W + 25 + Math.random() * 44,
        y: 12,
        targetY: GRID_Y + row * CELL_H + 56,
        life: 8.5,
        value: 25
      });
    }

    // Bonus Brain orb drops on graveyard side
    sim.brainOrbTimer -= dt * econMult;
    if (sim.brainOrbTimer <= 0) {
      sim.brainOrbTimer = 7.5;
      const row = Math.floor(Math.random() * ROWS);
      sim.orbs.push({
        id: sim.nextId++,
        kind: 'brain',
        x: GRID_X + (6 + Math.random() * 2.6) * CELL_W,
        y: 16,
        targetY: GRID_Y + row * CELL_H + 56,
        life: 8.5,
        value: 25
      });
    }

    // Orbs fall & auto-collect before expiring
    for (let i = sim.orbs.length - 1; i >= 0; i--) {
      const o = sim.orbs[i];
      if (o.y < o.targetY) o.y = Math.min(o.targetY, o.y + 92 * dt);
      o.life -= dt;
      if (o.life <= 0) {
        if (o.kind === 'sun') sim.sun = Math.min(999, sim.sun + o.value);
        else sim.brains = Math.min(999, sim.brains + o.value);
        sim.orbs.splice(i, 1);
      }
    }

    // Update Plants
    for (let i = sim.plants.length - 1; i >= 0; i--) {
      const p = sim.plants[i];
      p.recoil = Math.max(0, p.recoil - dt * 5);
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      p.timer -= dt;

      if (p.type === 'sunflower' && p.timer <= 0) {
        p.timer = 7.2 / econMult;
        const c = cellCenter(p.row, p.col);
        sim.orbs.push({
          id: sim.nextId++,
          kind: 'sun',
          x: c.x + (Math.random() * 24 - 12),
          y: c.y - 26,
          targetY: c.y + 18,
          life: 8.0,
          value: 25
        });
      } else if (p.type === 'cherry' && p.timer <= 0) {
        sim.plants.splice(i, 1);
        explodeCherry(p);
      } else if ((p.type === 'peashooter' || p.type === 'snowpea') && p.timer <= 0) {
        const px = GRID_X + p.col * CELL_W + CELL_W / 2;
        const hasTarget = sim.zombies.some((z) => z.row === p.row && z.x > px - 10);
        if (hasTarget) {
          p.timer = p.type === 'snowpea' ? 1.45 : 1.32;
          p.recoil = 1;
          sim.bullets.push({
            id: sim.nextId++,
            row: p.row,
            x: px + 24,
            y: GRID_Y + p.row * CELL_H + 40,
            speed: 375,
            dmg: p.type === 'snowpea' ? 19 : 23,
            ice: p.type === 'snowpea'
          });
          playSfx(p.type === 'snowpea' ? 'ice' : 'shoot');
        } else {
          p.timer = 0.25;
        }
      }
    }

    // Update Bullets
    for (let i = sim.bullets.length - 1; i >= 0; i--) {
      const b = sim.bullets[i];
      b.x += b.speed * dt;
      if (b.x > CANVAS_W + 20) {
        sim.bullets.splice(i, 1);
        continue;
      }
      let hit = false;
      for (let j = sim.zombies.length - 1; j >= 0; j--) {
        const z = sim.zombies[j];
        if (z.row === b.row && Math.abs(z.x - b.x) < 28) {
          z.hp -= b.dmg;
          z.hitFlash = 0.14;
          if (b.ice && z.type !== 'grave') z.slowTimer = 3.0;
          spawnParticles(b.x, b.y, b.ice ? '#38bdf8' : '#86efac', 5, 70);
          hit = true;
          if (z.hp <= 0) {
            spawnParticles(z.x, GRID_Y + z.row * CELL_H + 54, z.type === 'grave' ? '#94a3b8' : '#a855f7', 12, 105);
            sim.zombies.splice(j, 1);
            sim.stats.zombiesKilled += 1;
          }
          break;
        }
      }
      if (hit) sim.bullets.splice(i, 1);
    }

    // Update Zombies
    for (let i = sim.zombies.length - 1; i >= 0; i--) {
      const z = sim.zombies[i];
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      z.phase += dt * (z.slowTimer > 0 ? 3.2 : 6.0);
      if (z.slowTimer > 0) z.slowTimer = Math.max(0, z.slowTimer - dt);

      if (z.type === 'grave') {
        z.graveTimer -= dt * econMult;
        if (z.graveTimer <= 0) {
          z.graveTimer = 7.8;
          sim.brains = Math.min(999, sim.brains + 12);
          spawnFloat(z.x, GRID_Y + z.row * CELL_H + 18, '+12🧠', '#e9d5ff');
        }
        continue;
      }

      // Check biting plant
      let target = null;
      for (const p of sim.plants) {
        if (p.row === z.row && p.type !== 'cherry') {
          const px = GRID_X + p.col * CELL_W + CELL_W / 2;
          if (z.x >= px - 12 && z.x <= px + 36) {
            target = p;
            break;
          }
        }
      }

      if (target) {
        z.eating = true;
        const slowFactor = z.slowTimer > 0 ? 0.55 : 1.0;
        target.hp -= z.dps * slowFactor * dt;
        target.hitFlash = 0.08;
        if (target.hp <= 0) {
          const idx = sim.plants.indexOf(target);
          if (idx !== -1) sim.plants.splice(idx, 1);
          spawnParticles(GRID_X + target.col * CELL_W + 47, GRID_Y + target.row * CELL_H + 54, '#22c55e', 10, 90);
        }
      } else {
        z.eating = false;
        const slowFactor = z.slowTimer > 0 ? 0.55 : 1.0;
        z.x -= z.speed * slowFactor * dt;
      }

      // Lawnmower or house breach check
      if (z.x <= GRID_X - 6) {
        const m = sim.mowers[z.row];
        if (m && m.active && !m.running) {
          m.running = true;
          playSfx('mower');
          if (mode === 'online-host') sendNet({ type: 'sfx', sound: 'mower' });
          toast(`🚜 Xe cắt cỏ hàng ${z.row + 1} xuất kích!`, 'info');
        } else if (z.x <= GRID_X - 58) {
          endGame('zombie', `Zombie đã tràn vào nhà ở hàng ${z.row + 1}!`);
          return;
        }
      }
    }

    // Update Lawnmowers
    sim.mowers.forEach((m) => {
      if (!m.running) return;
      m.x += 520 * dt;
      for (let i = sim.zombies.length - 1; i >= 0; i--) {
        const z = sim.zombies[i];
        if (z.row === m.row && z.type !== 'grave' && Math.abs(z.x - m.x) < 42) {
          spawnParticles(z.x, GRID_Y + z.row * CELL_H + 52, '#a855f7', 12, 130);
          sim.zombies.splice(i, 1);
          sim.stats.zombiesKilled += 1;
        }
      }
      if (m.x > CANVAS_W + 40) {
        m.running = false;
        m.active = false;
      }
    });

    // Particles & Floating texts
    for (let i = sim.particles.length - 1; i >= 0; i--) {
      const pt = sim.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 220 * dt;
      pt.life -= dt;
      if (pt.life <= 0) sim.particles.splice(i, 1);
    }
    for (let i = sim.floats.length - 1; i >= 0; i--) {
      const f = sim.floats[i];
      f.y -= 42 * dt;
      f.life -= dt;
      if (f.life <= 0) sim.floats.splice(i, 1);
    }
    sim.shake = Math.max(0, sim.shake - dt * 32);

    // AI
    runAi(dt);

    // Time up -> Plants win!
    if (sim.timeLeft <= 0) {
      endGame('plant', 'Khu vườn đã đứng vững suốt 3 phút!');
    }
  }

  function endGame(winner, reason) {
    sim.over = true;
    sim.winner = winner;
    sim.winReason = reason;
    playSfx('win');
    if (mode === 'online-host') {
      sendNet({ type: 'state', state: serializeState() });
      sendNet({ type: 'sfx', sound: 'win' });
    }
    showResultModal();
  }

  function showResultModal() {
    const isPlantWin = sim.winner === 'plant';
    el('resultEmoji').textContent = isPlantWin ? '🌻🏆' : '🧟👑';
    el('resultTitle').textContent = isPlantWin ? 'Phe Cây Chiến Thắng!' : 'Phe Zombie Chiến Thắng!';
    el('resultSub').textContent = sim.winReason || '';
    el('resultStats').innerHTML = `
      <div class="stat-chip"><strong>${sim.stats.plantsPlaced}</strong><span>Cây đã trồng</span></div>
      <div class="stat-chip"><strong>${sim.stats.zombiesSpawned}</strong><span>Zombie đã thả</span></div>
      <div class="stat-chip"><strong>${sim.stats.zombiesKilled}</strong><span>Đã tiêu diệt</span></div>
    `;
    el('resultModal').hidden = false;
  }

  function serializeState() {
    return {
      timeLeft: sim.timeLeft,
      over: sim.over,
      winner: sim.winner,
      winReason: sim.winReason,
      sun: Math.round(sim.sun),
      brains: Math.round(sim.brains),
      plants: sim.plants,
      zombies: sim.zombies,
      bullets: sim.bullets,
      orbs: sim.orbs,
      particles: sim.particles,
      floats: sim.floats,
      mowers: sim.mowers,
      plantCd: sim.plantCd,
      zombieCd: sim.zombieCd,
      shake: sim.shake,
      stats: sim.stats
    };
  }

  // ===== RENDERER =====
  function drawHpBar(x, y, w, ratio, color) {
    if (ratio >= 0.99) return;
    ctx.fillStyle = 'rgba(15,23,42,0.72)';
    ctx.fillRect(x - w / 2, y, w, 6);
    ctx.fillStyle = ratio > 0.45 ? color : '#ef4444';
    ctx.fillRect(x - w / 2 + 1, y + 1, Math.max(0, (w - 2) * Math.max(0, ratio)), 4);
  }

  function drawPlant(p) {
    const cx = GRID_X + p.col * CELL_W + CELL_W / 2;
    const cy = GRID_Y + p.row * CELL_H + CELL_H / 2 + 10;
    const bob = Math.sin(animClock * 4.5 + p.row + p.col) * 2.5;
    const flash = p.hitFlash > 0;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 28, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx - p.recoil * 5, cy + bob);

    if (p.type === 'sunflower') {
      // Stem & leaves
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.ellipse(-12, 18, 12, 6, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12, 18, 12, 6, 0.4, 0, Math.PI * 2); ctx.fill();
      // Petals
      ctx.fillStyle = flash ? '#fff' : '#facc15';
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 / 12) * i + animClock * 0.4;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 19, -8 + Math.sin(a) * 19, 8, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
      // Face
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.arc(0, -8, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-5, -11, 2.5, 0, Math.PI * 2); ctx.arc(5, -11, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -6, 6, 0.15, Math.PI - 0.15); ctx.stroke();
    } else if (p.type === 'peashooter' || p.type === 'snowpea') {
      const isIce = p.type === 'snowpea';
      ctx.strokeStyle = isIce ? '#0284c7' : '#15803d';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = isIce ? '#38bdf8' : '#22c55e';
      ctx.beginPath(); ctx.ellipse(-11, 22, 13, 6, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(11, 22, 13, 6, 0.35, 0, Math.PI * 2); ctx.fill();
      // Head
      ctx.fillStyle = flash ? '#fff' : (isIce ? '#7dd3fc' : '#4ade80');
      ctx.beginPath(); ctx.arc(-2, -10, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isIce ? '#0369a1' : '#15803d';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Snout
      ctx.fillStyle = flash ? '#fff' : (isIce ? '#38bdf8' : '#22c55e');
      ctx.beginPath(); ctx.roundRect(10, -18, 17, 15, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.ellipse(25, -10.5, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
      // Eye
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(4, -15, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(5, -16, 1.2, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'wallnut') {
      const dmg = p.hp / p.maxHp;
      ctx.fillStyle = flash ? '#fff' : '#b45309';
      ctx.beginPath(); ctx.ellipse(0, 2, 23, 27, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5; ctx.stroke();
      // Highlight
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.ellipse(-6, -4, 10, 14, -0.2, 0, Math.PI * 2); ctx.fill();
      // Eyes
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-8, -6, 5.5, 0, Math.PI * 2); ctx.arc(8, -6, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(-7, -5, 2.5, 0, Math.PI * 2); ctx.arc(9, -5, 2.5, 0, Math.PI * 2); ctx.fill();
      // Cracks when damaged
      if (dmg < 0.65) {
        ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(-4, -10); ctx.lineTo(-9, 0); ctx.stroke();
      }
      if (dmg < 0.35) {
        ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(2, 12); ctx.lineTo(9, 20); ctx.stroke();
      }
    } else if (p.type === 'cherry') {
      const pulse = 1 + Math.sin(animClock * 26) * 0.14;
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#15803d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-12, -2); ctx.quadraticCurveTo(-2, -28, 12, -2); ctx.stroke();
      [-12, 12].forEach((ox) => {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(ox, 8, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(ox - 5, 4, 3, 0, Math.PI * 2); ctx.arc(ox + 4, 4, 3, 0, Math.PI * 2); ctx.fill();
      });
    }

    ctx.restore();
    drawHpBar(cx, cy - 36, 48, p.hp / p.maxHp, '#22c55e');
  }

  function drawZombie(z) {
    const cy = GRID_Y + z.row * CELL_H + CELL_H / 2 + 12;
    const isSlow = z.slowTimer > 0;
    const flash = z.hitFlash > 0;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(z.x, cy + 28, z.type === 'garg' ? 30 : 21, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(z.x, cy);

    if (z.type === 'grave') {
      ctx.fillStyle = flash ? '#fff' : '#64748b';
      ctx.beginPath();
      ctx.roundRect(-22, -20, 44, 48, [22, 22, 4, 4]);
      ctx.fill();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#e9d5ff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIP', 0, 6);
      ctx.restore();
      drawHpBar(z.x, cy - 32, 44, z.hp / z.maxHp, '#c084fc');
      return;
    }

    const scale = z.type === 'garg' ? 1.28 : 1.0;
    const sway = Math.sin(z.phase) * 3;
    ctx.scale(scale, scale);
    ctx.translate(0, Math.abs(Math.sin(z.phase)) * -3);

    // Coat / torso
    ctx.fillStyle = flash ? '#fff' : (isSlow ? '#3b82f6' : (z.type === 'sprinter' ? '#be123c' : z.type === 'garg' ? '#312e81' : '#52525b'));
    ctx.beginPath(); ctx.roundRect(-13, -6, 26, 28, 7); ctx.fill();
    // Legs
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10 + sway * 0.6, 18, 8, 12);
    ctx.fillRect(2 - sway * 0.6, 18, 8, 12);
    // Arms reaching left
    ctx.fillStyle = flash ? '#fff' : (isSlow ? '#93c5fd' : '#84a98c');
    ctx.beginPath(); ctx.roundRect(-24, -2 + (z.eating ? sway : 0), 16, 7, 3); ctx.fill();

    // Head
    ctx.fillStyle = flash ? '#fff' : (isSlow ? '#93c5fd' : '#a3b18a');
    ctx.beginPath(); ctx.arc(-2, -18, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 2; ctx.stroke();

    // Eyes
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(-8, -20, 4.2, 0, Math.PI * 2); ctx.arc(2, -20, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-9, -20, 2, 0, Math.PI * 2); ctx.arc(1, -20, 1.8, 0, Math.PI * 2); ctx.fill();

    // Accessory
    if (z.type === 'cone') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(-14, -29); ctx.lineTo(10, -29); ctx.lineTo(-2, -52); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(-7, -38, 10, 4);
    } else if (z.type === 'sprinter') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-16, -29, 28, 6);
    } else if (z.type === 'garg') {
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-26, -38, 7, 50);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(-22.5, -38, 8, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
    drawHpBar(z.x, cy - (z.type === 'garg' ? 56 : 46), z.type === 'garg' ? 56 : 42, z.hp / z.maxHp, '#a855f7');
  }

  function draw() {
    if (!sim) return;
    ctx.save();
    if (sim.shake > 0) {
      ctx.translate((Math.random() - 0.5) * sim.shake, (Math.random() - 0.5) * sim.shake);
    }

    // Background grass base & top fence
    const topGrad = ctx.createLinearGradient(0, 0, 0, GRID_Y);
    topGrad.addColorStop(0, '#5c3a21');
    topGrad.addColorStop(1, '#3f2e1d');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, CANVAS_W, GRID_Y);

    // Fence posts
    ctx.fillStyle = '#855834';
    for (let x = 20; x < CANVAS_W; x += 64) {
      ctx.fillRect(x, 8, 20, 36);
    }

    // Left patio (house)
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(0, GRID_Y, GRID_X, ROWS * CELL_H);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(0, GRID_Y, 18, ROWS * CELL_H);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(GRID_X - 4, GRID_Y, 4, ROWS * CELL_H);

    // Right graveyard zone strip
    ctx.fillStyle = '#312e81';
    ctx.fillRect(GRID_X + COLS * CELL_W, GRID_Y, CANVAS_W - (GRID_X + COLS * CELL_W), ROWS * CELL_H);

    // Bottom border
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, GRID_Y + ROWS * CELL_H, CANVAS_W, CANVAS_H - (GRID_Y + ROWS * CELL_H));

    // Checkerboard 5x9 tiles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = GRID_X + c * CELL_W;
        const y = GRID_Y + r * CELL_H;
        const isZombieZone = c >= 6;
        if (isZombieZone) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#475569' : '#3b4758';
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#4ade80' : '#22c55e';
        }
        ctx.fillRect(x, y, CELL_W, CELL_H);
      }
    }

    // Divider line between Plant & Zombie sides
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(GRID_X + 6 * CELL_W, GRID_Y);
    ctx.lineTo(GRID_X + 6 * CELL_W, GRID_Y + ROWS * CELL_H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Keyboard row indicator for Zombie (Local 2P / Zombie role)
    if (myRole === 'both' || myRole === 'zombie') {
      const y = GRID_Y + zombieCursorRow * CELL_H;
      ctx.strokeStyle = 'rgba(192,132,252,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(GRID_X + 6 * CELL_W + 2, y + 2, 3 * CELL_W - 4, CELL_H - 4);
      ctx.fillStyle = 'rgba(91,33,182,0.8)';
      ctx.beginPath();
      ctx.roundRect(GRID_X + COLS * CELL_W + 8, y + CELL_H / 2 - 14, 96, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Hàng ${zombieCursorRow + 1} [Enter]`, GRID_X + COLS * CELL_W + 56, y + CELL_H / 2 + 4);
    }

    // Hover highlight
    if (hoverCell && !sim.over) {
      const { row, col } = hoverCell;
      if (row >= 0 && row < ROWS && col >= 0 && col < COLS) {
        const x = GRID_X + col * CELL_W;
        const y = GRID_Y + row * CELL_H;
        const isPlantSide = col <= 5 || (col === 6 && selectedPlant === 'cherry' && myRole !== 'zombie');
        const valid =
          (myRole === 'plant' && (shovelActive ? col <= 6 : isPlantSide)) ||
          (myRole === 'zombie' && col >= 6) ||
          (myRole === 'both');
        ctx.fillStyle = valid ? 'rgba(255,255,255,0.22)' : 'rgba(239,68,68,0.25)';
        ctx.fillRect(x, y, CELL_W, CELL_H);
        ctx.strokeStyle = valid ? '#fef08a' : '#ef4444';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
      }
    }

    // Lawnmowers
    sim.mowers.forEach((m) => {
      if (!m.active) return;
      const my = GRID_Y + m.row * CELL_H + CELL_H / 2 + 12;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.roundRect(m.x - 24, my - 14, 48, 26, 8); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(m.x - 14, my + 12, 9, 0, Math.PI * 2); ctx.arc(m.x + 14, my + 12, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(m.x - 10, my - 8, 20, 8);
    });

    // Plants
    sim.plants.forEach(drawPlant);

    // Zombies (sorted slightly by x for clean overlap)
    sim.zombies.slice().sort((a, b) => a.row - b.row || b.x - a.x).forEach(drawZombie);

    // Bullets
    sim.bullets.forEach((b) => {
      ctx.fillStyle = b.ice ? '#38bdf8' : '#22c55e';
      ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = b.ice ? '#0284c7' : '#14532d'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(b.x - 3, b.y - 3, 2.8, 0, Math.PI * 2); ctx.fill();
    });

    // Orbs (Sun & Brain)
    sim.orbs.forEach((o) => {
      const pulse = 1 + Math.sin(animClock * 7 + o.id) * 0.08;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.scale(pulse, pulse);
      if (o.kind === 'sun') {
        ctx.fillStyle = 'rgba(250,204,21,0.35)';
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('☀️', 0, 6);
      } else {
        ctx.fillStyle = 'rgba(192,132,252,0.38)';
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e9d5ff';
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🧠', 0, 6);
      }
      ctx.restore();
    });

    // Particles
    sim.particles.forEach((pt) => {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Floating texts
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Baloo 2", sans-serif';
    sim.floats.forEach((f) => {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    // Subtle zone tags on top wooden fence
    ctx.fillStyle = '#bbf7d0';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌻 KHU VỰC PHE CÂY (Cột 1–6)', GRID_X + 3 * CELL_W, 31);
    ctx.fillStyle = '#ddd6fe';
    ctx.fillText('🧟 PHE ZOMBIE (Cột 7–9)', GRID_X + 7.5 * CELL_W, 31);

    ctx.restore();
  }

  // ===== MAIN LOOP =====
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    animClock += dt;

    if (mode !== 'online-guest') {
      updateSim(dt);
      updateHud();
      if (mode === 'online-host') {
        syncTimer += dt;
        if (syncTimer >= 0.066) {
          syncTimer = 0;
          sendNet({ type: 'state', state: serializeState() });
        }
      }
    }

    draw();
    rafId = requestAnimationFrame(loop);
  }

  // ===== INPUT HANDLERS =====
  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  canvas.addEventListener('pointermove', (e) => {
    const pt = canvasPoint(e);
    const col = Math.floor((pt.x - GRID_X) / CELL_W);
    const row = Math.floor((pt.y - GRID_Y) / CELL_H);
    hoverCell = { row, col, x: pt.x, y: pt.y };
  });

  canvas.addEventListener('pointerleave', () => { hoverCell = null; });

  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    if (!sim || sim.over) return;
    const pt = canvasPoint(e);

    // Guest sends commands to Host
    if (mode === 'online-guest') {
      if (tryCollectOrbAt(pt.x, pt.y, 'zombie')) {
        sendNet({ type: 'cmd', cmd: 'collectOrb', x: pt.x, y: pt.y });
        return;
      }
      const col = Math.floor((pt.x - GRID_X) / CELL_W);
      const row = Math.floor((pt.y - GRID_Y) / CELL_H);
      if (row >= 0 && row < ROWS && col >= 6 && col < COLS) {
        sendNet({ type: 'cmd', cmd: 'spawnZombie', kind: selectedZombie, row, col });
      }
      return;
    }

    // First check collecting orbs
    if (tryCollectOrbAt(pt.x, pt.y, myRole)) return;

    const col = Math.floor((pt.x - GRID_X) / CELL_W);
    const row = Math.floor((pt.y - GRID_Y) / CELL_H);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;

    if (myRole === 'plant') {
      if (shovelActive) tryDigPlant(row, col);
      else tryPlacePlant(selectedPlant, row, col, true);
    } else if (myRole === 'zombie') {
      trySpawnZombie(selectedZombie, row, col, true);
    } else {
      // Local 2P: left side controls Plants, right side controls Zombies
      if (col <= 5 || (col === 6 && shovelActive) || (col === 6 && selectedPlant === 'cherry' && !ZOMBIE_MAP[selectedZombie]?.isGrave)) {
        if (shovelActive) tryDigPlant(row, col);
        else tryPlacePlant(selectedPlant, row, col, true);
      } else if (col >= 6) {
        trySpawnZombie(selectedZombie, row, col, true);
      }
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (!running || !sim || sim.over) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const k = e.key.toUpperCase();

    // Plant shortcuts
    if (myRole === 'plant' || myRole === 'both') {
      const pd = PLANT_DEFS.find((d) => d.key === k);
      if (pd) {
        shovelActive = false;
        selectedPlant = pd.id;
        updateHud();
        return;
      }
      if (k === 'X') {
        shovelActive = !shovelActive;
        updateHud();
        return;
      }
    }

    // Zombie shortcuts
    if (myRole === 'zombie' || myRole === 'both') {
      const zd = ZOMBIE_DEFS.find((d) => d.key === k);
      if (zd) {
        selectedZombie = zd.id;
        updateHud();
        return;
      }
      if (e.key === 'ArrowUp' || (myRole === 'zombie' && k === 'W')) {
        zombieCursorRow = (zombieCursorRow + ROWS - 1) % ROWS;
        e.preventDefault();
        return;
      }
      if (e.key === 'ArrowDown' || (myRole === 'zombie' && k === 'S')) {
        zombieCursorRow = (zombieCursorRow + 1) % ROWS;
        e.preventDefault();
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const col = selectedZombie === 'grave' ? 7 : 8;
        if (mode === 'online-guest') {
          sendNet({ type: 'cmd', cmd: 'spawnZombie', kind: selectedZombie, row: zombieCursorRow, col });
        } else {
          trySpawnZombie(selectedZombie, zombieCursorRow, col, true);
        }
      }
    }
  });

  // Deck clicks
  el('deckBar').addEventListener('click', (e) => {
    const pBtn = e.target.closest('[data-plant]');
    if (pBtn) {
      shovelActive = false;
      selectedPlant = pBtn.dataset.plant;
      updateHud();
      return;
    }
    if (e.target.closest('[data-shovel]')) {
      shovelActive = !shovelActive;
      updateHud();
      return;
    }
    const zBtn = e.target.closest('[data-zombie]');
    if (zBtn) {
      selectedZombie = zBtn.dataset.zombie;
      updateHud();
    }
  });

  // Lobby Tabs & Buttons
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.mode-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const key = tab.dataset.tab;
      el('tabOnline').hidden = key !== 'online';
      el('tabLocal').hidden = key !== 'local';
      el('tabSolo').hidden = key !== 'solo';
    });
  });

  el('createRoomBtn').addEventListener('click', createOnlineRoom);
  el('joinRoomBtn').addEventListener('click', joinOnlineRoom);
  el('copyRoomCodeBtn').addEventListener('click', () => {
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    toast(`Đã sao chép mã phòng ${roomCode}!`, 'ok');
  });
  el('copyRoomLinkBtn').addEventListener('click', () => {
    const base = location.href.split('#')[0].split('?')[0];
    const url = `${base}?room=${roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    toast('Đã sao chép link mời bạn bè!', 'ok');
  });

  el('startLocalBtn').addEventListener('click', () => startGame('local'));
  el('startSoloPlantBtn').addEventListener('click', () => startGame('solo-plant'));
  el('startSoloZombieBtn').addEventListener('click', () => startGame('solo-zombie'));

  el('soundToggleBtn').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    el('soundToggleBtn').textContent = soundEnabled ? '🔊' : '🔇';
  });
  el('leaveGameBtn').addEventListener('click', leaveGame);
  el('rematchBtn').addEventListener('click', restartMatch);
  el('backLobbyBtn').addEventListener('click', leaveGame);

  // Check ?room= auto-fill
  const params = new URLSearchParams(location.search);
  const autoRoom = params.get('room');
  if (autoRoom) {
    el('joinCodeInput').value = autoRoom.toUpperCase();
    toast(`Đã điền sẵn mã phòng ${autoRoom.toUpperCase()}. Bấm "Vào trận" để bắt đầu!`, 'info');
  }
})();

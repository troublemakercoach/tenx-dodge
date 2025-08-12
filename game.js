(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");

  // Logical size (we scale visually with CSS)
  const W = canvas.width;
  const H = canvas.height;

  // Game state
  let running = false;
  let paused = false;
  let last = 0;
  let score = 0;
  let lives = 3;
  let elapsed = 0;
  let spawnTimer = 0;
  let spawnEvery = 900; // ms, gets faster
  const player = { x: W/2, y: H - 60, w: 40, h: 40, speed: 270 };
  const enemies = [];
  const keys = { left:false, right:false };

  function reset() {
    running = true;
    paused = false;
    last = 0;
    score = 0;
    lives = 3;
    elapsed = 0;
    spawnTimer = 0;
    spawnEvery = 900;
    enemies.length = 0;
    player.x = W/2; player.y = H - 60;
  }

  // Input
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.code === 'Space') { e.preventDefault(); togglePause(); }
  });
  addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  startBtn.onclick = () => { reset(); };
  function togglePause() { if (running) paused = !paused; }
  pauseBtn.onclick = togglePause;

  function spawn() {
    // spawn enemy at random x, top, with downward speed and slight x drift
    const size = 18 + Math.random()*18;
    const speed = 120 + Math.random()* (80 + elapsed * 6);
    const color = `hsl(${Math.floor(Math.random()*360)},80%,60%)`;
    enemies.push({
      x: Math.random() * (W - size*2) + size,
      y: -size,
      r: size,
      vy: speed,
      vx: (Math.random() - .5) * (40 + elapsed * 2),
      color
    });
  }

  function AABB(px, py, pw, ph, cx, cy, cr) {
    // circle-rect collision
    const testX = Math.max(px, Math.min(cx, px+pw));
    const testY = Math.max(py, Math.min(cy, py+ph));
    const dx = cx - testX, dy = cy - testY;
    return (dx*dx + dy*dy) < (cr*cr);
  }

  function drawHUD() {
    ctx.fillStyle = "#e2f0ff";
    ctx.font = "16px Inter, system-ui, sans-serif";
    ctx.fillText(`Score: ${Math.floor(score)}`, 16, 26);
    ctx.fillText(`Lives: ${lives}`, W - 100, 26);
  }

  function drawSplash() {
    ctx.fillStyle = "#0b1020";
    ctx.fillRect(0,0,W,H);
    ctx.fillStyle = "#2e8bff";
    ctx.font = "bold 40px Inter, system-ui, sans-serif";
    ctx.fillText("10x Dodge", W/2 - 110, H/2 - 20);
    ctx.fillStyle = "#e2f0ff";
    ctx.font = "16px Inter, system-ui, sans-serif";
    ctx.fillText("Click Start/Reset to play", W/2 - 110, H/2 + 16);
    ctx.fillText("← → or A/D to move, Space to pause", W/2 - 160, H/2 + 40);
  }

  function drawGameOver() {
    ctx.fillStyle = "rgba(0,0,0,.5)";
    ctx.fillRect(0,0,W,H);
    ctx.fillStyle = "#ffcc00";
    ctx.font = "bold 40px Inter, system-ui, sans-serif";
    ctx.fillText("Game Over", W/2 - 120, H/2 - 10);
    ctx.fillStyle = "#e2f0ff";
    ctx.font = "18px Inter, system-ui, sans-serif";
    ctx.fillText(`Final score: ${Math.floor(score)}`, W/2 - 110, H/2 + 24);
    ctx.fillText("Click Start/Reset to try again", W/2 - 150, H/2 + 52);
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    if (!running) { drawSplash(); return; }
    if (paused) { drawHUD(); ctx.fillStyle="#ffffffaa"; ctx.fillRect(0,0,W,H); return; }

    if (!last) last = ts;
    const dt = (ts - last) / 1000; // seconds
    last = ts;
    elapsed += dt;
    score += dt * (20 + elapsed*3);

    // Difficulty ramp
    spawnTimer += dt*1000;
    if (spawnTimer > spawnEvery) {
      spawn();
      spawnTimer = 0;
      spawnEvery = Math.max(220, spawnEvery * 0.98); // faster spawns
    }

    // Update player
    const pxBefore = player.x;
    if (keys.left) player.x -= player.speed * dt;
    if (keys.right) player.x += player.speed * dt;
    player.x = Math.max(12, Math.min(W-12 - player.w, player.x));

    // Update enemies
    for (let i=enemies.length-1; i>=0; i--) {
      const e = enemies[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      // bounce off walls softly
      if (e.x < e.r) { e.x = e.r; e.vx *= -1; }
      if (e.x > W - e.r) { e.x = W - e.r; e.vx *= -1; }
      // remove if off-screen
      if (e.y - e.r > H + 60) enemies.splice(i,1);
      else if (AABB(player.x, player.y, player.w, player.h, e.x, e.y, e.r)) {
        enemies.splice(i,1);
        lives -= 1;
        if (lives <= 0) { running = false; return; }
      }
    }

    // Render
    ctx.clearRect(0,0,W,H);
    // background grid
    ctx.fillStyle = "#0b1020";
    ctx.fillRect(0,0,W,H);
    ctx.strokeStyle = "#101935";
    for (let x=0; x<W; x+=40) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
    for (let y=0; y<H; y+=40) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }

    // player
    ctx.fillStyle = "#2e8bff";
    ctx.fillRect(player.x, player.y, player.w, player.h);

    // enemies
    enemies.forEach(e => {
      ctx.beginPath();
      ctx.fillStyle = e.color;
      ctx.arc(e.x, e.y, e.r, 0, Math.PI*2);
      ctx.fill();
    });

    drawHUD();
  }
  requestAnimationFrame(loop);
})();
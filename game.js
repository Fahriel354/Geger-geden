// game.js - Pixel Clash: Arena Battle (Enhanced Edition)

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const mainMenu = document.getElementById('main-menu');
const gameOverMenu = document.getElementById('game-over-menu');
const winnerTitle = document.getElementById('winner-title');
const btnVsCpu = document.getElementById('btn-vs-cpu');
const btnVsPlayer = document.getElementById('btn-vs-player');
const btnRestart = document.getElementById('btn-restart');
const btnMenu = document.getElementById('btn-menu');

// Sound Effects (Web Audio API Synthesizer)
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function initAudio() {
    if (!audioCtx) audioCtx = new AudioContext();
}

function playSound(type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    if (type === 'hit') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.1);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
    } else if (type === 'ultimate') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.2);
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    } else if (type === 'heal') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.2);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
    }
}

// Game State
let isVsCPU = false;
let gameRunning = false;
let particles = [];
let items = [];
let keys = {};

// Arena Platforms
const platforms = [
    { x: 0, y: 380, w: 800, h: 70 },       // Tanah Utama
    { x: 150, y: 260, w: 180, h: 15 },     // Platform Kiri
    { x: 470, y: 260, w: 180, h: 15 },     // Platform Kanan
    { x: 310, y: 160, w: 180, h: 15 }      // Platform Tengah Atas
];

class Player {
    constructor(x, y, color, isCPU = false) {
        this.x = x;
        this.y = y;
        this.w = 40;
        this.h = 60;
        this.vx = 0;
        this.vy = 0;
        this.color = color;
        this.hp = 100;
        this.energy = 0; // Energi untuk Ultimate
        this.isGrounded = false;
        this.facing = 'right';
        this.isAttacking = false;
        this.attackCooldown = 0;
        this.isCPU = isCPU;
        this.hitStun = 0;
    }

    update() {
        if (this.hitStun > 0) this.hitStun--;

        // Gravitasi
        this.vy += 0.8;
        this.x += this.vx;
        this.y += this.vy;

        // Gesekan & Perlambatan
        this.vx *= 0.8;

        // Batas Papan/Platform Collisions
        this.isGrounded = false;
        for (let p of platforms) {
            if (this.x + this.w > p.x && this.x < p.x + p.w &&
                this.y + this.h >= p.y && this.y + this.h <= p.y + p.h + this.vy &&
                this.vy >= 0) {
                this.y = p.y - this.h;
                this.vy = 0;
                this.isGrounded = true;
            }
        }

        // Batas Layar
        if (this.x < 0) this.x = 0;
        if (this.x + this.w > canvas.width) this.x = canvas.width - this.w;

        // Cooldowns
        if (this.attackCooldown > 0) this.attackCooldown--;
        
        // Regenerasi Energi Pelan-Pelan
        if (this.energy < 100) this.energy += 0.1;
    }

    draw() {
        // Karakter (Pixel Art Simple Style)
        ctx.fillStyle = this.hitStun > 0 ? '#ffffff' : this.color;
        ctx.fillRect(this.x, this.y, this.w, this.h);

        // Mata
        ctx.fillStyle = '#fff';
        let eyeX = this.facing === 'right' ? this.x + 25 : this.x + 5;
        ctx.fillRect(eyeX, this.y + 10, 10, 10);

        // Hitbox Serangan Visual
        if (this.isAttacking) {
            ctx.fillStyle = 'rgba(255, 255, 0, 0.6)';
            let atkX = this.facing === 'right' ? this.x + this.w : this.x - 40;
            ctx.fillRect(atkX, this.y + 10, 40, 40);
        }
    }

    attack(target) {
        if (this.attackCooldown > 0) return;
        this.isAttacking = true;
        this.attackCooldown = 20;

        let atkX = this.facing === 'right' ? this.x + this.w : this.x - 40;
        let atkRange = { x: atkX, y: this.y + 10, w: 40, h: 40 };

        // Cek Hit
        if (checkCollision(atkRange, target)) {
            target.hp -= 8;
            target.vx = this.facing === 'right' ? 12 : -12; // Knockback
            target.vy = -5;
            target.hitStun = 10;
            this.energy = Math.min(100, this.energy + 15);
            createParticles(target.x + 20, target.y + 30, '#ef4444');
            playSound('hit');
        }

        setTimeout(() => this.isAttacking = false, 150);
    }

    useUltimate(target) {
        if (this.energy < 100) return;
        this.energy = 0;
        playSound('ultimate');

        // Mega Laser / Beam Attack
        let beamX = this.facing === 'right' ? this.x + this.w : 0;
        let beamW = this.facing === 'right' ? canvas.width - this.x : this.x;
        let beam = { x: beamX, y: this.y, w: beamW, h: this.h };

        createParticles(this.x + 20, this.y + 30, '#38bdf8', 30);

        if (checkCollision(beam, target)) {
            target.hp -= 30;
            target.vx = this.facing === 'right' ? 20 : -20;
            target.vy = -10;
            target.hitStun = 20;
            createParticles(target.x + 20, target.y + 30, '#f59e0b', 40);
        }
    }
}

let p1 = new Player(100, 200, '#3b82f6');
let p2 = new Player(660, 200, '#ef4444');

// Partikel Efek
function createParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            color,
            life: 20
        });
    }
}

// Spawner Power-up (Item Drop)
function spawnItem() {
    if (!gameRunning) return;
    if (items.length < 2 && Math.random() < 0.3) {
        items.push({
            x: 100 + Math.random() * 600,
            y: 0,
            type: Math.random() > 0.5 ? 'heal' : 'energy',
            w: 20, h: 20
        });
    }
}
setInterval(spawnItem, 7000);

function checkCollision(r1, r2) {
    return r1.x < r2.x + r2.w &&
           r1.x + r1.w > r2.x &&
           r1.y < r2.y + r2.h &&
           r1.y + r1.h > r2.y;
}

// AI Komputer
function updateCPU() {
    if (!p2.isCPU) return;

    // AI Follow P1
    if (p1.x < p2.x - 50) {
        p2.vx = -4;
        p2.facing = 'left';
    } else if (p1.x > p2.x + 50) {
        p2.vx = 4;
        p2.facing = 'right';
    }

    // AI Jump
    if (p1.y < p2.y - 20 && p2.isGrounded && Math.random() < 0.05) {
        p2.vy = -14;
    }

    // AI Attack
    let dist = Math.abs(p1.x - p2.x);
    if (dist < 60 && Math.abs(p1.y - p2.y) < 40) {
        if (p2.energy >= 100 && Math.random() < 0.5) {
            p2.useUltimate(p1);
        } else {
            p2.attack(p1);
        }
    }
}

// Controls
window.addEventListener('keydown', (e) => {
    initAudio();
    keys[e.code] = true;

    // P1 Ultimate: [G]
    if (e.code === 'KeyG') p1.useUltimate(p2);
    // P2 Ultimate: [L] / [Numpad0]
    if (e.code === 'KeyL' && !p2.isCPU) p2.useUltimate(p1);
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

function handleInput() {
    // Player 1
    if (keys['KeyA']) { p1.vx = -5; p1.facing = 'left'; }
    if (keys['KeyD']) { p1.vx = 5; p1.facing = 'right'; }
    if (keys['KeyW'] && p1.isGrounded) p1.vy = -14;
    if (keys['KeyF']) p1.attack(p2);

    // Player 2 (Human)
    if (!p2.isCPU) {
        if (keys['ArrowLeft']) { p2.vx = -5; p2.facing = 'left'; }
        if (keys['ArrowRight']) { p2.vx = 5; p2.facing = 'right'; }
        if (keys['ArrowUp'] && p2.isGrounded) p2.vy = -14;
        if (keys['Enter']) p2.attack(p1);
    }
}

// Game Loop
function gameLoop() {
    if (!gameRunning) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    handleInput();
    updateCPU();

    p1.update();
    p2.update();

    // Gambar Arena Platforms
    ctx.fillStyle = '#334155';
    platforms.forEach(p => ctx.fillRect(p.x, p.y, p.w, p.h));

    // Update & Gambar Items
    items.forEach((item, index) => {
        item.y += 3;
        // Collision tanah
        platforms.forEach(p => {
            if (checkCollision(item, p)) item.y = p.y - item.h;
        });

        ctx.fillStyle = item.type === 'heal' ? '#22c55e' : '#eab308';
        ctx.fillRect(item.x, item.y, item.w, item.h);

        // Ambil Item
        [p1, p2].forEach(p => {
            if (checkCollision(item, p)) {
                if (item.type === 'heal') p.hp = Math.min(100, p.hp + 25);
                if (item.type === 'energy') p.energy = Math.min(100, p.energy + 50);
                playSound('heal');
                items.splice(index, 1);
            }
        });
    });

    // Update Partikel
    particles.forEach((pt, index) => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life--;
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, 4, 4);
        if (pt.life <= 0) particles.splice(index, 1);
    });

    p1.draw();
    p2.draw();

    // Render Healthbar & Energy Bar UI
    drawUI();

    // Cek Game Over
    if (p1.hp <= 0 || p2.hp <= 0) {
        gameRunning = false;
        gameOverMenu.classList.remove('hidden');
        if (p1.hp <= 0 && p2.hp <= 0) winnerTitle.innerText = "SERI!";
        else if (p1.hp <= 0) winnerTitle.innerText = p2.isCPU ? "Computer Menang!" : "Pemain 2 Menang!";
        else winnerTitle.innerText = "Pemain 1 Menang!";
    }

    requestAnimationFrame(gameLoop);
}

function drawUI() {
    // P1 Health & Energy
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(20, 20, 200, 20);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(20, 20, Math.max(0, p1.hp * 2), 20);

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(20, 45, p1.energy * 2, 8);

    // P2 Health & Energy
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(580, 20, 200, 20);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(580, 20, Math.max(0, p2.hp * 2), 20);

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(580, 45, p2.energy * 2, 8);
}

function startGame(vsCPU) {
    p1 = new Player(100, 200, '#3b82f6');
    p2 = new Player(660, 200, '#ef4444', vsCPU);
    items = [];
    particles = [];
    gameRunning = true;
    mainMenu.classList.add('hidden');
    gameOverMenu.classList.add('hidden');
    requestAnimationFrame(gameLoop);
}

// Event Listeners Buttons
btnVsCpu.addEventListener('click', () => startGame(true));
btnVsPlayer.addEventListener('click', () => startGame(false));
btnRestart.addEventListener('click', () => startGame(p2.isCPU));
btnMenu.addEventListener('click', () => {
    gameOverMenu.classList.add('hidden');
    mainMenu.classList.remove('hidden');
});

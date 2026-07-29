const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const mainMenu = document.getElementById('main-menu');
const gameOverMenu = document.getElementById('game-over-menu');
const winnerTitle = document.getElementById('winner-title');
const subTitle = document.getElementById('sub-title');

// Game State
let mode = 'CPU'; // 'CPU' atau 'P2'
let level = 1;
let timer = 60;
let timerInterval = null;
let isGameOver = false;
let particles = [];
let hitEffects = [];

// Audio Synthesizer (Web Audio API)
const AudioFX = {
    ctx: null,
    init() {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    },
    playHit() {
        if (!this.ctx) return;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    },
    playJump() {
        if (!this.ctx) return;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(200, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, this.ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
    },
    playWin() {
        if (!this.ctx) return;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300, this.ctx.currentTime);
        osc.frequency.setValueAtTime(400, this.ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(500, this.ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.4);
    }
};

// Key Input Handler
const keys = {};
window.addEventListener('keydown', (e) => keys[e.code] = true);
window.addEventListener('keyup', (e) => keys[e.code] = false);

// Fighter Class
class Player {
    constructor(x, color, name, isCPU = false) {
        this.x = x;
        this.y = 300;
        this.width = 40;
        this.height = 70;
        this.color = color;
        this.name = name;
        this.vx = 0;
        this.vy = 0;
        this.isGrounded = false;
        this.hp = 100;
        this.isAttacking = false;
        this.attackCooldown = 0;
        this.isCPU = isCPU;
        this.direction = name === 'P1' ? 1 : -1;
    }

    draw() {
        // Bayangan Realistis
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(this.x + this.width / 2, 370, this.width / 1.5, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Karakter (Gradien Animasi)
        let grad = ctx.createLinearGradient(this.x, this.y, this.x + this.width, this.y + this.height);
        grad.addColorStop(0, this.color);
        grad.addColorStop(1, '#000');

        ctx.fillStyle = grad;
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // Mata Karakter
        ctx.fillStyle = '#fff';
        let eyeX = this.direction === 1 ? this.x + 25 : this.x + 8;
        ctx.fillRect(eyeX, this.y + 12, 8, 8);

        // Visual Serangan
        if (this.isAttacking) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.6)';
            let attackX = this.direction === 1 ? this.x + this.width : this.x - 30;
            ctx.fillRect(attackX, this.y + 20, 30, 20);
        }
    }

    update(opponent) {
        // Gravitasi & Pergerakan
        this.vy += 0.8;
        this.x += this.vx;
        this.y += this.vy;

        // Batas Tanah
        if (this.y + this.height >= 370) {
            this.y = 370 - this.height;
            this.vy = 0;
            this.isGrounded = true;
        }

        // Batas Layar
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > canvas.width) this.x = canvas.width - this.width;

        // Arah Hadap
        if (opponent) {
            this.direction = this.x < opponent.x ? 1 : -1;
        }

        if (this.attackCooldown > 0) this.attackCooldown--;

        // AI logic untuk CPU
        if (this.isCPU && opponent) {
            this.updateAI(opponent);
        }
    }

    jump() {
        if (this.isGrounded) {
            this.vy = -14;
            this.isGrounded = false;
            AudioFX.playJump();
        }
    }

    attack(opponent) {
        if (this.attackCooldown === 0) {
            this.isAttacking = true;
            this.attackCooldown = 25;
            AudioFX.playHit();

            // Cek Hitbox
            let attackX = this.direction === 1 ? this.x + this.width : this.x - 30;
            if (
                attackX < opponent.x + opponent.width &&
                attackX + 30 > opponent.x &&
                this.y < opponent.y + opponent.height &&
                this.y + this.height > opponent.y
            ) {
                let damage = 8 + level * 2;
                opponent.hp = Math.max(0, opponent.hp - damage);
                
                // Efek Hit Particle
                hitEffects.push({
                    x: opponent.x + opponent.width / 2,
                    y: opponent.y + 20,
                    radius: 20,
                    alpha: 1
                });
            }

            setTimeout(() => this.isAttacking = false, 150);
        }
    }

    updateAI(opponent) {
        let dist = opponent.x - this.x;
        let speed = 2.5 + level * 0.5;

        if (Math.abs(dist) > 40) {
            this.vx = dist > 0 ? speed : -speed;
        } else {
            this.vx = 0;
            if (Math.random() < 0.05 + (level * 0.02)) {
                this.attack(opponent);
            }
        }

        if (Math.random() < 0.01 && this.isGrounded) {
            this.jump();
        }
    }
}

// Inisialisasi Objek Game
let player1 = new Player(150, '#38bdf8', 'P1');
let player2 = new Player(600, '#f43f5e', 'P2');

// Efek Latar Belakang (Partikel Animasi)
for (let i = 0; i < 30; i++) {
    particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 3 + 1,
        speedY: Math.random() * 0.5 + 0.1
    });
}

function drawBackground() {
    // Gradien Langit Realistis
    let bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.7, '#1e1b4b');
    bgGrad.addColorStop(1, '#311042');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Partikel Animasi Latar
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    particles.forEach(p => {
        p.y -= p.speedY;
        if (p.y < 0) p.y = canvas.height;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });

    // Panggung / Lantai Arena
    let floorGrad = ctx.createLinearGradient(0, 370, 0, canvas.height);
    floorGrad.addColorStop(0, '#334155');
    floorGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 370, canvas.width, canvas.height - 370);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 370, canvas.width, 2);
}

function drawUI() {
    // Health Bar P1
    ctx.fillStyle = '#334155';
    ctx.fillRect(30, 30, 250, 20);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(30, 30, (player1.hp / 100) * 250, 20);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`P1 HP: ${player1.hp}`, 30, 22);

    // Health Bar P2
    ctx.fillStyle = '#334155';
    ctx.fillRect(520, 30, 250, 20);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(520 + (1 - player2.hp / 100) * 250, 30, (player2.hp / 100) * 250, 20);
    ctx.fillText(`${player2.name} HP: ${player2.hp}`, 520, 22);

    // Timer & Level Info
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${timer}`, canvas.width / 2, 45);

    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(mode === 'CPU' ? `Level ${level}` : 'VS Mode', canvas.width / 2, 65);
    ctx.textAlign = 'left';
}

function processInput() {
    // Player 1 Input
    player1.vx = 0;
    if (keys['KeyA']) player1.vx = -4;
    if (keys['KeyD']) player1.vx = 4;
    if (keys['KeyW']) player1.jump();
    if (keys['KeyF']) player1.attack(player2);

    // Player 2 Input (jika bukan CPU)
    if (!player2.isCPU) {
        player2.vx = 0;
        if (keys['ArrowLeft']) player2.vx = -4;
        if (keys['ArrowRight']) player2.vx = 4;
        if (keys['ArrowUp']) player2.jump();
        if (keys['Enter']) player2.attack(player1);
    }
}

function checkGameOver() {
    if (isGameOver) return;

    if (player1.hp <= 0 || player2.hp <= 0 || timer <= 0) {
        isGameOver = true;
        clearInterval(timerInterval);
        AudioFX.playWin();

        gameOverMenu.classList.remove('hidden');

        if (player1.hp > player2.hp) {
            winnerTitle.innerText = "Pemain 1 Menang!";
            if (mode === 'CPU') {
                level++;
                subTitle.innerText = `Siap untuk Level ${level}?`;
            } else {
                subTitle.innerText = "Luar biasa!";
            }
        } else if (player2.hp > player1.hp) {
            winnerTitle.innerText = `${player2.name} Menang!`;
            if (mode === 'CPU') level = 1; // Reset level jika kalah
            subTitle.innerText = "Jangan menyerah, coba lagi!";
        } else {
            winnerTitle.innerText = "Hasil Seri!";
            subTitle.innerText = "Kekuatan kalian seimbang!";
        }
    }
}

function drawHitEffects() {
    hitEffects.forEach((eff, index) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, eff.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 230, 0, ${eff.alpha})`;
        ctx.fill();
        ctx.restore();

        eff.radius += 2;
        eff.alpha -= 0.1;

        if (eff.alpha <= 0) hitEffects.splice(index, 1);
    });
}

function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground();

    if (!isGameOver) {
        processInput();
        player1.update(player2);
        player2.update(player1);
        checkGameOver();
    }

    player1.draw();
    player2.draw();
    drawHitEffects();
    drawUI();

    requestAnimationFrame(gameLoop);
}

function startGame(selectedMode) {
    AudioFX.init();
    mode = selectedMode;
    isGameOver = false;
    timer = 60;

    player1 = new Player(150, '#38bdf8', 'P1');
    player2 = new Player(600, '#f43f5e', mode === 'CPU' ? 'CPU' : 'P2', mode === 'CPU');

    mainMenu.classList.add('hidden');
    gameOverMenu.classList.add('hidden');

    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (timer > 0 && !isGameOver) timer--;
    }, 1000);
}

// Event Listeners UI
document.getElementById('btn-vs-cpu').addEventListener('click', () => {
    level = 1;
    startGame('CPU');
});
document.getElementById('btn-vs-player').addEventListener('click', () => {
    startGame('P2');
});
document.getElementById('btn-restart').addEventListener('click', () => {
    startGame(mode);
});
document.getElementById('btn-menu').addEventListener('click', () => {
    gameOverMenu.classList.add('hidden');
    mainMenu.classList.remove('hidden');
});

// Start loop visual awal
requestAnimationFrame(gameLoop);

// ==================================
// 風船描画・アニメーション (Canvas 2D)
// ==================================
const BalloonRenderer = (() => {
    let canvas, ctxC;
    let balloons = [];
    let animFrameId = null;
    let particles = [];
    const COLORS = [
        '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4',
        '#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#14b8a6',
        '#a855f7', '#6366f1', '#0ea5e9', '#84cc16', '#fb923c'
    ];

    // --- ユーティリティ: rAF 同期 wait
    function waitMs(ms) {
        return new Promise(resolve => {
            const start = performance.now();
            function tick(now) {
                if (now - start >= ms) resolve();
                else requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        });
    }

    function init(canvasEl) {
        canvas = canvasEl;
        if (!canvas) return;
        ctxC = canvas.getContext('2d');
        resize();
        window.addEventListener('resize', resize);
    }

    function cleanup() {
        stopAnimation();
        window.removeEventListener('resize', resize);
    }

    function resize() {
        if (!canvas) return;
        const rect = canvas.parentElement.getBoundingClientRect();
        // 高DPI対応
        canvas.width = Math.max(1, Math.floor(rect.width * window.devicePixelRatio));
        canvas.height = Math.max(1, Math.floor(rect.height * window.devicePixelRatio));
        canvas.style.width = rect.width + 'px';
        canvas.style.height = rect.height + 'px';
        if (ctxC && ctxC.setTransform) {
            ctxC.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
        }
        layoutBalloons();
    }

    function createBalloons(count) {
        balloons = [];
        for (let i = 0; i < count; i++) {
            balloons.push({
                id: i,
                alive: true,
                popping: false,
                popProgress: 0,
                popStartTime: null,
                color: COLORS[i % COLORS.length],
                offsetX: (Math.random() - 0.5) * 4,
                offsetY: (Math.random() - 0.5) * 4,
                phase: Math.random() * Math.PI * 2,
                x: 0, y: 0, w: 0, h: 0
            });
        }
        layoutBalloons();
        startAnimation();
    }

    function layoutBalloons() {
        if (!canvas || balloons.length === 0) return;
        const w = canvas.width / window.devicePixelRatio;
        const h = canvas.height / window.devicePixelRatio;
        const cols = 10;
        const rows = Math.ceil(balloons.length / cols);
        const cellW = w / (cols + 1);
        const cellH = h / (rows + 1);
        const bw = Math.min(cellW * 0.7, 28);
        const bh = bw * 1.25;

        balloons.forEach((b, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            b.x = cellW * (col + 1) + b.offsetX;
            b.y = cellH * (row + 0.8) + b.offsetY;
            b.w = bw;
            b.h = bh;
        });
    }

    function startAnimation() {
        if (animFrameId) cancelAnimationFrame(animFrameId);
        const loop = (time) => {
            draw(time);
            animFrameId = requestAnimationFrame(loop);
        };
        animFrameId = requestAnimationFrame(loop);
    }

    function stopAnimation() {
        if (animFrameId) { cancelAnimationFrame(animFrameId); animFrameId = null; }
    }

    // --- 風船描画
    function drawBalloon(x, y, w, h, color, alpha = 1) {
        if (!ctxC) return;
        ctxC.save();
        ctxC.globalAlpha = alpha;

        ctxC.beginPath();
        ctxC.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctxC.fillStyle = color;
        ctxC.fill();

        // ハイライト
        ctxC.beginPath();
        ctxC.ellipse(x - w * 0.15, y - h * 0.2, w * 0.12, h * 0.08, 0, 0, Math.PI * 2);
        ctxC.fillStyle = 'rgba(255,255,255,0.65)';
        ctxC.fill();

        // ひも
        ctxC.beginPath();
        ctxC.moveTo(x, y + h * 0.5);
        ctxC.lineTo(x, y + h * 0.5 + 6);
        ctxC.strokeStyle = 'rgba(255,255,255,0.3)';
        ctxC.lineWidth = 1;
        ctxC.stroke();

        ctxC.restore();
    }

    // --- ポップ描画（改善：popStartTime は null チェック）
    function drawPoppingBalloon(b, time) {
        if (b.popStartTime == null) b.popStartTime = time;
        b.popProgress = Math.min(1, (time - b.popStartTime) / 300); // 300ms

        if (b.popProgress >= 1) {
            b.popping = false;
            b.alive = false;
            b.popStartTime = null;
            b.popProgress = 0;
            return;
        }

        const scale = 1 + b.popProgress * 1.5;
        const alpha = 1 - b.popProgress;
        drawBalloon(b.x, b.y, b.w * scale, b.h * scale, b.color, alpha);
    }

    // --- パーティクル（発生上限を導入）
    function spawnParticles(x, y, color) {
        const MAX_PARTICLES = 1200;
        if (particles.length > MAX_PARTICLES) {
            particles.splice(0, particles.length - MAX_PARTICLES);
        }

        const baseColor = (color && color.startsWith && color.startsWith('#')) ? hexToRgb(color) : (color || 'rgb(255,255,255)');
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 / 8) * i + Math.random() * 0.5;
            particles.push({
                x, y,
                vx: Math.cos(angle) * (2 + Math.random() * 3),
                vy: Math.sin(angle) * (2 + Math.random() * 3) - 2,
                size: 2 + Math.random() * 3,
                color: baseColor,
                life: 1
            });
        }
    }

    function hexToRgb(hex) {
        if (!hex) return 'rgb(255,255,255)';
        if (hex.length === 4) {
            const r = hex[1];
            const g = hex[2];
            const b = hex[3];
            hex = `#${r}${r}${g}${g}${b}${b}`;
        }
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgb(${r},${g},${b})`;
    }

    // --- パーティクル更新と描画
    function updateAndDrawParticles() {
        if (!ctxC) return;
        particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.15;
            p.life -= 0.02;
        });

        particles = particles.filter(p => p.life > 0);

        particles.forEach(p => {
            const alpha = Math.max(0, p.life);
            // base is "rgb(r,g,b)" -> convert to rgba
            const rgba = p.color.replace('rgb(', 'rgba(').replace(')', `,${alpha})`);
            ctxC.save();
            ctxC.globalAlpha = 1;
            ctxC.fillStyle = rgba;
            ctxC.beginPath();
            ctxC.arc(p.x, p.y, Math.max(1, p.size), 0, Math.PI * 2);
            ctxC.fill();
            ctxC.restore();
        });
    }

    // --- 指定数の風船をランダム順にポップ（rAFベースで安定）
    async function popBalloons(count, onEachPop) {
        const alive = balloons.filter(b => b.alive);
        // シャッフル（Fisher-Yates）
        for (let i = alive.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [alive[i], alive[j]] = [alive[j], alive[i]];
        }
        const toPop = alive.slice(0, Math.min(count, alive.length));
        if (toPop.length === 0) return;

        const delay = Math.max(30, Math.min(200, Math.floor(2000 / toPop.length)));

        for (let idx = 0; idx < toPop.length; idx++) {
            const b = toPop[idx];
            b.popping = true;
            b.popProgress = 0;
            b.popStartTime = null;
            spawnParticles(b.x, b.y, b.color);
            try { SoundManager.playPop(); } catch (e) { }
            if (onEachPop) onEachPop(toPop.length - idx - 1);
            await waitMs(delay);
        }
    }

    function addBalloons(count) {
        const currentAlive = balloons.filter(b => b.alive).length;
        const maxAdd = Math.min(count, 100 - currentAlive);
        if (maxAdd <= 0) return currentAlive;
        const dead = balloons.filter(b => !b.alive && !b.popping);
        let revived = 0;
        for (let i = 0; i < Math.min(maxAdd, dead.length); i++) {
            dead[i].alive = true;
            revived++;
        }
        const remaining = maxAdd - revived;
        for (let i = 0; i < remaining; i++) {
            balloons.push({
                id: balloons.length,
                alive: true,
                popping: false,
                popProgress: 0,
                popStartTime: null,
                color: COLORS[(balloons.length) % COLORS.length],
                offsetX: (Math.random() - 0.5) * 4,
                offsetY: (Math.random() - 0.5) * 4,
                phase: Math.random() * Math.PI * 2,
                x: 0, y: 0, w: 0, h: 0
            });
        }
        layoutBalloons();
        return currentAlive + maxAdd;
    }

    function getAliveCount() {
        return balloons.filter(b => b.alive).length;
    }

    // --- メイン描画ループ
    function draw(time) {
        if (!ctxC || !canvas) return;
        const w = canvas.width / window.devicePixelRatio;
        const h = canvas.height / window.devicePixelRatio;
        ctxC.clearRect(0, 0, w, h);

        // 風船
        balloons.forEach(b => {
            if (!b.alive && !b.popping) return;
            if (b.popping) {
                drawPoppingBalloon(b, time);
                return;
            }
            const floatY = Math.sin(time * 0.001 + b.phase) * 2;
            const floatX = Math.cos(time * 0.0007 + b.phase) * 1;
            drawBalloon(b.x + floatX, b.y + floatY, b.w, b.h, b.color, 1);
        });

        updateAndDrawParticles();
    }

    // --- モジュール公開
    return {
        init,
        cleanup,
        createBalloons,
        popBalloons,
        addBalloons,
        getAliveCount,
        stopAnimation,
        resize
    };
})();
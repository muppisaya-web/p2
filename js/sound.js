// ==================================
// サウンド管理 (Web Audio API)
// ==================================
const SoundManager = (() => {
    let ctx = null;
    let muted = false;
    let initialized = false;

    function init() {
        if (initialized) return;
        try {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            initialized = true;
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    function ensureContext() {
        if (!ctx) init();
        if (ctx && ctx.state === 'suspended') ctx.resume();
    }

    function isMuted() { return muted; }
    function toggleMute() {
        muted = !muted;
        return muted;
    }

    // ポップ音
    function playPop() {
        if (muted || !ctx) return;
        ensureContext();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const noise = ctx.createBufferSource();
        const noiseGain = ctx.createGain();

        // ノイズバースト
        const bufferSize = ctx.sampleRate * 0.08;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.6;
        noise.buffer = buffer;
        noiseGain.gain.setValueAtTime(0.3, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        noise.connect(noiseGain).connect(ctx.destination);

        // トーン
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800 + Math.random() * 400, now);
        osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain).connect(ctx.destination);

        noise.start(now);
        osc.start(now);
        osc.stop(now + 0.12);
    }

    // カウントダウンのティック音
    function playTick() {
        if (muted || !ctx) return;
        ensureContext();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
    }

    // 正解発表のドラムロール風
    function playDrumroll(duration = 2) {
        if (muted || !ctx) return;
        ensureContext();
        const now = ctx.currentTime;
        const count = Math.floor(duration * 12); // 軽量化：20→12/秒
        for (let i = 0; i < count; i++) {
            const t = now + (i / count) * duration;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(200 + (i / count) * 400, t);
            const vol = 0.02 + (i / count) * 0.06;
            gain.gain.setValueAtTime(vol, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
            osc.connect(gain).connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.05);
            // 停止後に切断
            osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch (e) { } };
        }
    }

    // 正解時チャイム
    function playCorrect() {
        if (muted || !ctx) return;
        ensureContext();
        const now = ctx.currentTime;
        const notes = [523, 659, 784];
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.15);
            gain.gain.setValueAtTime(0.12, now + i * 0.15);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.4);
            osc.connect(gain).connect(ctx.destination);
            osc.start(now + i * 0.15);
            osc.stop(now + i * 0.15 + 0.5);
        });
    }

    // パーフェクトファンファーレ
    function playPerfect() {
        if (muted || !ctx) return;
        ensureContext();
        const now = ctx.currentTime;
        const notes = [523, 659, 784, 1047];
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, now + i * 0.12);
            gain.gain.setValueAtTime(0.08, now + i * 0.12);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.5);
            osc.connect(gain).connect(ctx.destination);
            osc.start(now + i * 0.12);
            osc.stop(now + i * 0.12 + 0.6);
        });
    }

    // ゲームオーバー音
    function playGameOver() {
        if (muted || !ctx) return;
        ensureContext();
        const now = ctx.currentTime;
        const notes = [400, 350, 300, 200];
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now + i * 0.3);
            gain.gain.setValueAtTime(0.08, now + i * 0.3);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.3 + 0.5);
            osc.connect(gain).connect(ctx.destination);
            osc.start(now + i * 0.3);
            osc.stop(now + i * 0.3 + 0.6);
        });
    }

    // シンキングタイムBGM
    let bgmInterval = null;
    let bgmOscs = [];

    function startBGM() {
        if (muted || !ctx) return;
        ensureContext();
        stopBGM();
        let step = 0;
        const pattern = [262, 294, 330, 294, 262, 330, 349, 330];
        bgmInterval = setInterval(() => {
            if (muted || !ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(pattern[step % pattern.length], now);
            gain.gain.setValueAtTime(0.04, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
            osc.connect(gain).connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.45);
            // メモリリーク防止
            osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch (e) { } };
            step++;
        }, 500);
    }

    function stopBGM() {
        if (bgmInterval) { clearInterval(bgmInterval); bgmInterval = null; }
    }

    // クリア時のファンファーレ
    function playClear() {
        if (muted || !ctx) return;
        ensureContext();
        const now = ctx.currentTime;
        const melody = [523, 587, 659, 784, 659, 784, 1047];
        melody.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, now + i * 0.15);
            gain.gain.setValueAtTime(0.06, now + i * 0.15);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.4);
            osc.connect(gain).connect(ctx.destination);
            osc.start(now + i * 0.15);
            osc.stop(now + i * 0.15 + 0.5);
        });
    }

    return {
        init, ensureContext, isMuted, toggleMute,
        playPop, playTick, playDrumroll, playCorrect,
        playPerfect, playGameOver, startBGM, stopBGM, playClear
    };
})();

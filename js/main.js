// ==================================
// メインゲームロジック
// ==================================
const Game = (() => {
    const TOTAL_ROUNDS = 5;
    const INITIAL_BALLOONS = 100;
    const PERFECT_BONUS = 10;

    let state = {
        round: 0,
        remaining: INITIAL_BALLOONS,
        questions: [],
        currentQuestion: null,
        roundResults: [],
        isPlaying: false
    };

    // ハイスコアをlocalStorageで管理
    function getHighScores() {
        try {
            const data = localStorage.getItem('percentBalloon_highScores');
            return data ? JSON.parse(data) : { bestRemaining: 0, bestAvgError: 999, gamesPlayed: 0 };
        } catch { return { bestRemaining: 0, bestAvgError: 999, gamesPlayed: 0 }; }
    }

    function saveHighScore(remaining, avgError) {
        const scores = getHighScores();
        scores.gamesPlayed++;
        if (remaining > scores.bestRemaining) scores.bestRemaining = remaining;
        if (avgError < scores.bestAvgError) scores.bestAvgError = Math.round(avgError * 10) / 10;
        try { localStorage.setItem('percentBalloon_highScores', JSON.stringify(scores)); } catch { }
        return scores;
    }

    function init() {
        UI.cacheElements();
        UI.syncSlider();
        BalloonRenderer.init(document.getElementById('balloon-canvas'));

        // イベント登録
        UI.els.startBtn.addEventListener('click', startGame);
        UI.els.retryBtn.addEventListener('click', startGame);
        UI.els.submitBtn.addEventListener('click', submitAnswer);

        // サウンドトグル
        const toggleSound = () => {
            SoundManager.init();
            const muted = SoundManager.toggleMute();
            UI.updateSoundIcons(muted);
        };
        UI.els.soundToggleTitle.addEventListener('click', toggleSound);
        UI.els.soundToggleGame.addEventListener('click', toggleSound);

        // 初期タッチでAudioContext起動
        document.addEventListener('click', () => SoundManager.init(), { once: true });
        document.addEventListener('touchstart', () => SoundManager.init(), { once: true });

        // Enterキーで回答
        UI.els.answerInput.addEventListener('keydown', e => {
            if (e.key === 'Enter' && !UI.els.submitBtn.disabled) submitAnswer();
        });

        // シェアボタン
        if (UI.els.shareBtn) {
            UI.els.shareBtn.addEventListener('click', shareResult);
        }

        // ハイスコア表示
        UI.showHighScores(getHighScores());

        UI.showScreen('title-screen');
    }

    function shuffleArray(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function startGame() {
        SoundManager.init();
        state.round = 0;
        state.remaining = INITIAL_BALLOONS;
        state.roundResults = [];
        state.isPlaying = true;

        // 問題シャッフル・5問選択
        state.questions = shuffleArray(QUESTIONS).slice(0, TOTAL_ROUNDS);

        BalloonRenderer.createBalloons(INITIAL_BALLOONS);
        UI.setBalloonCount(INITIAL_BALLOONS, false);
        UI.showScreen('game-screen');
        UI.showAnswerArea(true);

        nextRound();
    }

    function nextRound() {
        if (state.round >= TOTAL_ROUNDS || state.remaining <= 0) {
            endGame();
            return;
        }

        state.currentQuestion = state.questions[state.round];
        state.round++;

        UI.setRound(state.round);
        UI.showQuestion(state.currentQuestion);
        UI.resetInput();
        UI.setSubmitEnabled(true);
        UI.showAnswerArea(true);

        SoundManager.startBGM();
    }

    async function submitAnswer() {
        if (!state.isPlaying) return;
        UI.setSubmitEnabled(false);
        SoundManager.stopBGM();

        const guess = UI.getGuess();
        const answer = state.currentQuestion.answer;
        const diff = Math.abs(guess - answer);

        UI.showAnswerArea(false);

        // 段階的な正解発表
        await UI.revealSequence(guess, answer, diff);

        if (diff === 0) {
            // パーフェクト！
            await UI.showPerfect();
            BalloonRenderer.addBalloons(PERFECT_BONUS);
            state.remaining = Math.min(100, state.remaining + PERFECT_BONUS);
            UI.setBalloonCount(state.remaining, false);
        } else {
            // 風船ポップ（リアルタイムカウント更新）
            const popped = Math.min(diff, state.remaining);
            let displayRemaining = state.remaining;
            await BalloonRenderer.popBalloons(popped, () => {
                displayRemaining--;
                UI.setBalloonCount(Math.max(0, displayRemaining), true);
            });
            state.remaining = Math.max(0, state.remaining - diff);
            UI.setBalloonCount(state.remaining, true);
        }

        // ラウンド結果を記録
        state.roundResults.push({
            question: state.currentQuestion.question,
            guess,
            answer,
            diff
        });

        // ゲームオーバーチェック
        if (state.remaining <= 0) {
            await new Promise(r => setTimeout(r, 800));
            await UI.showGameOver();
            endGame();
            return;
        }

        // 次のラウンドへ
        await new Promise(r => setTimeout(r, 1000));
        nextRound();
    }

    function endGame() {
        state.isPlaying = false;
        SoundManager.stopBGM();
        BalloonRenderer.stopAnimation();

        const cleared = state.remaining > 0;
        // 平均誤差を計算
        const totalError = state.roundResults.reduce((s, r) => s + r.diff, 0);
        const avgError = state.roundResults.length > 0 ? totalError / state.roundResults.length : 0;

        // ハイスコア保存
        const scores = saveHighScore(state.remaining, avgError);

        UI.showResult(cleared, state.remaining, state.roundResults, avgError, scores);
    }

    function shareResult() {
        const cleared = state.remaining > 0;
        const totalError = state.roundResults.reduce((s, r) => s + r.diff, 0);
        const avgError = state.roundResults.length > 0 ? (totalError / state.roundResults.length).toFixed(1) : '0';
        const emoji = cleared ? '🎉' : '💥';
        const text = `${emoji} パーセントバルーン ${emoji}\n残り風船: ${state.remaining}個\n平均誤差: ${avgError}%\n${state.roundResults.map((r, i) => `Q${i + 1}: 予想${r.guess}% → 正解${r.answer}% (誤差${r.diff})`).join('\n')}\n\n#パーセントバルーン`;
        const url = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    }

    return { init };
})();

// DOM読み込み完了後に初期化
document.addEventListener('DOMContentLoaded', () => Game.init());

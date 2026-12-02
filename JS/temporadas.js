/* =========================================================
   ITALIA TPS FOOTBALL — JS/temporadas.js
   GESTÃO DE TEMPORADAS (STAGIONI), AVANÇO E HISTÓRICO
========================================================= */

(function () {
    const {
        state: AppState,
        on: onAppEvent,
        confirmAction,
        showToast,
        escapeHtml
    } = window.ItaliaTPS;

    function getNextSeasonCode(currentCode) {
        const clean = String(currentCode || 'S1').trim();
        const match = clean.match(/(\d+)/);
        const nextNumber = match ? Number(match[1]) + 1 : (AppState.seasons?.length || 0) + 2;
        return `S${nextNumber}`;
    }

    function renderCurrentSeasonOverview() {
        const currentSeason = AppState.currentSeason || AppState.clubInfo?.season || 'S1';
        const players = Array.isArray(AppState.players) ? AppState.players : [];
        const stats = AppState.teamStats || {};
        const trophies = Array.isArray(AppState.trophies) ? AppState.trophies : [];
        const seasonsHistory = Array.isArray(AppState.seasons) ? AppState.seasons : [];

        const totalTrophies = trophies.reduce(
            (sum, t) => sum + Math.max(0, Number(t.quantity ?? 0)),
            0
        );

        const setText = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(value);
        };

        setText('current-season-number', currentSeason);
        setText(
            'season-player-count',
            `${players.length} ${players.length === 1 ? 'JOGADOR' : 'JOGADORES'}`
        );

        setText('season-matches', Number(stats.matches ?? 0));
        setText('season-wins', Number(stats.wins ?? 0));
        setText('season-goals', Number(stats.goals_for ?? 0));
        setText('season-trophies', totalTrophies);
        setText('season-history-count', seasonsHistory.length);
    }

    function renderSeasonsHistory() {
        const container = document.getElementById('seasons-history');
        if (!container) return;

        const history = Array.isArray(AppState.seasons) ? AppState.seasons : [];

        if (history.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <span>◷</span>
                    <strong>Nenhuma temporada encerrada</strong>
                    <small>O histórico será construído ao longo da trajetória italiana.</small>
                </div>
            `;
            return;
        }

        container.innerHTML = history
            .map((season) => {
                const matches = Number(season.matches ?? 0);
                const wins = Number(season.wins ?? 0);
                const goals = Number(season.goals_for ?? 0);
                const playersCount = Number(season.players_count ?? 0);
                const trophiesCount = Number(season.trophies ?? 0);

                return `
                    <article class="season-history-item animate-in">
                        <div>
                            <strong>${escapeHtml(season.code)}</strong>
                            <small>
                                ${escapeHtml(season.description || `Temporada ${season.code} encerrada.`)}
                                · ${playersCount} jogadores · ${matches} jogos · ${wins} vitórias · ${goals} gols · ${trophiesCount} títulos
                            </small>
                        </div>
                        <span>ENCERRADA</span>
                    </article>
                `;
            })
            .join('');
    }

    async function handleAdvanceSeason() {
        if (!AppState.isAdmin) {
            showToast('Acesso restrito à administração.', 'warning');
            return;
        }

        const currentCode = AppState.currentSeason || 'S1';
        const nextCode = getNextSeasonCode(currentCode);

        const confirmed = await confirmAction({
            title: `Avançar para ${nextCode}?`,
            message: `A temporada ${currentCode} será arquivada no histórico e a seleção iniciará a ${nextCode} com estatísticas da temporada zeradas.`,
            confirmText: `INICIAR ${nextCode}`
        });

        if (!confirmed) return;

        const btn = document.getElementById('advance-season-btn');
        const originalText = btn?.textContent || 'AVANÇAR TEMPORADA →';

        try {
            if (btn) {
                btn.disabled = true;
                btn.textContent = 'PROCESSANDO...';
            }

            const result = await window.ItaliaTPS.db.advanceSeason();
            showToast(`Temporada ${currentCode} encerrada! Bem-vindo à ${result.nextSeason}.`);
        } catch (err) {
            console.error('[ItaliaTPS/Temporadas] Erro ao avançar temporada:', err);
            showToast(err.message || 'Erro ao avançar temporada no Supabase.', 'error');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = originalText;
            }
        }
    }

    function renderTemporadas() {
        renderCurrentSeasonOverview();
        renderSeasonsHistory();
    }

    function initTemporadas() {
        document.getElementById('advance-season-btn')?.addEventListener('click', handleAdvanceSeason);
        renderTemporadas();
    }

    onAppEvent('app:ready', initTemporadas);
    onAppEvent('data:loaded', renderTemporadas);
    onAppEvent('seasons:changed', renderTemporadas);
    onAppEvent('stats:changed', renderTemporadas);
    onAppEvent('players:changed', renderTemporadas);
    onAppEvent('trophies:changed', renderTemporadas);
    onAppEvent('club:updated', renderTemporadas);
})();
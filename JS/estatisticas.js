/* =========================================================
   ITALIA TPS FOOTBALL — JS/estatisticas.js
   PERFORMANCE COLETIVA, RANKING DE ARTILHEIROS E ASSISTÊNCIAS
========================================================= */

(function () {
    const {
        state: AppState,
        on: onAppEvent,
        openModal,
        closeModal,
        showToast,
        escapeHtml
    } = window.ItaliaTPS;

    function calculateWinPercentage(matches, wins, draws) {
        const totalGames = Math.max(0, Number(matches || 0));
        if (totalGames === 0) return 0;

        const pointsEarned = (Math.max(0, Number(wins || 0)) * 3) + Math.max(0, Number(draws || 0));
        const maxPoints = totalGames * 3;
        return Math.round((pointsEarned / maxPoints) * 100);
    }

    function renderCollectiveStats() {
        const stats = AppState.teamStats || {};
        const matches = Math.max(0, Number(stats.matches ?? 0));
        const wins = Math.max(0, Number(stats.wins ?? 0));
        const draws = Math.max(0, Number(stats.draws ?? 0));
        const losses = Math.max(0, Number(stats.losses ?? 0));
        const goalsFor = Math.max(0, Number(stats.goals_for ?? 0));
        const goalsAgainst = Math.max(0, Number(stats.goals_against ?? 0));

        const goalDifference = goalsFor - goalsAgainst;
        const percentage = calculateWinPercentage(matches, wins, draws);

        const setText = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(value);
        };

        setText('statistics-season', AppState.currentSeason || 'S1');
        setText('stats-matches', matches);
        setText('stats-wins', wins);
        setText('stats-goals', goalsFor);
        setText('stats-percentage', `${percentage}%`);

        setText('collective-wins', wins);
        setText('collective-draws', draws);
        setText('collective-losses', losses);
        setText('collective-goals', goalsFor);
        setText('collective-conceded', goalsAgainst);

        const balanceEl = document.getElementById('collective-balance');
        if (balanceEl) {
            const formattedBalance = goalDifference > 0 ? `+${goalDifference}` : String(goalDifference);
            balanceEl.textContent = formattedBalance;
            balanceEl.classList.toggle('text-green', goalDifference > 0);
            balanceEl.classList.toggle('text-red', goalDifference < 0);
        }
    }

    function renderTopScorersRanking() {
        const container = document.getElementById('statistics-scorers');
        if (!container) return;

        const players = Array.isArray(AppState.players) ? AppState.players : [];

        const scorers = [...players]
            .filter((p) => Number(p.goals ?? 0) > 0)
            .sort((a, b) => {
                const diffGoals = Number(b.goals ?? 0) - Number(a.goals ?? 0);
                if (diffGoals !== 0) return diffGoals;
                const diffAssists = Number(b.assists ?? 0) - Number(a.assists ?? 0);
                if (diffAssists !== 0) return diffAssists;
                return Number(a.games ?? 0) - Number(b.games ?? 0);
            })
            .slice(0, 10);

        if (scorers.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <span>⚽</span>
                    <strong>Nenhum dado disponível</strong>
                    <small>Cadastre gols nos jogadores para preencher o ranking.</small>
                </div>
            `;
            return;
        }

        container.innerHTML = scorers
            .map((player, index) => {
                const goals = Number(player.goals ?? 0);
                const games = Number(player.games ?? 0);
                const clubInfo = player.team ? `${player.team} · ` : '';
                return `
                    <div class="scorer-item">
                        <span class="scorer-position">${index + 1}</span>
                        <div class="scorer-info">
                            <strong>#${escapeHtml(player.number)} ${escapeHtml(player.name)}</strong>
                            <small>${escapeHtml(clubInfo)}${escapeHtml(player.position)} · ${games} ${games === 1 ? 'jogo' : 'jogos'}</small>
                        </div>
                        <span class="scorer-value">${goals}</span>
                    </div>
                `;
            })
            .join('');
    }

    function renderTopAssistsRanking() {
        const container = document.getElementById('statistics-assists');
        if (!container) return;

        const players = Array.isArray(AppState.players) ? AppState.players : [];

        const assistants = [...players]
            .filter((p) => Number(p.assists ?? 0) > 0)
            .sort((a, b) => {
                const diffAssists = Number(b.assists ?? 0) - Number(a.assists ?? 0);
                if (diffAssists !== 0) return diffAssists;
                const diffGoals = Number(b.goals ?? 0) - Number(a.goals ?? 0);
                if (diffGoals !== 0) return diffGoals;
                return Number(a.games ?? 0) - Number(b.games ?? 0);
            })
            .slice(0, 10);

        if (assistants.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <span>✦</span>
                    <strong>Nenhum dado disponível</strong>
                    <small>Cadastre assistências nos jogadores para preencher o ranking.</small>
                </div>
            `;
            return;
        }

        container.innerHTML = assistants
            .map((player, index) => {
                const assists = Number(player.assists ?? 0);
                const games = Number(player.games ?? 0);
                const clubInfo = player.team ? `${player.team} · ` : '';
                return `
                    <div class="scorer-item">
                        <span class="scorer-position">${index + 1}</span>
                        <div class="scorer-info">
                            <strong>#${escapeHtml(player.number)} ${escapeHtml(player.name)}</strong>
                            <small>${escapeHtml(clubInfo)}${escapeHtml(player.position)} · ${games} ${games === 1 ? 'jogo' : 'jogos'}</small>
                        </div>
                        <span class="scorer-value">${assists}</span>
                    </div>
                `;
            })
            .join('');
    }

    function openTeamStatsModal() {
        if (!AppState.isAdmin) {
            showToast('Acesso restrito à administração.', 'warning');
            return;
        }

        const stats = AppState.teamStats || {};
        document.getElementById('team-matches').value = Number(stats.matches ?? 0);
        document.getElementById('team-wins').value = Number(stats.wins ?? 0);
        document.getElementById('team-draws').value = Number(stats.draws ?? 0);
        document.getElementById('team-losses').value = Number(stats.losses ?? 0);
        document.getElementById('team-goals').value = Number(stats.goals_for ?? 0);
        document.getElementById('team-conceded').value = Number(stats.goals_against ?? 0);

        openModal('team-stats-modal');
    }

    async function handleTeamStatsSubmit(event) {
        event.preventDefault();

        if (!AppState.isAdmin) {
            showToast('Faça login como administrador para salvar.', 'warning');
            return;
        }

        const submitBtn = event.target.querySelector('button[type="submit"]');
        const originalText = submitBtn?.textContent || 'SALVAR DADOS';

        const wins = Math.max(0, Number(document.getElementById('team-wins').value || 0));
        const draws = Math.max(0, Number(document.getElementById('team-draws').value || 0));
        const losses = Math.max(0, Number(document.getElementById('team-losses').value || 0));
        const rawMatches = Math.max(0, Number(document.getElementById('team-matches').value || 0));
        const matches = Math.max(rawMatches, wins + draws + losses);

        const payload = {
            matches,
            wins,
            draws,
            losses,
            goals_for: Math.max(0, Number(document.getElementById('team-goals').value || 0)),
            goals_against: Math.max(0, Number(document.getElementById('team-conceded').value || 0))
        };

        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'SALVANDO...';
            }

            await window.ItaliaTPS.db.saveTeamStats(payload);
            closeModal('team-stats-modal');
            showToast('Estatísticas coletivas atualizadas com sucesso!');
        } catch (err) {
            console.error('[ItaliaTPS/Estatisticas] Erro ao salvar estatísticas:', err);
            showToast(err.message || 'Erro ao salvar estatísticas no Supabase.', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        }
    }

    function renderEstatisticas() {
        renderCollectiveStats();
        renderTopScorersRanking();
        renderTopAssistsRanking();
    }

    function initEstatisticas() {
        document.getElementById('edit-team-stats')?.addEventListener('click', openTeamStatsModal);
        document.getElementById('team-stats-form')?.addEventListener('submit', handleTeamStatsSubmit);
        renderEstatisticas();
    }

    onAppEvent('app:ready', initEstatisticas);
    onAppEvent('data:loaded', renderEstatisticas);
    onAppEvent('stats:changed', renderEstatisticas);
    onAppEvent('players:changed', renderEstatisticas);
    onAppEvent('seasons:changed', renderEstatisticas);
})();
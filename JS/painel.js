/* =========================================================
   ITALIA TPS FOOTBALL — JS/painel.js
   CENTRAL / DASHBOARD, INDICADORES, NOTÍCIAS E ARTILHEIROS
========================================================= */

(function () {
    const {
        state: AppState,
        on: onAppEvent,
        navigateTo,
        escapeHtml
    } = window.ItaliaTPS;

    function formatDatePtBr(dateString) {
        if (!dateString) return 'Hoje';
        const d = new Date(dateString);
        if (Number.isNaN(d.getTime())) return 'Hoje';
        return d.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short'
        });
    }

    function getPlayerGoals(player) {
        return Number(player?.goals ?? 0);
    }

    function getPlayerAssists(player) {
        return Number(player?.assists ?? 0);
    }

    function renderDashboardIndicators() {
        const players = Array.isArray(AppState.players) ? AppState.players : [];
        const trophies = Array.isArray(AppState.trophies) ? AppState.trophies : [];
        const stats = AppState.teamStats || {};

        const totalPlayers = players.length;
        const totalCalled = players.filter((p) => p.callup === 'convocado').length;
        const totalMatches = Number(stats.matches ?? 0);
        const totalTrophies = trophies.reduce((sum, t) => sum + Math.max(0, Number(t.quantity ?? 0)), 0);

        const setText = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(val);
        };

        setText('dashboard-players', totalPlayers);
        setText('dashboard-called', totalCalled);
        setText('dashboard-matches', totalMatches);
        setText('dashboard-trophies', totalTrophies);

        setText('dashboard-wins', Number(stats.wins ?? 0));
        setText('dashboard-draws', Number(stats.draws ?? 0));
        setText('dashboard-losses', Number(stats.losses ?? 0));
        setText('dashboard-goals', Number(stats.goals_for ?? 0));
        setText('dashboard-conceded', Number(stats.goals_against ?? 0));
    }

    function renderClubIdentityPanel() {
        const info = AppState.clubInfo || {};
        const presidentEl = document.getElementById('club-president');
        const seasonEl = document.getElementById('national-season');

        if (presidentEl) {
            presidentEl.textContent = info.president || 'Koee_annaa';
        }
        if (seasonEl) {
            seasonEl.textContent = AppState.currentSeason || info.season || 'S1';
        }
    }

    function renderDashboardNews() {
        const container = document.getElementById('dashboard-news-list');
        if (!container) return;

        const list = Array.isArray(AppState.news) ? AppState.news : [];
        const topNews = list.slice(0, 3);

        if (topNews.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <span>▤</span>
                    <strong>Nenhuma notícia publicada</strong>
                    <small>As novidades da Itália aparecerão aqui.</small>
                </div>
            `;
            return;
        }

        container.innerHTML = topNews.map((item) => {
            const thumb = item.image_url || 'assets/italia.png';
            const dateLabel = formatDatePtBr(item.created_at);
            return `
                <div class="news-list-item" role="button" tabindex="0" data-open-news="${escapeHtml(item.id)}">
                    <img src="${escapeHtml(thumb)}" alt="${escapeHtml(item.title)}">
                    <div class="news-list-item-content">
                        <span>${escapeHtml(item.category || 'COMUNICADO').toUpperCase()}</span>
                        <strong>${escapeHtml(item.title)}</strong>
                        <small>${escapeHtml(dateLabel)}</small>
                    </div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('[data-open-news]').forEach((el) => {
            el.addEventListener('click', () => navigateTo('noticias'));
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigateTo('noticias');
                }
            });
        });
    }

    function renderDashboardTopScorers() {
        const container = document.getElementById('dashboard-top-scorers');
        if (!container) return;

        const players = Array.isArray(AppState.players) ? AppState.players : [];

        const ranked = [...players]
            .filter((p) => getPlayerGoals(p) > 0)
            .sort((a, b) => {
                const diffGoals = getPlayerGoals(b) - getPlayerGoals(a);
                if (diffGoals !== 0) return diffGoals;
                return getPlayerAssists(b) - getPlayerAssists(a);
            })
            .slice(0, 4);

        if (ranked.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <span>⚽</span>
                    <strong>Sem artilheiros registrados</strong>
                    <small>Os destaques aparecerão conforme as estatísticas forem cadastradas.</small>
                </div>
            `;
            return;
        }

        container.innerHTML = ranked.map((player, idx) => {
            const goals = getPlayerGoals(player);
            const clubLine = player.team ? `${player.team} · ` : '';
            const callupLabel = player.callup === 'convocado' ? 'Convocado' : 'Não convocado';
            return `
                <div class="scorer-item">
                    <span class="scorer-position">${idx + 1}</span>
                    <div class="scorer-info">
                        <strong>#${escapeHtml(player.number)} ${escapeHtml(player.name)}</strong>
                        <small>${escapeHtml(clubLine)}${escapeHtml(player.position)} · ${escapeHtml(callupLabel)}</small>
                    </div>
                    <span class="scorer-value">${goals} ${goals === 1 ? 'gol' : 'gols'}</span>
                </div>
            `;
        }).join('');
    }

    function renderPainel() {
        renderDashboardIndicators();
        renderClubIdentityPanel();
        renderDashboardNews();
        renderDashboardTopScorers();
    }

    onAppEvent('app:ready', renderPainel);
    onAppEvent('data:loaded', renderPainel);
    onAppEvent('players:changed', renderPainel);
    onAppEvent('stats:changed', renderPainel);
    onAppEvent('seasons:changed', renderPainel);
    onAppEvent('trophies:changed', renderPainel);
    onAppEvent('news:changed', renderPainel);
    onAppEvent('club:updated', renderPainel);
})();
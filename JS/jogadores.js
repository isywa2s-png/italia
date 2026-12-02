/* =========================================================
   ITALIA TPS FOOTBALL — JS/jogadores.js
   ELENCO (CALCIATORI), FILTROS, CONVOCADOS E CRUD SUPABASE
========================================================= */

(function () {
    const {
        state: AppState,
        on: onAppEvent,
        openModal,
        closeModal,
        confirmAction,
        showToast,
        escapeHtml
    } = window.ItaliaTPS;

    let currentSearch = '';
    let currentPositionFilter = 'all';
    let currentStatusFilter = 'all';

    function updateRosterSummary(players) {
        const total = players.length;
        const called = players.filter((p) => p.callup === 'convocado').length;
        const goalkeepers = players.filter((p) => String(p.position).toLowerCase() === 'goleiro').length;
        const outfield = Math.max(0, total - goalkeepers);

        const setText = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(value);
        };

        setText('roster-total', total);
        setText('roster-called', called);
        setText('roster-goalkeepers', goalkeepers);
        setText('roster-outfield', outfield);
    }

    function getFilteredPlayers() {
        const players = Array.isArray(AppState.players) ? AppState.players : [];
        const term = currentSearch.trim().toLowerCase();

        return players
            .filter((player) => {
                if (currentPositionFilter !== 'all' && player.position !== currentPositionFilter) {
                    return false;
                }

                if (currentStatusFilter !== 'all') {
                    if (currentStatusFilter === 'convocado' && player.callup !== 'convocado') {
                        return false;
                    }
                    if (currentStatusFilter === 'nao-convocado' && player.callup !== 'nao-convocado') {
                        return false;
                    }
                    if (currentStatusFilter === 'ativo' && player.status !== 'ativo') {
                        return false;
                    }
                    if (currentStatusFilter === 'inativo' && player.status !== 'inativo') {
                        return false;
                    }
                }

                if (term) {
                    const haystack = [
                        player.name,
                        player.team,
                        player.position,
                        player.nationality,
                        `#${player.number}`,
                        String(player.number)
                    ]
                        .join(' ')
                        .toLowerCase();

                    if (!haystack.includes(term)) {
                        return false;
                    }
                }

                return true;
            })
            .sort((a, b) => {
                if (a.callup !== b.callup) {
                    return a.callup === 'convocado' ? -1 : 1;
                }
                return Number(a.number || 0) - Number(b.number || 0);
            });
    }

    function getStatusBadge(player) {
        if (player.status === 'inativo') {
            return { className: 'inativo', label: '● INATIVO' };
        }
        if (player.callup === 'convocado') {
            return { className: 'convocado', label: '✦ CONVOCADO' };
        }
        return { className: 'nao-convocado', label: '○ NÃO CONVOCADO' };
    }

    function renderPlayerCard(player) {
        const badge = getStatusBadge(player);
        const teamName = player.team || 'Sem clube';
        const nationality = player.nationality || 'Italiana';

        return `
            <article class="player-card animate-in" data-player-id="${escapeHtml(player.id)}">
                <div class="player-card-top">
                    <span class="player-number">#${escapeHtml(player.number)}</span>
                    <span class="player-position">${escapeHtml(player.position).toUpperCase()}</span>
                </div>

                <h4 class="player-card-name">${escapeHtml(player.name)}</h4>

                <p class="player-team">
                    Clube: <span>${escapeHtml(teamName)}</span> · ${escapeHtml(nationality)}
                </p>

                <span class="player-status ${badge.className}">
                    ${badge.label}
                </span>

                <div class="player-card-stats">
                    <div>
                        <strong>${Number(player.games || 0)}</strong>
                        <span>JOGOS</span>
                    </div>
                    <div>
                        <strong>${Number(player.goals || 0)}</strong>
                        <span>GOLS</span>
                    </div>
                    <div>
                        <strong>${Number(player.assists || 0)}</strong>
                        <span>ASSISTÊNCIAS</span>
                    </div>
                </div>

                ${
                    AppState.isAdmin
                        ? `
                    <div class="player-card-actions">
                        <button type="button" data-edit-player="${escapeHtml(player.id)}">
                            EDITAR
                        </button>
                        <button type="button" data-delete-player="${escapeHtml(player.id)}">
                            EXCLUIR
                        </button>
                    </div>
                `
                        : ''
                }
            </article>
        `;
    }

    function renderPlayers() {
        const allPlayers = Array.isArray(AppState.players) ? AppState.players : [];
        updateRosterSummary(allPlayers);

        const grid = document.getElementById('players-grid');
        const resultsLabel = document.getElementById('roster-results');
        if (!grid) return;

        const filtered = getFilteredPlayers();

        if (resultsLabel) {
            resultsLabel.textContent = `${filtered.length} ${filtered.length === 1 ? 'jogador' : 'jogadores'}`;
        }

        if (allPlayers.length === 0) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <span>♙</span>
                    <strong>Nenhum jogador cadastrado</strong>
                    <small>Adicione os primeiros representantes da Itália.</small>
                </div>
            `;
            return;
        }

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <span>⌕</span>
                    <strong>Nenhum jogador encontrado</strong>
                    <small>Tente ajustar a pesquisa ou os filtros selecionados.</small>
                </div>
            `;
            return;
        }

        const convocadoList = filtered.filter((p) => p.callup === 'convocado');
        const naoConvocadoList = filtered.filter((p) => p.callup !== 'convocado');

        if (convocadoList.length > 0 && naoConvocadoList.length > 0) {
            grid.innerHTML = `
                <div class="roster-group-divider">
                    <span>✦ CONVOCADOS</span>
                    <small>${convocadoList.length} ${convocadoList.length === 1 ? 'atleta' : 'atletas'}</small>
                </div>
                ${convocadoList.map(renderPlayerCard).join('')}
                <div class="roster-group-divider">
                    <span>○ NÃO CONVOCADOS</span>
                    <small>${naoConvocadoList.length} ${naoConvocadoList.length === 1 ? 'atleta' : 'atletas'}</small>
                </div>
                ${naoConvocadoList.map(renderPlayerCard).join('')}
            `;
        } else {
            grid.innerHTML = filtered.map(renderPlayerCard).join('');
        }

        bindCardActions();
    }

    function bindCardActions() {
        const grid = document.getElementById('players-grid');
        if (!grid) return;

        grid.querySelectorAll('[data-edit-player]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const id = btn.dataset.editPlayer;
                const player = AppState.players.find((p) => String(p.id) === String(id));
                if (player) openPlayerFormModal(player);
            });
        });

        grid.querySelectorAll('[data-delete-player]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = btn.dataset.deletePlayer;
                const player = AppState.players.find((p) => String(p.id) === String(id));
                if (!player) return;

                const confirmed = await confirmAction({
                    title: 'Remover jogador?',
                    message: `Deseja excluir #${player.number} ${player.name} do elenco da Itália?`,
                    confirmText: 'EXCLUIR'
                });

                if (!confirmed) return;

                try {
                    await window.ItaliaTPS.db.deletePlayer(player.id);
                    showToast(`${player.name} foi removido do elenco.`);
                } catch (err) {
                    console.error('[ItaliaTPS/Jogadores] Erro ao excluir jogador:', err);
                    showToast(err.message || 'Erro ao excluir jogador.', 'error');
                }
            });
        });
    }

    function openPlayerFormModal(player = null) {
        if (!AppState.isAdmin) {
            showToast('Acesso restrito à administração.', 'warning');
            return;
        }

        const form = document.getElementById('player-form');
        const titleEl = document.getElementById('player-modal-title');
        if (!form) return;

        form.reset();

        document.getElementById('player-id').value = player?.id ?? '';
        document.getElementById('player-name').value = player?.name ?? '';
        document.getElementById('player-team').value = player?.team ?? '';
        document.getElementById('player-number').value = player?.number ?? '';
        document.getElementById('player-position').value = player?.position ?? '';
        document.getElementById('player-nationality').value = player?.nationality ?? 'Italiana';
        document.getElementById('player-callup').value = player?.callup ?? 'convocado';
        document.getElementById('player-status').value = player?.status ?? 'ativo';
        document.getElementById('player-games').value = Number(player?.games ?? 0);
        document.getElementById('player-goals').value = Number(player?.goals ?? 0);
        document.getElementById('player-assists').value = Number(player?.assists ?? 0);

        if (titleEl) {
            titleEl.textContent = player ? 'Editar jogador' : 'Adicionar jogador';
        }

        openModal('player-modal');
    }

    async function handlePlayerFormSubmit(event) {
        event.preventDefault();

        if (!AppState.isAdmin) {
            showToast('Faça login como administrador para salvar.', 'warning');
            return;
        }

        const submitBtn = event.target.querySelector('button[type="submit"]');
        const originalText = submitBtn?.textContent || 'SALVAR JOGADOR';

        const payload = {
            id: document.getElementById('player-id').value.trim() || null,
            name: document.getElementById('player-name').value.trim(),
            team: document.getElementById('player-team').value.trim(),
            number: Number(document.getElementById('player-number').value),
            position: document.getElementById('player-position').value.trim(),
            nationality: document.getElementById('player-nationality').value.trim() || 'Italiana',
            callup: document.getElementById('player-callup').value,
            status: document.getElementById('player-status').value,
            games: Number(document.getElementById('player-games').value || 0),
            goals: Number(document.getElementById('player-goals').value || 0),
            assists: Number(document.getElementById('player-assists').value || 0)
        };

        if (!payload.name || !payload.team || !payload.position || !payload.number) {
            showToast('Preencha nick, time atual, numeração e posição.', 'warning');
            return;
        }

        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'SALVANDO...';
            }

            const saved = await window.ItaliaTPS.db.upsertPlayer(payload);
            closeModal('player-modal');
            showToast(
                payload.id
                    ? `Dados de ${saved.name} atualizados!`
                    : `${saved.name} (#${saved.number}) adicionado ao elenco!`
            );
        } catch (err) {
            console.error('[ItaliaTPS/Jogadores] Erro ao salvar jogador:', err);
            showToast(err.message || 'Erro ao salvar jogador no Supabase.', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        }
    }

    function initJogadores() {
        document.getElementById('add-player-btn')?.addEventListener('click', () => {
            openPlayerFormModal(null);
        });

        document.getElementById('player-form')?.addEventListener('submit', handlePlayerFormSubmit);

        document.getElementById('player-search')?.addEventListener('input', (e) => {
            currentSearch = e.target.value || '';
            renderPlayers();
        });

        document.getElementById('player-position-filter')?.addEventListener('change', (e) => {
            currentPositionFilter = e.target.value || 'all';
            renderPlayers();
        });

        document.getElementById('player-status-filter')?.addEventListener('change', (e) => {
            currentStatusFilter = e.target.value || 'all';
            renderPlayers();
        });

        renderPlayers();
    }

    onAppEvent('app:ready', initJogadores);
    onAppEvent('data:loaded', renderPlayers);
    onAppEvent('players:changed', renderPlayers);
    onAppEvent('admin:changed', renderPlayers);
})();
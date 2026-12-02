/* =========================================================
   ITALIA TPS FOOTBALL — JS/admin.js
   AUTENTICAÇÃO ADMIN (LEMOS / 1234), PAINEL E INFORMAÇÕES
========================================================= */

(function () {
    const {
        state: AppState,
        on: onAppEvent,
        navigateTo,
        openModal,
        closeModal,
        showToast,
        setAdminSession
    } = window.ItaliaTPS;

    const ADMIN_USERNAME = 'lemos';
    const ADMIN_PASSWORD = '1234';

    function renderClubInformation() {
        const info = AppState.clubInfo || {};
        const seasonLabel = AppState.currentSeason || info.season || 'S1';
        const countryLabel = info.country || 'Itália';
        const flagEmoji = countryLabel.toLowerCase().includes('itália') ? ' 🇮🇹' : '';

        const setText = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(val);
        };

        setText('info-season', seasonLabel);
        setText('info-president', info.president || 'Koee_annaa');
        setText('club-president', info.president || 'Koee_annaa');
        setText('national-season', seasonLabel);

        const infoListItems = document.querySelectorAll('#page-informacoes .information-list > div');
        infoListItems.forEach((row) => {
            const label = row.querySelector('span')?.textContent?.trim().toLowerCase() || '';
            const strong = row.querySelector('strong');
            if (!strong) return;

            if (label === 'nome oficial') strong.textContent = info.name || 'Itália TPS';
            if (label === 'país') strong.textContent = `${countryLabel}${flagEmoji}`;
            if (label === 'continente') strong.textContent = info.continent || 'Europa';
            if (label === 'modalidade') strong.textContent = info.modality || 'TPS Futebol de Rua';
            if (label === 'administrador') strong.textContent = info.admin || 'Lemos';
        });
    }

    function renderAdminSummary() {
        const playersCount = Array.isArray(AppState.players) ? AppState.players.length : 0;
        const newsCount = Array.isArray(AppState.news) ? AppState.news.length : 0;
        const trophiesCount = Array.isArray(AppState.trophies)
            ? AppState.trophies.reduce((acc, t) => acc + Math.max(0, Number(t.quantity ?? 0)), 0)
            : 0;
        const seasonLabel = AppState.currentSeason || AppState.clubInfo?.season || 'S1';

        const setText = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(val);
        };

        setText('admin-total-players', playersCount);
        setText('admin-total-news', newsCount);
        setText('admin-total-trophies', trophiesCount);
        setText('admin-current-season', seasonLabel);
    }

    function ensureClubInfoModal() {
        let modal = document.getElementById('club-info-modal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'club-info-modal';
        modal.innerHTML = `
            <div class="modal-overlay" data-close-club-modal></div>
            <div class="modal-content">
                <div class="modal-header">
                    <div>
                        <span class="section-kicker">FEDERAZIONE ITALIANA</span>
                        <h3>Editar informações da seleção</h3>
                    </div>
                    <button type="button" class="modal-close" data-close-club-modal>&times;</button>
                </div>
                <form id="club-info-form">
                    <div class="form-grid">
                        <div class="form-group">
                            <label for="club-info-name">Nome oficial *</label>
                            <input type="text" id="club-info-name" required>
                        </div>
                        <div class="form-group">
                            <label for="club-info-season">Temporada atual *</label>
                            <input type="text" id="club-info-season" required placeholder="Ex: S1">
                        </div>
                        <div class="form-group">
                            <label for="club-info-president">Presidente *</label>
                            <input type="text" id="club-info-president" required>
                        </div>
                        <div class="form-group">
                            <label for="club-info-admin">Administrador *</label>
                            <input type="text" id="club-info-admin" required>
                        </div>
                        <div class="form-group">
                            <label for="club-info-country">País *</label>
                            <input type="text" id="club-info-country" required>
                        </div>
                        <div class="form-group">
                            <label for="club-info-continent">Continente *</label>
                            <input type="text" id="club-info-continent" required>
                        </div>
                        <div class="form-group full-width">
                            <label for="club-info-modality">Modalidade *</label>
                            <input type="text" id="club-info-modality" required>
                        </div>
                    </div>
                    <div class="form-actions">
                        <button type="button" class="btn-secondary" data-close-club-modal>CANCELAR</button>
                        <button type="submit" class="btn-primary">SALVAR INFORMAÇÕES</button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(modal);

        modal.querySelectorAll('[data-close-club-modal]').forEach((el) => {
            el.addEventListener('click', () => closeModal('club-info-modal'));
        });

        modal.querySelector('#club-info-form')?.addEventListener('submit', handleClubInfoSubmit);

        return modal;
    }

    function openClubInfoModal() {
        if (!AppState.isAdmin) {
            showToast('Acesso restrito à administração.', 'warning');
            return;
        }

        ensureClubInfoModal();
        const info = AppState.clubInfo || {};

        document.getElementById('club-info-name').value = info.name || 'Itália TPS';
        document.getElementById('club-info-season').value = AppState.currentSeason || info.season || 'S1';
        document.getElementById('club-info-president').value = info.president || 'Koee_annaa';
        document.getElementById('club-info-admin').value = info.admin || 'Lemos';
        document.getElementById('club-info-country').value = info.country || 'Itália';
        document.getElementById('club-info-continent').value = info.continent || 'Europa';
        document.getElementById('club-info-modality').value = info.modality || 'TPS Futebol de Rua';

        openModal('club-info-modal');
    }

    async function handleClubInfoSubmit(event) {
        event.preventDefault();

        if (!AppState.isAdmin) {
            showToast('Faça login como administrador para salvar.', 'warning');
            return;
        }

        const submitBtn = event.target.querySelector('button[type="submit"]');
        const originalText = submitBtn?.textContent || 'SALVAR INFORMAÇÕES';

        const payload = {
            name: document.getElementById('club-info-name').value.trim(),
            season: document.getElementById('club-info-season').value.trim() || 'S1',
            president: document.getElementById('club-info-president').value.trim(),
            admin: document.getElementById('club-info-admin').value.trim(),
            country: document.getElementById('club-info-country').value.trim(),
            continent: document.getElementById('club-info-continent').value.trim(),
            modality: document.getElementById('club-info-modality').value.trim()
        };

        if (!payload.name || !payload.president || !payload.admin || !payload.modality) {
            showToast('Preencha todos os campos obrigatórios.', 'warning');
            return;
        }

        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'SALVANDO...';
            }

            await window.ItaliaTPS.db.updateClubInfo(payload);
            closeModal('club-info-modal');
            showToast('Informações da seleção atualizadas no Supabase!');
        } catch (err) {
            console.error('[ItaliaTPS/Admin] Erro ao salvar informações:', err);
            showToast(err.message || 'Erro ao salvar informações da seleção.', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        }
    }

    function handleAdminOpenClick() {
        if (AppState.isAdmin) {
            navigateTo('admin');
            return;
        }

        const errorEl = document.getElementById('login-error');
        if (errorEl) errorEl.textContent = '';

        const form = document.getElementById('login-form');
        form?.reset();

        openModal('login-modal');
        setTimeout(() => {
            document.getElementById('login-username')?.focus();
        }, 100);
    }

    function handleLoginSubmit(event) {
        event.preventDefault();

        const userInput = document.getElementById('login-username')?.value.trim() || '';
        const passInput = document.getElementById('login-password')?.value || '';
        const errorEl = document.getElementById('login-error');

        const isValidUser = userInput.toLowerCase() === ADMIN_USERNAME;
        const isValidPass = passInput === ADMIN_PASSWORD;

        if (!isValidUser || !isValidPass) {
            if (errorEl) {
                errorEl.textContent = 'Usuário ou senha inválidos. Acesso restrito ao Lemos.';
            }
            showToast('Credenciais administrativas inválidas.', 'error');
            return;
        }

        if (errorEl) errorEl.textContent = '';
        setAdminSession(true, 'Lemos');
        closeModal('login-modal');
        renderAdminSummary();
        navigateTo('admin');
        showToast('Bem-vindo ao painel administrativo, Lemos!');
    }

    function handleLogoutClick() {
        setAdminSession(false, 'Lemos');
        navigateTo('dashboard');
        showToast('Sessão administrativa encerrada.');
    }

    function initAdminActions() {
        document.querySelectorAll('[data-admin-action]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!AppState.isAdmin) {
                    openModal('login-modal');
                    return;
                }
                const targetPage = btn.dataset.adminAction;
                if (targetPage) navigateTo(targetPage);
            });
        });

        document.getElementById('edit-club-info')?.addEventListener('click', openClubInfoModal);
    }

    function initAdmin() {
        document.getElementById('admin-open')?.addEventListener('click', handleAdminOpenClick);
        document.getElementById('login-form')?.addEventListener('submit', handleLoginSubmit);
        document.getElementById('admin-logout')?.addEventListener('click', handleLogoutClick);

        initAdminActions();
        renderClubInformation();
        renderAdminSummary();
    }

    onAppEvent('app:ready', initAdmin);
    onAppEvent('data:loaded', () => {
        renderClubInformation();
        renderAdminSummary();
    });
    onAppEvent('club:updated', () => {
        renderClubInformation();
        renderAdminSummary();
    });
    onAppEvent('seasons:changed', () => {
        renderClubInformation();
        renderAdminSummary();
    });
    onAppEvent('players:changed', renderAdminSummary);
    onAppEvent('news:changed', renderAdminSummary);
    onAppEvent('trophies:changed', renderAdminSummary);
    onAppEvent('admin:changed', renderAdminSummary);
})();
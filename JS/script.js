/* =========================================================
   ITALIA TPS FOOTBALL — JS/script.js
   NÚCLEO DE INTERFACE, NAVEGAÇÃO, MODAIS E EVENTOS
========================================================= */

(function () {
    const PAGE_TITLES = {
        dashboard: 'CENTRAL',
        jogadores: 'CALCIATORI',
        estatisticas: 'PERFORMANCE',
        temporadas: 'STAGIONI',
        trofeus: 'PALMARÈS',
        noticias: 'NOTIZIE',
        informacoes: 'INFORMAÇÕES',
        admin: 'ADMINISTRAÇÃO'
    };

    const AppState = {
        isAdmin: false,
        adminUser: 'Lemos',
        currentPage: 'dashboard',
        currentSeason: 'S1',
        clubInfo: {
            name: 'Itália TPS',
            country: 'Itália',
            continent: 'Europa',
            modality: 'TPS Futebol de Rua',
            president: 'Koee_annaa',
            admin: 'Lemos',
            season: 'S1'
        },
        players: [],
        teamStats: {
            matches: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            goals_for: 0,
            goals_against: 0
        },
        seasons: [],
        trophies: [],
        news: []
    };

    const listeners = new Map();

    function onAppEvent(eventName, callback) {
        if (!listeners.has(eventName)) {
            listeners.set(eventName, new Set());
        }
        listeners.get(eventName).add(callback);
        return () => listeners.get(eventName)?.delete(callback);
    }

    function emitAppEvent(eventName, payload = {}) {
        listeners.get(eventName)?.forEach((cb) => {
            try {
                cb(payload);
            } catch (err) {
                console.error(`[ItaliaTPS] Erro no evento "${eventName}":`, err);
            }
        });
    }

    function hideLoadingScreen() {
        const loader = document.getElementById('loading-screen');
        if (!loader) return;
        loader.classList.add('hidden');
    }

    function showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type !== 'success' ? type : ''}`.trim();
        toast.textContent = message;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(15px)';
            toast.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 3200);
    }

    function closeMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        sidebar?.classList.remove('open');
        overlay?.classList.remove('active');
        document.body.classList.remove('no-scroll');
    }

    function openMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        sidebar?.classList.add('open');
        overlay?.classList.add('active');
        document.body.classList.add('no-scroll');
    }

    function navigateTo(pageKey) {
        if (pageKey === 'admin' && !AppState.isAdmin) {
            openModal('login-modal');
            return;
        }

        const targetSection = document.getElementById(`page-${pageKey}`);
        if (!targetSection) return;

        AppState.currentPage = pageKey;

        document.querySelectorAll('.page').forEach((sec) => {
            sec.classList.toggle('active', sec.id === `page-${pageKey}`);
        });

        document.querySelectorAll('.nav-link').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.page === pageKey);
        });

        const breadcrumbEl = document.getElementById('breadcrumb-current');
        if (breadcrumbEl) {
            breadcrumbEl.textContent = PAGE_TITLES[pageKey] || pageKey.toUpperCase();
        }

        closeMobileSidebar();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        emitAppEvent('page:changed', { page: pageKey });
    }

    function initNavigation() {
        document.querySelectorAll('.nav-link[data-page]').forEach((btn) => {
            btn.addEventListener('click', () => navigateTo(btn.dataset.page));
        });

        document.querySelectorAll('[data-navigate]').forEach((btn) => {
            btn.addEventListener('click', () => navigateTo(btn.dataset.navigate));
        });

        document.getElementById('menu-toggle')?.addEventListener('click', openMobileSidebar);
        document.getElementById('sidebar-close')?.addEventListener('click', closeMobileSidebar);
        document.getElementById('sidebar-overlay')?.addEventListener('click', closeMobileSidebar);
    }

    function openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        modal.classList.add('active');
        document.body.classList.add('no-scroll');
        emitAppEvent('modal:opened', { modalId });
    }

    function closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        modal.classList.remove('active');

        const anyOpen = document.querySelector('.modal.active');
        if (!anyOpen) {
            document.body.classList.remove('no-scroll');
        }

        emitAppEvent('modal:closed', { modalId });
    }

    function confirmAction({
        title = 'Confirmar ação?',
        message = 'Deseja realmente continuar?',
        confirmText = 'CONFIRMAR',
        cancelText = 'CANCELAR'
    } = {}) {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirm-modal');
            const titleEl = document.getElementById('confirm-title');
            const msgEl = document.getElementById('confirm-message');
            const acceptBtn = document.getElementById('confirm-accept');
            const cancelBtn = document.getElementById('confirm-cancel');

            if (!modal || !acceptBtn || !cancelBtn) {
                resolve(window.confirm(message));
                return;
            }

            if (titleEl) titleEl.textContent = title;
            if (msgEl) msgEl.textContent = message;
            acceptBtn.textContent = confirmText;
            cancelBtn.textContent = cancelText;

            let settled = false;

            const cleanup = (result) => {
                if (settled) return;
                settled = true;
                acceptBtn.removeEventListener('click', onAccept);
                cancelBtn.removeEventListener('click', onCancel);
                closeModal('confirm-modal');
                resolve(result);
            };

            const onAccept = () => cleanup(true);
            const onCancel = () => cleanup(false);

            acceptBtn.addEventListener('click', onAccept);
            cancelBtn.addEventListener('click', onCancel);

            openModal('confirm-modal');
        });
    }

    function initModals() {
        document.querySelectorAll('[data-close-modal]').forEach((el) => {
            el.addEventListener('click', () => {
                const modalId = el.dataset.closeModal;
                if (modalId) closeModal(modalId);
            });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            const activeModals = Array.from(document.querySelectorAll('.modal.active'));
            const topModal = activeModals[activeModals.length - 1];
            if (topModal) {
                closeModal(topModal.id);
                return;
            }
            closeMobileSidebar();
        });
    }

    function setAdminSession(isLogged, username = 'Lemos') {
        AppState.isAdmin = Boolean(isLogged);
        AppState.adminUser = username || 'Lemos';

        document.body.classList.toggle('admin-logged', AppState.isAdmin);

        const adminNameEl = document.getElementById('admin-name');
        if (adminNameEl) {
            adminNameEl.textContent = AppState.adminUser;
        }

        emitAppEvent('admin:changed', {
            isAdmin: AppState.isAdmin,
            username: AppState.adminUser
        });
    }

    function syncSeasonLabels(seasonValue) {
        const label = String(seasonValue || 'S1').trim() || 'S1';
        AppState.currentSeason = label;
        AppState.clubInfo.season = label;

        const ids = [
            'topbar-season',
            'hero-season',
            'dashboard-season',
            'national-season',
            'statistics-season',
            'current-season-number',
            'info-season',
            'admin-current-season'
        ];

        ids.forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.textContent = label;
        });
    }

    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            if (!file) {
                resolve('');
                return;
            }
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
            reader.readAsDataURL(file);
        });
    }

    function resetImagePreview(previewId, placeholderText = 'Pré-visualização da imagem') {
        const preview = document.getElementById(previewId);
        if (!preview) return;
        preview.innerHTML = `<span>+</span><small>${placeholderText}</small>`;
    }

    function setImagePreview(previewId, src, alt = 'Pré-visualização') {
        const preview = document.getElementById(previewId);
        if (!preview || !src) return;
        preview.innerHTML = `<img src="${src}" alt="${alt}">`;
    }

    function escapeHtml(value = '') {
        return String(value)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#39;');
    }

    window.ItaliaTPS = {
        state: AppState,
        on: onAppEvent,
        emit: emitAppEvent,
        navigateTo,
        openModal,
        closeModal,
        confirmAction,
        showToast,
        hideLoadingScreen,
        setAdminSession,
        syncSeasonLabels,
        readFileAsDataUrl,
        resetImagePreview,
        setImagePreview,
        escapeHtml
    };

    document.addEventListener('DOMContentLoaded', () => {
        initNavigation();
        initModals();
        syncSeasonLabels(AppState.currentSeason);

        emitAppEvent('app:ready', { state: AppState });
        setTimeout(hideLoadingScreen, 1200);
    });
})();
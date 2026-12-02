/* =========================================================
   ITALIA TPS FOOTBALL — JS/trofeus.js
   SALA DE TROFÉUS (PALMARÈS), UPLOAD DE LOGO E CRUD SUPABASE
========================================================= */

(function () {
    const {
        state: AppState,
        on: onAppEvent,
        openModal,
        closeModal,
        confirmAction,
        showToast,
        readFileAsDataUrl,
        resetImagePreview,
        setImagePreview,
        escapeHtml
    } = window.ItaliaTPS;

    let selectedTrophyFile = null;
    let existingTrophyImageUrl = '';

    function parseSeasonsList(seasonsRaw) {
        return String(seasonsRaw || '')
            .split(/[,;|/]+/)
            .map((s) => s.trim())
            .filter(Boolean);
    }

    function renderTrophies() {
        const trophies = Array.isArray(AppState.trophies) ? AppState.trophies : [];

        const totalTitles = trophies.reduce(
            (sum, t) => sum + Math.max(0, Number(t.quantity ?? 0)),
            0
        );

        const totalEl = document.getElementById('trophy-total');
        if (totalEl) {
            totalEl.textContent = String(totalTitles);
        }

        const resultsEl = document.getElementById('trophy-results');
        if (resultsEl) {
            resultsEl.textContent = `${trophies.length} ${trophies.length === 1 ? 'conquista' : 'conquistas'}`;
        }

        const grid = document.getElementById('trophies-grid');
        if (!grid) return;

        if (trophies.length === 0) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <span>♜</span>
                    <strong>Nenhum troféu registrado</strong>
                    <small>As conquistas da Itália aparecerão nesta galeria.</small>
                </div>
            `;
            return;
        }

        grid.innerHTML = trophies
            .map((trophy) => {
                const qty = Math.max(1, Number(trophy.quantity ?? 1));
                const seasonTags = parseSeasonsList(trophy.seasons);
                const hasImage = Boolean(trophy.image_url);

                return `
                    <article class="trophy-card animate-in" data-trophy-id="${escapeHtml(trophy.id)}">
                        <div class="trophy-image">
                            ${
                                hasImage
                                    ? `<img src="${escapeHtml(trophy.image_url)}" alt="${escapeHtml(trophy.name)}">`
                                    : `<span class="trophy-placeholder">♜</span>`
                            }
                        </div>

                        <h3>${escapeHtml(trophy.name)}</h3>

                        ${
                            trophy.description
                                ? `<p>${escapeHtml(trophy.description)}</p>`
                                : ''
                        }

                        <div class="trophy-quantity">
                            <strong>${qty}x</strong>
                            <span>${qty === 1 ? 'TÍTULO CONQUISTADO' : 'TÍTULOS CONQUISTADOS'}</span>
                        </div>

                        ${
                            seasonTags.length > 0
                                ? `
                            <div class="trophy-seasons">
                                ${seasonTags.map((s) => `<span>${escapeHtml(s)}</span>`).join('')}
                            </div>
                        `
                                : ''
                        }

                        ${
                            AppState.isAdmin
                                ? `
                            <div class="trophy-card-actions">
                                <button type="button" data-edit-trophy="${escapeHtml(trophy.id)}">
                                    EDITAR
                                </button>
                                <button type="button" data-delete-trophy="${escapeHtml(trophy.id)}">
                                    EXCLUIR
                                </button>
                            </div>
                        `
                                : ''
                        }
                    </article>
                `;
            })
            .join('');

        bindTrophyActions();
    }

    function bindTrophyActions() {
        const grid = document.getElementById('trophies-grid');
        if (!grid) return;

        grid.querySelectorAll('[data-edit-trophy]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const id = btn.dataset.editTrophy;
                const trophy = AppState.trophies.find((t) => String(t.id) === String(id));
                if (trophy) openTrophyFormModal(trophy);
            });
        });

        grid.querySelectorAll('[data-delete-trophy]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = btn.dataset.deleteTrophy;
                const trophy = AppState.trophies.find((t) => String(t.id) === String(id));
                if (!trophy) return;

                const confirmed = await confirmAction({
                    title: 'Remover troféu?',
                    message: `Deseja excluir "${trophy.name}" da sala de troféus da Itália?`,
                    confirmText: 'EXCLUIR'
                });

                if (!confirmed) return;

                try {
                    await window.ItaliaTPS.db.deleteTrophy(trophy.id);
                    showToast(`Troféu "${trophy.name}" removido.`);
                } catch (err) {
                    console.error('[ItaliaTPS/Trofeus] Erro ao excluir troféu:', err);
                    showToast(err.message || 'Erro ao excluir troféu.', 'error');
                }
            });
        });
    }

    function openTrophyFormModal(trophy = null) {
        if (!AppState.isAdmin) {
            showToast('Acesso restrito à administração.', 'warning');
            return;
        }

        const form = document.getElementById('trophy-form');
        const modalTitle = document.querySelector('#trophy-modal .modal-header h3');
        if (!form) return;

        form.reset();
        selectedTrophyFile = null;
        existingTrophyImageUrl = trophy?.image_url || '';

        document.getElementById('trophy-id').value = trophy?.id ?? '';
        document.getElementById('trophy-name').value = trophy?.name ?? '';
        document.getElementById('trophy-quantity').value = Math.max(1, Number(trophy?.quantity ?? 1));
        document.getElementById('trophy-seasons').value = trophy?.seasons ?? AppState.currentSeason ?? 'S1';
        document.getElementById('trophy-description').value = trophy?.description ?? '';

        if (modalTitle) {
            modalTitle.textContent = trophy ? 'Editar troféu' : 'Adicionar troféu';
        }

        if (existingTrophyImageUrl) {
            setImagePreview('trophy-image-preview', existingTrophyImageUrl, trophy?.name || 'Logo da competição');
        } else {
            resetImagePreview('trophy-image-preview', 'Pré-visualização do logo');
        }

        openModal('trophy-modal');
    }

    async function handleTrophyFileChange(event) {
        const file = event.target?.files?.[0] || null;
        selectedTrophyFile = file;

        if (!file) {
            if (existingTrophyImageUrl) {
                setImagePreview('trophy-image-preview', existingTrophyImageUrl, 'Logo da competição');
            } else {
                resetImagePreview('trophy-image-preview', 'Pré-visualização do logo');
            }
            return;
        }

        if (!file.type.startsWith('image/')) {
            showToast('Selecione um arquivo de imagem válido (PNG, JPG ou WEBP).', 'warning');
            event.target.value = '';
            selectedTrophyFile = null;
            return;
        }

        try {
            const dataUrl = await readFileAsDataUrl(file);
            setImagePreview('trophy-image-preview', dataUrl, file.name);
        } catch (err) {
            console.error('[ItaliaTPS/Trofeus] Erro ao ler preview:', err);
            showToast('Não foi possível pré-visualizar a imagem.', 'error');
        }
    }

    async function handleTrophyFormSubmit(event) {
        event.preventDefault();

        if (!AppState.isAdmin) {
            showToast('Faça login como administrador para salvar.', 'warning');
            return;
        }

        const submitBtn = event.target.querySelector('button[type="submit"]');
        const originalText = submitBtn?.textContent || 'SALVAR TROFÉU';

        const payload = {
            id: document.getElementById('trophy-id').value.trim() || null,
            name: document.getElementById('trophy-name').value.trim(),
            quantity: Math.max(1, Number(document.getElementById('trophy-quantity').value || 1)),
            seasons: document.getElementById('trophy-seasons').value.trim(),
            description: document.getElementById('trophy-description').value.trim(),
            image_url: existingTrophyImageUrl,
            imageFile: selectedTrophyFile
        };

        if (!payload.name || !payload.seasons) {
            showToast('Informe o nome da competição e as temporadas conquistadas.', 'warning');
            return;
        }

        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'SALVANDO...';
            }

            const saved = await window.ItaliaTPS.db.upsertTrophy(payload);
            selectedTrophyFile = null;
            existingTrophyImageUrl = '';
            closeModal('trophy-modal');
            showToast(
                payload.id
                    ? `Troféu "${saved.name}" atualizado!`
                    : `Conquista "${saved.name}" adicionada ao Palmarès!`
            );
        } catch (err) {
            console.error('[ItaliaTPS/Trofeus] Erro ao salvar troféu:', err);
            showToast(err.message || 'Erro ao salvar troféu no Supabase.', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        }
    }

    function initTrofeus() {
        document.getElementById('add-trophy-btn')?.addEventListener('click', () => {
            openTrophyFormModal(null);
        });

        document.getElementById('trophy-image')?.addEventListener('change', handleTrophyFileChange);
        document.getElementById('trophy-form')?.addEventListener('submit', handleTrophyFormSubmit);

        renderTrophies();
    }

    onAppEvent('app:ready', initTrofeus);
    onAppEvent('data:loaded', renderTrophies);
    onAppEvent('trophies:changed', renderTrophies);
    onAppEvent('admin:changed', renderTrophies);
})();
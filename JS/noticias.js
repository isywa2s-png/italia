/* =========================================================
   ITALIA TPS FOOTBALL — JS/noticias.js
   PORTAL DE NOTÍCIAS (NOTIZIE), DESTAQUE, LEITOR E CRUD SUPABASE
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

    let selectedNewsFile = null;
    let existingNewsImageUrl = '';

    function formatFullDate(dateString) {
        if (!dateString) return 'Publicado recentemente';
        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) return 'Publicado recentemente';
        return date.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });
    }

    function ensureNewsReaderModal() {
        let modal = document.getElementById('news-reader-modal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'news-reader-modal';
        modal.innerHTML = `
            <div class="modal-overlay" data-close-reader></div>
            <div class="modal-content modal-large">
                <div class="modal-header">
                    <div>
                        <span class="section-kicker" id="reader-news-category">COMUNICADO</span>
                        <h3 id="reader-news-title">Notícia</h3>
                    </div>
                    <button type="button" class="modal-close" data-close-reader>&times;</button>
                </div>
                <div id="reader-news-body"></div>
            </div>
        `;

        document.body.appendChild(modal);

        modal.querySelectorAll('[data-close-reader]').forEach((el) => {
            el.addEventListener('click', () => closeModal('news-reader-modal'));
        });

        return modal;
    }

    function openNewsReader(article) {
        if (!article) return;
        ensureNewsReaderModal();

        const catEl = document.getElementById('reader-news-category');
        const titleEl = document.getElementById('reader-news-title');
        const bodyEl = document.getElementById('reader-news-body');

        if (catEl) catEl.textContent = String(article.category || 'COMUNICADO').toUpperCase();
        if (titleEl) titleEl.textContent = article.title;

        const paragraphs = String(article.content || '')
            .split(/\n+/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map(
                (p) =>
                    `<p style="color: var(--text-secondary); font-size: 13px; line-height: 1.85; margin-bottom: 14px;">${escapeHtml(p)}</p>`
            )
            .join('');

        if (bodyEl) {
            bodyEl.innerHTML = `
                ${
                    article.image_url
                        ? `<img src="${escapeHtml(article.image_url)}" alt="${escapeHtml(article.title)}" style="width: 100%; max-height: 320px; object-fit: cover; border-radius: 11px; margin-bottom: 18px;">`
                        : ''
                }
                ${
                    article.description
                        ? `<p style="color: var(--text-primary); font-size: 14px; font-weight: 600; line-height: 1.6; margin-bottom: 16px;">${escapeHtml(article.description)}</p>`
                        : ''
                }
                <div style="color: var(--text-muted); font-size: 10px; letter-spacing: 1px; margin-bottom: 18px;">
                    ${escapeHtml(formatFullDate(article.created_at).toUpperCase())} · ITALIA TPS FOOTBALL
                </div>
                <div>${paragraphs}</div>
            `;
        }

        openModal('news-reader-modal');
    }

    function renderFeaturedNews(articles) {
        const container = document.getElementById('featured-news');
        if (!container) return;

        if (!articles.length) {
            container.innerHTML = `
                <div class="featured-news-placeholder">
                    <span>ITALIA TPS</span>
                    <h3>AS NOTÍCIAS DA SELEÇÃO COMEÇAM AQUI.</h3>
                    <p>Os principais acontecimentos da Itália serão publicados neste espaço.</p>
                </div>
            `;
            return;
        }

        const featuredArticle = articles.find((a) => a.featured) || articles[0];
        const cover = featuredArticle.image_url || 'assets/italia.png';
        const summary =
            featuredArticle.description ||
            String(featuredArticle.content || '').slice(0, 175) +
                (String(featuredArticle.content || '').length > 175 ? '...' : '');

        container.innerHTML = `
            <div class="featured-news-content" role="button" tabindex="0" data-read-featured="${escapeHtml(featuredArticle.id)}" style="cursor: pointer;">
                <img src="${escapeHtml(cover)}" alt="${escapeHtml(featuredArticle.title)}">
                <div class="featured-news-info">
                    <span>★ DESTAQUE · ${escapeHtml(featuredArticle.category || 'COMUNICADO').toUpperCase()}</span>
                    <h3>${escapeHtml(featuredArticle.title)}</h3>
                    <p>${escapeHtml(summary)}</p>
                    <small>${escapeHtml(formatFullDate(featuredArticle.created_at))} · Clique para ler</small>
                </div>
            </div>
        `;

        const trigger = container.querySelector('[data-read-featured]');
        trigger?.addEventListener('click', () => openNewsReader(featuredArticle));
        trigger?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openNewsReader(featuredArticle);
            }
        });
    }

    function renderNews() {
        const articles = Array.isArray(AppState.news) ? AppState.news : [];
        renderFeaturedNews(articles);

        const countEl = document.getElementById('news-count');
        if (countEl) {
            countEl.textContent = `${articles.length} ${articles.length === 1 ? 'notícia' : 'notícias'}`;
        }

        const grid = document.getElementById('news-grid');
        if (!grid) return;

        if (articles.length === 0) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <span>▤</span>
                    <strong>Nenhuma notícia publicada</strong>
                    <small>Acompanhe aqui as novidades da seleção.</small>
                </div>
            `;
            return;
        }

        grid.innerHTML = articles
            .map((article) => {
                const cover = article.image_url || 'assets/italia.png';
                const excerpt =
                    article.description ||
                    String(article.content || '').slice(0, 120) +
                        (String(article.content || '').length > 120 ? '...' : '');

                return `
                    <article class="news-card animate-in" data-news-id="${escapeHtml(article.id)}">
                        <div class="news-card-image" role="button" tabindex="0" data-read-news="${escapeHtml(article.id)}" style="cursor: pointer;">
                            <img src="${escapeHtml(cover)}" alt="${escapeHtml(article.title)}">
                        </div>

                        <div class="news-card-content" role="button" tabindex="0" data-read-news="${escapeHtml(article.id)}" style="cursor: pointer;">
                            <span class="news-card-category">${escapeHtml(article.category || 'COMUNICADO').toUpperCase()}</span>
                            <h3>${escapeHtml(article.title)}</h3>
                            <p>${escapeHtml(excerpt)}</p>
                            <small>${escapeHtml(formatFullDate(article.created_at))}</small>
                        </div>

                        ${
                            AppState.isAdmin
                                ? `
                            <div class="news-card-actions">
                                <button type="button" data-edit-news="${escapeHtml(article.id)}">
                                    EDITAR
                                </button>
                                <button type="button" data-delete-news="${escapeHtml(article.id)}">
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

        bindNewsActions();
    }

    function bindNewsActions() {
        const grid = document.getElementById('news-grid');
        if (!grid) return;

        grid.querySelectorAll('[data-read-news]').forEach((el) => {
            el.addEventListener('click', () => {
                const id = el.dataset.readNews;
                const article = AppState.news.find((n) => String(n.id) === String(id));
                if (article) openNewsReader(article);
            });
        });

        grid.querySelectorAll('[data-edit-news]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.dataset.editNews;
                const article = AppState.news.find((n) => String(n.id) === String(id));
                if (article) openNewsFormModal(article);
            });
        });

        grid.querySelectorAll('[data-delete-news]').forEach((btn) => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const id = btn.dataset.deleteNews;
                const article = AppState.news.find((n) => String(n.id) === String(id));
                if (!article) return;

                const confirmed = await confirmAction({
                    title: 'Excluir notícia?',
                    message: `Deseja remover "${article.title}" do portal da Itália?`,
                    confirmText: 'EXCLUIR'
                });

                if (!confirmed) return;

                try {
                    await window.ItaliaTPS.db.deleteNews(article.id);
                    showToast('Notícia excluída.');
                } catch (err) {
                    console.error('[ItaliaTPS/Noticias] Erro ao excluir notícia:', err);
                    showToast(err.message || 'Erro ao excluir notícia.', 'error');
                }
            });
        });
    }

    function openNewsFormModal(article = null) {
        if (!AppState.isAdmin) {
            showToast('Acesso restrito à administração.', 'warning');
            return;
        }

        const form = document.getElementById('news-form');
        const modalTitle = document.querySelector('#news-modal .modal-header h3');
        if (!form) return;

        form.reset();
        selectedNewsFile = null;
        existingNewsImageUrl = article?.image_url || '';

        document.getElementById('news-id').value = article?.id ?? '';
        document.getElementById('news-title').value = article?.title ?? '';
        document.getElementById('news-description').value = article?.description ?? '';
        document.getElementById('news-content').value = article?.content ?? '';
        document.getElementById('news-category').value = article?.category ?? 'Comunicado';
        document.getElementById('news-featured').value = article?.featured ? 'true' : 'false';

        if (modalTitle) {
            modalTitle.textContent = article ? 'Editar notícia' : 'Publicar notícia';
        }

        if (existingNewsImageUrl) {
            setImagePreview('news-image-preview', existingNewsImageUrl, article?.title || 'Imagem da notícia');
        } else {
            resetImagePreview('news-image-preview', 'Pré-visualização da imagem');
        }

        openModal('news-modal');
    }

    async function handleNewsFileChange(event) {
        const file = event.target?.files?.[0] || null;
        selectedNewsFile = file;

        if (!file) {
            if (existingNewsImageUrl) {
                setImagePreview('news-image-preview', existingNewsImageUrl, 'Imagem da notícia');
            } else {
                resetImagePreview('news-image-preview', 'Pré-visualização da imagem');
            }
            return;
        }

        if (!file.type.startsWith('image/')) {
            showToast('Selecione uma imagem válida (PNG, JPG ou WEBP).', 'warning');
            event.target.value = '';
            selectedNewsFile = null;
            return;
        }

        try {
            const dataUrl = await readFileAsDataUrl(file);
            setImagePreview('news-image-preview', dataUrl, file.name);
        } catch (err) {
            console.error('[ItaliaTPS/Noticias] Erro ao ler preview:', err);
            showToast('Não foi possível pré-visualizar a imagem.', 'error');
        }
    }

    async function handleNewsFormSubmit(event) {
        event.preventDefault();

        if (!AppState.isAdmin) {
            showToast('Faça login como administrador para publicar.', 'warning');
            return;
        }

        const submitBtn = event.target.querySelector('button[type="submit"]');
        const originalText = submitBtn?.textContent || 'PUBLICAR NOTÍCIA';

        const payload = {
            id: document.getElementById('news-id').value.trim() || null,
            title: document.getElementById('news-title').value.trim(),
            description: document.getElementById('news-description').value.trim(),
            content: document.getElementById('news-content').value.trim(),
            category: document.getElementById('news-category').value,
            featured: document.getElementById('news-featured').value === 'true',
            image_url: existingNewsImageUrl,
            imageFile: selectedNewsFile
        };

        if (!payload.title || !payload.content) {
            showToast('Informe o título e o conteúdo da notícia.', 'warning');
            return;
        }

        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'PUBLICANDO...';
            }

            await window.ItaliaTPS.db.upsertNews(payload);
            selectedNewsFile = null;
            existingNewsImageUrl = '';
            closeModal('news-modal');
            showToast(
                payload.id
                    ? 'Notícia atualizada com sucesso!'
                    : 'Notícia publicada no portal da Itália!'
            );
        } catch (err) {
            console.error('[ItaliaTPS/Noticias] Erro ao publicar notícia:', err);
            showToast(err.message || 'Erro ao salvar notícia no Supabase.', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
            }
        }
    }

    function initNoticias() {
        document.getElementById('add-news-btn')?.addEventListener('click', () => {
            openNewsFormModal(null);
        });

        document.getElementById('news-image')?.addEventListener('change', handleNewsFileChange);
        document.getElementById('news-form')?.addEventListener('submit', handleNewsFormSubmit);

        renderNews();
    }

    onAppEvent('app:ready', initNoticias);
    onAppEvent('data:loaded', renderNews);
    onAppEvent('news:changed', renderNews);
    onAppEvent('admin:changed', renderNews);
})();
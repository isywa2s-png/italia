/* =========================================================
   ITALIA TPS FOOTBALL — JS/supabase.js
   CLIENTE SUPABASE, CAMADA DE DADOS ONLINE E STORAGE
========================================================= */

(function () {
    const {
        state: AppState,
        on: onAppEvent,
        emit: emitAppEvent,
        hideLoadingScreen,
        showToast,
        syncSeasonLabels
    } = window.ItaliaTPS;

    const SUPABASE_URL = 'https://lngpjxzkzelthrfirorm.supabase.co';
    const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_owFFhvt5w3GOHADGBRVSew_feAGguoE';
    const STORAGE_BUCKET = 'italia-assets';

    let supabaseClient = null;
    let isLoadingAll = false;

    function getSupabaseClient() {
        if (supabaseClient) return supabaseClient;

        if (window.supabase && typeof window.supabase.createClient === 'function') {
            supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true
                }
            });
        } else {
            console.error('[ItaliaTPS/Supabase] SDK do Supabase não encontrado no window.');
        }

        return supabaseClient;
    }

    function dataUrlToBlob(dataUrl) {
        const parts = String(dataUrl).split(',');
        if (parts.length < 2) return null;

        const mimeMatch = parts[0].match(/data:(.*?);base64/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
        const binary = atob(parts[1]);
        const len = binary.length;
        const bytes = new Uint8Array(len);

        for (let i = 0; i < len; i++) {
            bytes[i] = binary.charCodeAt(i);
        }

        return new Blob([bytes], { type: mimeType });
    }

    async function uploadImageAsset(source, folder = 'uploads') {
        if (!source) return '';

        if (
            typeof source === 'string' &&
            (source.startsWith('http://') || source.startsWith('https://') || source.startsWith('assets/'))
        ) {
            return source;
        }

        let fileOrBlob = null;
        let ext = 'png';

        if (source instanceof File) {
            fileOrBlob = source;
            const nameParts = source.name.split('.');
            if (nameParts.length > 1) {
                ext = nameParts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
            }
        } else if (source instanceof Blob) {
            fileOrBlob = source;
            ext = (source.type.split('/')[1] || 'png').replace(/[^a-z0-9]/g, '');
        } else if (typeof source === 'string' && source.startsWith('data:image/')) {
            const mimeMatch = source.match(/data:image\/([a-zA-Z0-9+.-]+);base64/);
            ext = (mimeMatch ? mimeMatch[1] : 'png').replace(/[^a-z0-9]/g, '');
            fileOrBlob = dataUrlToBlob(source);
        }

        if (!fileOrBlob) {
            return typeof source === 'string' ? source : '';
        }

        const client = getSupabaseClient();
        if (!client) {
            return typeof source === 'string' ? source : '';
        }

        const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const filePath = `${folder}/${uniqueName}`;

        const { error: uploadError } = await client.storage
            .from(STORAGE_BUCKET)
            .upload(filePath, fileOrBlob, {
                cacheControl: '3600',
                upsert: false
            });

        if (uploadError) {
            console.warn('[ItaliaTPS/Storage] Falha no upload para bucket:', uploadError.message);
            if (typeof source === 'string' && source.startsWith('data:image/')) {
                return source;
            }
            throw uploadError;
        }

        const { data: publicData } = client.storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(filePath);

        return publicData?.publicUrl || '';
    }

    function normalizeClubInfo(row) {
        return {
            id: row?.id ?? 1,
            name: row?.name ?? 'Itália TPS',
            country: row?.country ?? 'Itália',
            continent: row?.continent ?? 'Europa',
            modality: row?.modality ?? 'TPS Futebol de Rua',
            president: row?.president ?? 'Koee_annaa',
            admin: row?.admin ?? 'Lemos',
            season: row?.season ?? 'S1'
        };
    }

    function normalizePlayer(row) {
        return {
            id: row.id,
            name: row.name ?? '',
            team: row.team ?? '',
            number: Number(row.number ?? 0),
            position: row.position ?? 'Meia',
            nationality: row.nationality ?? 'Italiana',
            callup: row.callup ?? 'convocado',
            status: row.status ?? 'ativo',
            games: Number(row.games ?? 0),
            goals: Number(row.goals ?? 0),
            assists: Number(row.assists ?? 0),
            created_at: row.created_at ?? null
        };
    }

    function normalizeTeamStats(row) {
        return {
            id: row?.id ?? 1,
            season: row?.season ?? AppState.currentSeason ?? 'S1',
            matches: Number(row?.matches ?? 0),
            wins: Number(row?.wins ?? 0),
            draws: Number(row?.draws ?? 0),
            losses: Number(row?.losses ?? 0),
            goals_for: Number(row?.goals_for ?? 0),
            goals_against: Number(row?.goals_against ?? 0)
        };
    }

    function normalizeSeason(row) {
        return {
            id: row.id,
            code: row.code ?? row.season ?? 'S1',
            description: row.description ?? '',
            status: row.status ?? 'encerrada',
            players_count: Number(row.players_count ?? 0),
            matches: Number(row.matches ?? 0),
            wins: Number(row.wins ?? 0),
            goals_for: Number(row.goals_for ?? 0),
            trophies: Number(row.trophies ?? 0),
            created_at: row.created_at ?? null
        };
    }

    function normalizeTrophy(row) {
        return {
            id: row.id,
            name: row.name ?? '',
            image_url: row.image_url ?? row.image ?? '',
            quantity: Number(row.quantity ?? 1),
            seasons: row.seasons ?? '',
            description: row.description ?? '',
            created_at: row.created_at ?? null
        };
    }

    function normalizeNews(row) {
        return {
            id: row.id,
            title: row.title ?? '',
            description: row.description ?? '',
            content: row.content ?? '',
            image_url: row.image_url ?? row.image ?? '',
            category: row.category ?? 'Comunicado',
            featured: Boolean(row.featured),
            created_at: row.created_at ?? null
        };
    }

    async function safeSelect(queryPromise, tableName) {
        try {
            const res = await queryPromise;
            if (res.error) {
                console.warn(`[ItaliaTPS/Supabase] Aviso na tabela "${tableName}":`, res.error.message);
                return { data: null, error: res.error };
            }
            return { data: res.data, error: null };
        } catch (err) {
            console.warn(`[ItaliaTPS/Supabase] Exceção na tabela "${tableName}":`, err);
            return { data: null, error: err };
        }
    }

    async function loadAllData(showErrors = false) {
        if (isLoadingAll) return AppState;
        isLoadingAll = true;

        const client = getSupabaseClient();
        if (!client) {
            isLoadingAll = false;
            hideLoadingScreen();
            emitAppEvent('data:loaded', { state: AppState });
            return AppState;
        }

        try {
            const [
                clubRes,
                playersRes,
                statsRes,
                seasonsRes,
                trophiesRes,
                newsRes
            ] = await Promise.all([
                safeSelect(client.from('club_info').select('*').limit(1).maybeSingle(), 'club_info'),
                safeSelect(client.from('players').select('*').order('number', { ascending: true }), 'players'),
                safeSelect(client.from('team_stats').select('*').order('id', { ascending: true }).limit(1).maybeSingle(), 'team_stats'),
                safeSelect(client.from('seasons').select('*').order('id', { ascending: false }), 'seasons'),
                safeSelect(client.from('trophies').select('*').order('id', { ascending: false }), 'trophies'),
                safeSelect(client.from('news').select('*').order('id', { ascending: false }), 'news')
            ]);

            const club = normalizeClubInfo(clubRes.data);
            AppState.clubInfo = club;
            syncSeasonLabels(club.season);

            if (Array.isArray(playersRes.data)) {
                AppState.players = playersRes.data.map(normalizePlayer);
            }
            if (statsRes.data) {
                AppState.teamStats = normalizeTeamStats(statsRes.data);
            }
            if (Array.isArray(seasonsRes.data)) {
                AppState.seasons = seasonsRes.data.map(normalizeSeason);
            }
            if (Array.isArray(trophiesRes.data)) {
                AppState.trophies = trophiesRes.data.map(normalizeTrophy);
            }
            if (Array.isArray(newsRes.data)) {
                AppState.news = newsRes.data.map(normalizeNews);
            }

            const hadAnyError = [clubRes, playersRes, statsRes, seasonsRes, trophiesRes, newsRes].some((r) => r.error);
            if (hadAnyError && showErrors) {
                showToast('Alguns dados não puderam ser carregados do Supabase.', 'warning');
            }

            emitAppEvent('data:loaded', { state: AppState });
            return AppState;
        } catch (err) {
            console.error('[ItaliaTPS/Supabase] Erro ao carregar dados:', err);
            if (showErrors) {
                showToast('Erro ao sincronizar dados com o Supabase.', 'error');
            }
            emitAppEvent('data:loaded', { state: AppState });
            return AppState;
        } finally {
            isLoadingAll = false;
            hideLoadingScreen();
        }
    }

    const SupabaseDB = {
        async updateClubInfo(payload) {
            const client = getSupabaseClient();
            const currentId = AppState.clubInfo?.id ?? 1;

            const cleanData = {
                name: payload.name ?? AppState.clubInfo.name,
                country: payload.country ?? AppState.clubInfo.country,
                continent: payload.continent ?? AppState.clubInfo.continent,
                modality: payload.modality ?? AppState.clubInfo.modality,
                president: payload.president ?? AppState.clubInfo.president,
                admin: payload.admin ?? AppState.clubInfo.admin,
                season: payload.season ?? AppState.currentSeason
            };

            const { data, error } = await client
                .from('club_info')
                .upsert({ id: currentId, ...cleanData }, { onConflict: 'id' })
                .select()
                .single();

            if (error) throw error;

            AppState.clubInfo = normalizeClubInfo(data);
            syncSeasonLabels(AppState.clubInfo.season);
            emitAppEvent('club:updated', { clubInfo: AppState.clubInfo });
            return AppState.clubInfo;
        },

        async upsertPlayer(playerData) {
            const client = getSupabaseClient();

            const rowPayload = {
                name: String(playerData.name || '').trim(),
                team: String(playerData.team || '').trim(),
                number: Number(playerData.number || 0),
                position: String(playerData.position || 'Meia').trim(),
                nationality: String(playerData.nationality || 'Italiana').trim() || 'Italiana',
                callup: playerData.callup === 'nao-convocado' ? 'nao-convocado' : 'convocado',
                status: playerData.status === 'inativo' ? 'inativo' : 'ativo',
                games: Math.max(0, Number(playerData.games || 0)),
                goals: Math.max(0, Number(playerData.goals || 0)),
                assists: Math.max(0, Number(playerData.assists || 0))
            };

            let query;
            if (playerData.id) {
                query = client
                    .from('players')
                    .update(rowPayload)
                    .eq('id', playerData.id)
                    .select()
                    .single();
            } else {
                query = client
                    .from('players')
                    .insert(rowPayload)
                    .select()
                    .single();
            }

            const { data, error } = await query;
            if (error) throw error;

            const saved = normalizePlayer(data);
            const idx = AppState.players.findIndex((p) => String(p.id) === String(saved.id));
            if (idx >= 0) {
                AppState.players[idx] = saved;
            } else {
                AppState.players.push(saved);
            }

            AppState.players.sort((a, b) => a.number - b.number);
            emitAppEvent('players:changed', { players: AppState.players });
            return saved;
        },

        async deletePlayer(playerId) {
            const client = getSupabaseClient();
            const { error } = await client
                .from('players')
                .delete()
                .eq('id', playerId);

            if (error) throw error;

            AppState.players = AppState.players.filter((p) => String(p.id) !== String(playerId));
            emitAppEvent('players:changed', { players: AppState.players });
        },

        async saveTeamStats(statsData) {
            const client = getSupabaseClient();
            const currentId = AppState.teamStats?.id ?? 1;

            const rowPayload = {
                id: currentId,
                season: AppState.currentSeason,
                matches: Math.max(0, Number(statsData.matches || 0)),
                wins: Math.max(0, Number(statsData.wins || 0)),
                draws: Math.max(0, Number(statsData.draws || 0)),
                losses: Math.max(0, Number(statsData.losses || 0)),
                goals_for: Math.max(0, Number(statsData.goals_for || 0)),
                goals_against: Math.max(0, Number(statsData.goals_against || 0))
            };

            const { data, error } = await client
                .from('team_stats')
                .upsert(rowPayload, { onConflict: 'id' })
                .select()
                .single();

            if (error) throw error;

            AppState.teamStats = normalizeTeamStats(data);
            emitAppEvent('stats:changed', { teamStats: AppState.teamStats });
            return AppState.teamStats;
        },

        async advanceSeason(description = '') {
            const client = getSupabaseClient();

            const currentCode = AppState.currentSeason || 'S1';
            const matchNum = currentCode.match(/(\d+)/);
            const nextNum = matchNum ? Number(matchNum[1]) + 1 : AppState.seasons.length + 2;
            const nextCode = `S${nextNum}`;

            const totalTrophies = AppState.trophies.reduce((acc, t) => acc + Number(t.quantity || 0), 0);

            const archivePayload = {
                code: currentCode,
                description: description || `Temporada ${currentCode} encerrada pela administração da Itália TPS.`,
                status: 'encerrada',
                players_count: AppState.players.length,
                matches: Number(AppState.teamStats.matches || 0),
                wins: Number(AppState.teamStats.wins || 0),
                goals_for: Number(AppState.teamStats.goals_for || 0),
                trophies: totalTrophies
            };

            const { data: archivedRow, error: archiveError } = await client
                .from('seasons')
                .insert(archivePayload)
                .select()
                .single();

            if (archiveError) throw archiveError;

            await this.updateClubInfo({ season: nextCode });

            await this.saveTeamStats({
                matches: 0,
                wins: 0,
                draws: 0,
                losses: 0,
                goals_for: 0,
                goals_against: 0
            });

            const archivedNormalized = normalizeSeason(archivedRow);
            AppState.seasons = [archivedNormalized, ...AppState.seasons];
            syncSeasonLabels(nextCode);

            emitAppEvent('seasons:changed', {
                currentSeason: nextCode,
                seasons: AppState.seasons
            });

            return { archived: archivedNormalized, nextSeason: nextCode };
        },

        async upsertTrophy(trophyData) {
            const client = getSupabaseClient();

            let finalImageUrl = trophyData.image_url || '';
            if (trophyData.imageFile || (typeof finalImageUrl === 'string' && finalImageUrl.startsWith('data:image/'))) {
                finalImageUrl = await uploadImageAsset(trophyData.imageFile || finalImageUrl, 'trophies');
            }

            const rowPayload = {
                name: String(trophyData.name || '').trim(),
                image_url: finalImageUrl,
                quantity: Math.max(1, Number(trophyData.quantity || 1)),
                seasons: String(trophyData.seasons || '').trim(),
                description: String(trophyData.description || '').trim()
            };

            let query;
            if (trophyData.id) {
                query = client
                    .from('trophies')
                    .update(rowPayload)
                    .eq('id', trophyData.id)
                    .select()
                    .single();
            } else {
                query = client
                    .from('trophies')
                    .insert(rowPayload)
                    .select()
                    .single();
            }

            const { data, error } = await query;
            if (error) throw error;

            const saved = normalizeTrophy(data);
            const idx = AppState.trophies.findIndex((t) => String(t.id) === String(saved.id));
            if (idx >= 0) {
                AppState.trophies[idx] = saved;
            } else {
                AppState.trophies.unshift(saved);
            }

            emitAppEvent('trophies:changed', { trophies: AppState.trophies });
            return saved;
        },

        async deleteTrophy(trophyId) {
            const client = getSupabaseClient();
            const { error } = await client
                .from('trophies')
                .delete()
                .eq('id', trophyId);

            if (error) throw error;

            AppState.trophies = AppState.trophies.filter((t) => String(t.id) !== String(trophyId));
            emitAppEvent('trophies:changed', { trophies: AppState.trophies });
        },

        async upsertNews(newsData) {
            const client = getSupabaseClient();

            let finalImageUrl = newsData.image_url || '';
            if (newsData.imageFile || (typeof finalImageUrl === 'string' && finalImageUrl.startsWith('data:image/'))) {
                finalImageUrl = await uploadImageAsset(newsData.imageFile || finalImageUrl, 'news');
            }

            const isFeatured = newsData.featured === true || newsData.featured === 'true';

            if (isFeatured) {
                await client.from('news').update({ featured: false }).eq('featured', true);
            }

            const rowPayload = {
                title: String(newsData.title || '').trim(),
                description: String(newsData.description || '').trim(),
                content: String(newsData.content || '').trim(),
                image_url: finalImageUrl,
                category: String(newsData.category || 'Comunicado').trim(),
                featured: isFeatured
            };

            let query;
            if (newsData.id) {
                query = client
                    .from('news')
                    .update(rowPayload)
                    .eq('id', newsData.id)
                    .select()
                    .single();
            } else {
                query = client
                    .from('news')
                    .insert(rowPayload)
                    .select()
                    .single();
            }

            const { data, error } = await query;
            if (error) throw error;

            await loadAllData(false);
            emitAppEvent('news:changed', { news: AppState.news });
            return normalizeNews(data);
        },

        async deleteNews(newsId) {
            const client = getSupabaseClient();
            const { error } = await client
                .from('news')
                .delete()
                .eq('id', newsId);

            if (error) throw error;

            AppState.news = AppState.news.filter((n) => String(n.id) !== String(newsId));
            emitAppEvent('news:changed', { news: AppState.news });
        }
    };

    let realtimeChannel = null;

    function subscribeRealtimeUpdates() {
        const client = getSupabaseClient();
        if (!client || realtimeChannel) return;

        try {
            realtimeChannel = client
                .channel('italia-tps-live')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'club_info' }, () => loadAllData(false))
                .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => loadAllData(false))
                .on('postgres_changes', { event: '*', schema: 'public', table: 'team_stats' }, () => loadAllData(false))
                .on('postgres_changes', { event: '*', schema: 'public', table: 'seasons' }, () => loadAllData(false))
                .on('postgres_changes', { event: '*', schema: 'public', table: 'trophies' }, () => loadAllData(false))
                .on('postgres_changes', { event: '*', schema: 'public', table: 'news' }, () => loadAllData(false))
                .subscribe();
        } catch (err) {
            console.warn('[ItaliaTPS/Realtime] Não foi possível assinar canal em tempo real:', err);
        }
    }

    window.ItaliaTPS.db = SupabaseDB;
    window.ItaliaTPS.reloadAll = loadAllData;

    async function initSupabaseLayer() {
        getSupabaseClient();
        await loadAllData(false);
        subscribeRealtimeUpdates();
    }

    onAppEvent('app:ready', initSupabaseLayer);
})();
/*
 * Mi Anime · metadata.js
 * Busca datos y portadas de un anime por su título en servicios públicos y gratuitos:
 *   Anime y manga → AniList
 *   Series  → TVmaze (y TMDB si pones tu clave gratuita en Personalizar)
 *   Películas → TMDB (con clave) o iTunes
 *   Anime   → AniList y Jikan (MyAnimeList)
 *   Anime  → AniList (manga coreano)
 * Todo se normaliza al mismo formato. Las funciones de lectura son puras para poder probarlas.
 */
'use strict';

const META_TIMEOUT = 9000;
const COUNTRY_ES = {
    JP: 'Japón', KR: 'Corea del Sur', CN: 'China', TW: 'Taiwán', TH: 'Tailandia', US: 'Estados Unidos', GB: 'Reino Unido',
    ES: 'España', MX: 'México', PH: 'Filipinas', AR: 'Argentina', FR: 'Francia', DE: 'Alemania', IT: 'Italia', IN: 'India', VN: 'Vietnam',
    Japan: 'Japón', 'Korea, Republic of': 'Corea del Sur', 'South Korea': 'Corea del Sur', Korea: 'Corea del Sur', China: 'China', Taiwan: 'Taiwán',
    Thailand: 'Tailandia', 'United States': 'Estados Unidos', 'United Kingdom': 'Reino Unido', Spain: 'España', Mexico: 'México', Philippines: 'Filipinas'
};
const GENRE_ES = {
    action: 'acción', adventure: 'aventura', comedy: 'comedia', drama: 'drama', fantasy: 'fantasía', romance: 'romance', horror: 'terror',
    mystery: 'misterio', 'sci-fi': 'ciencia ficción', 'science-fiction': 'ciencia ficción', 'science fiction': 'ciencia ficción',
    'slice of life': 'recuentos de la vida', sports: 'deportes', supernatural: 'sobrenatural', thriller: 'suspense', psychological: 'psicológico',
    music: 'música', historical: 'histórico', history: 'histórico', school: 'escolar', mecha: 'mecha', crime: 'crimen', family: 'familiar',
    'boys love': 'BL', 'boys\' love': 'BL', 'shounen ai': 'BL', yaoi: 'BL', 'shonen-ai': 'BL', bl: 'BL', 'gay romance': 'BL', medical: 'médico',
    war: 'bélico', western: 'western', anime: 'anime', 'young adult fiction': 'juvenil', fiction: 'ficción', 'legal': 'legal', ecchi: 'ecchi',
    'mahou shoujo': 'magical girl', shounen: 'shonen', shoujo: 'shojo', seinen: 'seinen', josei: 'josei', isekai: 'isekai', 'martial arts': 'artes marciales'
};
// tagkit.js (si está cargado) conoce muchas más etiquetas: tropos, tono, ambientación…
const translateGenre = g => GENRE_ES[String(g).trim().toLowerCase()] || (typeof translateTagName === 'function' ? translateTagName(g) : String(g).trim().toLowerCase());
const stripHtml = s => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
const httpsUrl = u => (u ? String(u).replace(/^http:\/\//i, 'https://') : '');
const yearOf = d => { const y = parseInt(String(d || '').slice(0, 4), 10); return y > 1000 ? y : ''; };
function genreFields(genres) {
    const list = [...new Set((genres || []).map(translateGenre).filter(Boolean))];
    return { tags: list.slice(0, 12).join(', '), genre: list.filter(g => g !== 'BL').slice(0, 2).map(g => g.charAt(0).toUpperCase() + g.slice(1)).join(', '), bl: list.includes('BL') };
}

const LANG_ES = { en: 'Inglés', es: 'Español', ja: 'Japonés', ko: 'Coreano', zh: 'Chino', cn: 'Chino (cantonés)', th: 'Tailandés', tl: 'Filipino', fr: 'Francés', de: 'Alemán', it: 'Italiano', pt: 'Portugués', hi: 'Hindi', vi: 'Vietnamita', id: 'Indonesio', ru: 'Ruso',
    english: 'Inglés', spanish: 'Español', japanese: 'Japonés', korean: 'Coreano', chinese: 'Chino', thai: 'Tailandés', french: 'Francés', german: 'Alemán', italian: 'Italiano', portuguese: 'Portugués', mandarin: 'Chino' };
const languageEs = l => LANG_ES[String(l || '').trim().toLowerCase()] || '';
const SOURCE_ES = { manga: 'Manga', 'light novel': 'Novela ligera', light_novel: 'Novela ligera', novel: 'Novela', 'web novel': 'Novela web', web_novel: 'Novela web', 'visual novel': 'Novela visual', visual_novel: 'Novela visual', original: 'Original', 'video game': 'Videojuego', video_game: 'Videojuego',
    game: 'Videojuego', 'web manga': 'Manga web', '4-koma manga': 'Manga', 'live action': 'Imagen real', anime: 'Anime', comic: 'Cómic', 'picture book': 'Libro ilustrado' };
const basedOnEs = x => SOURCE_ES[String(x || '').trim().toLowerCase()] || '';
/** "24 min per ep" / "1 hr 30 min" → minutos. */
function minutesFrom(text) {
    const t = String(text || '').toLowerCase();
    const h = (t.match(/(\d+)\s*hr/) || [])[1], m = (t.match(/(\d+)\s*min/) || [])[1];
    return (Number(h) || 0) * 60 + (Number(m) || 0);
}
const scoreOf = (n, scale = 10) => { const v = Number(n); return v > 0 ? Math.round((v * 10 / scale) * 10) / 10 : ''; };
/** Fecha ISO (AAAA-MM-DD) o '' a partir de un texto o de {year, month, day} (AniList). Sin mes o día no se inventa nada. */
function isoDate(v) {
    if (v && typeof v === 'object') {
        if (!v.year || !v.month || !v.day) return '';
        return `${v.year}-${String(v.month).padStart(2, '0')}-${String(v.day).padStart(2, '0')}`;
    }
    const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
}
const cleanUrl = u => (/^https?:\/\//i.test(String(u || '')) ? String(u).trim() : '');

// ---------- Lectores de cada servicio (puros) ----------
const ANILIST_QUERY = `query ($q: String, $type: MediaType) {
  Page(perPage: 8) {
    media(search: $q, type: $type, sort: SEARCH_MATCH) {
      id format countryOfOrigin episodes duration status source averageScore siteUrl season seasonYear
      title { romaji english native }
      startDate { year month day }
      endDate { year month day }
      description(asHtml: false)
      genres
      tags { name rank isGeneralSpoiler }
      coverImage { large extraLarge }
      bannerImage
      trailer { id site }
      relations { edges { relationType node { id } } }
      studios(isMain: true) { nodes { name } }
      staff(perPage: 14) { edges { role node { name { full } image { large } } } }
      characters(perPage: 16, sort: [ROLE, RELEVANCE]) { edges { role node { name { full } image { large } } voiceActors(language: JAPANESE) { name { full } image { large } } } }
    }
  }
}`;
const STATUS_ES = { FINISHED: 'Finalizado', RELEASING: 'En emisión', NOT_YET_RELEASED: 'Por estrenar', CANCELLED: 'Cancelado', HIATUS: 'En pausa' };
const FORMAT_ES = { TV: 'Serie', TV_SHORT: 'Serie corta', MOVIE: 'Película', SPECIAL: 'Especial', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Musical' };
function parseAniList(json) {
    const list = (((json || {}).data || {}).Page || {}).media || [];
    return list.map(m => {
        const tags = (m.tags || []).filter(t => t.rank >= 55 && !t.isGeneralSpoiler).map(t => t.name);
        const g = genreFields([...(m.genres || []), ...tags]);
        const staff = (m.staff || {}).edges || [];
        // Dirección: "Director" y "Chief Director" (no los ayudantes, de sonido, etc.)
        const dirs = staff.filter(e => /^(chief )?director$/i.test(String(e.role).trim()) && e.node && e.node.name).slice(0, 3);
        const voiced = ((m.characters || {}).edges || []).filter(e => (e.voiceActors || [])[0]);
        const cast = [...voiced.filter(e => e.role === 'MAIN'), ...voiced.filter(e => e.role !== 'MAIN')].slice(0, 8);
        const noDefault = u => httpsUrl(u || '').replace(/.*\/default\.jpg$/, '');
        const people = [
            ...cast.map(e => metaPerson(e.voiceActors[0].name.full, 'actor', noDefault((e.voiceActors[0].image || {}).large), { character: e.node.name.full, characterRole: e.role === 'MAIN' ? 'protagonista' : 'secundario', characterImage: noDefault((e.node.image || {}).large) })),
            ...dirs.map(e => metaPerson(e.node.name.full, 'director', noDefault((e.node.image || {}).large)))
        ];
        return {
            source: 'anilist', sourceLabel: 'AniList', externalId: m.id, anilistId: m.id,
            title: m.title.english || m.title.romaji, altTitle: [m.title.english ? m.title.romaji : '', m.title.native].filter(Boolean).join(' · '),
            year: (m.startDate || {}).year || m.seasonYear || '', airStatus: STATUS_ES[m.status] || '', animeFormat: FORMAT_ES[m.format] || '',
            runtime: Number(m.duration) || '', basedOn: basedOnEs(m.source), score: scoreOf(m.averageScore, 100), officialUrl: cleanUrl(m.siteUrl),
            synopsis: stripHtml(m.description).slice(0, 1500),
            cover: (m.coverImage || {}).large || '', coverLarge: (m.coverImage || {}).extraLarge || (m.coverImage || {}).large || '', banner: httpsUrl(m.bannerImage || ''),
            trailerId: m.trailer && /youtube/i.test(m.trailer.site || '') ? String(m.trailer.id || '') : '',
            relations: ((m.relations || {}).edges || []).filter(e => e && e.node && (e.relationType === 'PREQUEL' || e.relationType === 'SEQUEL')).map(e => ({ type: e.relationType, id: e.node.id })),
            country: COUNTRY_ES[m.countryOfOrigin] || '', totalEpisodes: m.episodes || 0,
            studio: (((m.studios || {}).nodes || [])[0] || {}).name || '',
            actors: cast.map(e => e.voiceActors[0].name.full).join(', '), directors: dirs.map(e => e.node.name.full).join(', '),
            ...g, people: people.filter(p => p.name)
        };
    });
}
/**
 * Personas que trae una fuente, con su foto y el personaje que interpretan:
 * [{ name, role: 'actor' | 'author' | 'director', image, character, characterRole, characterImage }]
 */
const metaPerson = (name, role, image, extra = {}) => ({ name: String(name || '').trim(), role, image: httpsUrl(image), ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== '')) });


/** Une etiquetas ya escritas ("a, b") con más (lista) sin repetir; máx. 14. */
function joinTags(current, extra) {
    const seen = new Set(), out = [];
    [...String(current || '').split(','), ...extra].map(x => String(x).trim()).filter(Boolean).forEach(t => { const k = t.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(t); } });
    return out.slice(0, 14).join(', ');
}

// ---------- Peticiones ----------
async function getJson(url, { fetchFn = fetch, ...init } = {}) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), META_TIMEOUT) : null;
    try {
        const res = await fetchFn(url, { ...init, ...(ctrl ? { signal: ctrl.signal } : {}) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally { if (timer) clearTimeout(timer); }
}
const enc = encodeURIComponent;
/** Fuentes de datos de animes: [{ id, label, run(query) }]. */
function metadataSources(type, { fetchFn = fetch } = {}) {
    const opts = { fetchFn };
    const anilist = mediaType => q => getJson('https://graphql.anilist.co', {
        ...opts, method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: ANILIST_QUERY, variables: { q, type: mediaType } })
    }).then(parseAniList);
    if (type === 'anime') return [{ id: 'anilist', label: 'AniList', run: anilist('ANIME') }];
    return [];
}
/** Busca en todas las fuentes del tipo a la vez. Devuelve { results, errors }. */
async function searchMetadata(type, query, opts = {}) {
    const sources = metadataSources(type, opts);
    const settled = await Promise.allSettled(sources.map(s => s.run(query)));
    const results = [], errors = [];
    settled.forEach((r, i) => (r.status === 'fulfilled' ? results.push(...r.value.slice(0, 8)) : errors.push(sources[i].label)));
    // Intercala las fuentes para que las primeras de cada una salgan arriba
    const bySource = new Map();
    results.forEach(r => { if (!bySource.has(r.source)) bySource.set(r.source, []); bySource.get(r.source).push(r); });
    const mixed = [];
    for (let i = 0; i < 8; i++) bySource.forEach(list => { if (list[i]) mixed.push(list[i]); });
    return { results: collapseSeasons(mixed), errors };
}

// ---------- Temporadas: todas las de un anime en una sola ficha ----------
/** Quita de los resultados las temporadas que tienen una precuela también en la lista: salen bajo la primera (`seasonCount`). */
function collapseSeasons(list) {
    const byId = new Map(list.filter(r => r.anilistId).map(r => [r.anilistId, r]));
    const prequel = r => (r.relations || []).map(e => e.type === 'PREQUEL' && byId.get(e.id)).find(Boolean);
    const rootOf = r => { let cur = r, guard = 0; while (prequel(cur) && guard++ < 20) cur = prequel(cur); return cur; };
    const out = [];
    list.forEach(r => {
        const root = rootOf(r);
        if (root === r) { out.push(r); return; }
        root.seasonCount = (root.seasonCount || 1) + 1;
    });
    return out;
}
const ANILIST_CHAIN_QUERY = `query ($ids: [Int]) {
  Page(perPage: 50) {
    media(id_in: $ids, type: ANIME) {
      id format episodes duration startDate { year month day }
      title { romaji english native }
      coverImage { large extraLarge }
      relations { edges { relationType node { id } } }
    }
  }
}`;
/** De los nodos de AniList (precuelas y secuelas) saca la lista de temporadas en orden de estreno. Puro. */
function buildSeasonList(nodes) {
    const key = n => { const d = n.startDate || {}; return d.year ? d.year * 10000 + (d.month || 1) * 100 + (d.day || 1) : 99999999; };
    const sorted = (nodes || []).filter(n => n && n.format !== 'MUSIC').sort((a, b) => key(a) - key(b) || a.id - b.id);
    let tv = 0;
    return sorted.map(n => {
        const title = (n.title || {}).english || (n.title || {}).romaji || '';
        const isSeries = n.format === 'TV' || n.format === 'TV_SHORT' || n.format === 'ONA' || !n.format;
        const name = isSeries ? `Temporada ${++tv}` : (FORMAT_ES[n.format] || 'Especial');
        return { id: 'a' + n.id, anilistId: n.id, name, note: title, episodes: Number(n.episodes) || (n.format === 'MOVIE' ? 1 : 0), year: (n.startDate || {}).year || '',
            image: httpsUrl((n.coverImage || {}).extraLarge || (n.coverImage || {}).large || ''), format: FORMAT_ES[n.format] || '' };
    });
}
/** Sigue precuelas y secuelas de un anime hasta tener toda la cadena. Devuelve la lista de temporadas (vacía si falla). */
async function fetchSeasonChain(startId, { fetchFn = fetch, maxHops = 8 } = {}) {
    const known = new Map();
    let frontier = [startId];
    for (let hop = 0; hop < maxHops && frontier.length; hop++) {
        const json = await getJson('https://graphql.anilist.co', { fetchFn, method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ query: ANILIST_CHAIN_QUERY, variables: { ids: frontier } }) });
        const nodes = (((json || {}).data || {}).Page || {}).media || [];
        nodes.forEach(n => known.set(n.id, n));
        const next = new Set();
        nodes.forEach(n => ((n.relations || {}).edges || []).forEach(e => {
            if ((e.relationType === 'PREQUEL' || e.relationType === 'SEQUEL') && e.node && !known.has(e.node.id)) next.add(e.node.id);
        }));
        frontier = [...next];
    }
    return buildSeasonList([...known.values()]);
}
/** Clave del título sin "Season 2", "Part 2", "2nd Season", "Final Season"… para detectar temporadas sueltas del mismo anime. */
function franchiseKey(title) {
    let t = String(title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    t = t.replace(/\b(the )?(final|second|third|fourth|fifth|sixth|\d+(st|nd|rd|th)) (season|cour|part)\b/g, ' ')
        .replace(/\b(season|temporada|part|parte|cour|s)\s*\d+\b/g, ' ')
        .replace(/\b(ii|iii|iv|v|vi)$/g, ' ').replace(/\s[2-9]$/g, ' ');
    const head = t.split(/\s*[:：]\s*|\s+-\s+/)[0];
    if (head.length >= 5) t = head;
    return t.replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff ]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Datos extra al elegir un resultado: AniList ya trae todo, no hace falta pedir más. */
async function fetchMetadataDetails() { return {}; }

/** Campos que se rellenarían: solo los que están vacíos en el formulario (lo que escribiste no se toca). */
const META_FIELDS = ['title', 'author', 'country', 'genre', 'year', 'totalEpisodes', 'airStatus', 'animeFormat', 'studio', 'actors', 'directors', 'runtime', 'tags', 'synopsis', 'altTitle', 'language', 'basedOn', 'score', 'officialUrl'];
function mergeMetadata(current, meta, { overwrite = false } = {}) {
    const patch = {};
    const empty = v => v === undefined || v === null || v === '' || v === 0 || (typeof v === 'number' && isNaN(v));
    META_FIELDS.forEach(f => {
        const v = meta[f];
        if (empty(v)) return;
        if (overwrite || empty(current[f])) patch[f] = v;
    });
    if (meta.bl && !current.bl) patch.bl = true;
    return patch;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { joinTags,
        translateGenre, stripHtml, parseAniList, isoDate, languageEs, basedOnEs,
        minutesFrom, scoreOf, collapseSeasons, buildSeasonList, fetchSeasonChain, franchiseKey, metadataSources, searchMetadata, fetchMetadataDetails, mergeMetadata, META_FIELDS
    };
}

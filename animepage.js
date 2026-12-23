/*
 * Mi Anime · animepage.js
 * La ficha del anime como página completa (héroe + progreso + personajes + temporadas + episodios + columna lateral).
 * Solo pinta y gestiona temporadas / "Dónde ver"; el resto de datos y acciones son los de siempre.
 */
'use strict';
let dpSeason = { id: null, idx: -1 }; // temporada elegida en la ficha abierta

const PLATFORMS = [
    ['crunchyroll', 'Crunchyroll', '#f47521'], ['netflix', 'Netflix', '#e50914'], ['primevideo|amazon', 'Prime Video', '#00a8e1'],
    ['hulu', 'hulu', '#1ce783'], ['disneyplus|disney', 'Disney+', '#113ccf'], ['hbomax|max\\.com', 'Max', '#5822b4'],
    ['funimation', 'Funimation', '#410099'], ['youtube|youtu\\.be', 'YouTube', '#ff0000'], ['hidive', 'HIDIVE', '#00baff'], ['animeflv', 'AnimeFLV', '#e53935']
];
function platformOf(url) {
    const u = String(url || '').toLowerCase();
    const hit = PLATFORMS.find(p => new RegExp(p[0]).test(u));
    if (hit) return { label: hit[1], color: hit[2] };
    try { return { label: new URL(u).hostname.replace(/^www\./, ''), color: '#701d38' }; } catch (e) { return { label: 'Enlace', color: '#701d38' }; }
}

/** Temporadas del anime: las que apuntaste o, si no hay, las que salen de "Temporadas" y el total de episodios. */
function seasonsOf(w) {
    const total = Number(getTotal(w)) || 0;
    if (Array.isArray(w.seasonList) && w.seasonList.length) {
        let off = 0;
        return w.seasonList.map((s, i) => { const eps = Number(s.episodes) || 0; const o = { ...s, idx: i, n: i + 1, episodes: eps, offset: off }; off += eps; return o; });
    }
    const n = Math.max(1, Math.min(30, Number(w.seasons) || 1));
    const per = Math.ceil(total / n) || 0;
    return Array.from({ length: n }, (_, i) => {
        const eps = i < n - 1 ? per : Math.max(0, total - per * (n - 1));
        return { id: 's' + (i + 1), idx: i, n: i + 1, name: n > 1 ? 'Temporada ' + (i + 1) : 'Temporada 1', episodes: eps, offset: per * i, year: i === 0 ? w.year || '' : '', image: '', note: '', auto: true };
    });
}
function seasonOfEpisode(seasons, ep) {
    return seasons.find(s => ep > s.offset && ep <= s.offset + s.episodes) || seasons[seasons.length - 1];
}
function dpCurrentSeason(w, seasons) {
    if (dpSeason.id === w.id && seasons[dpSeason.idx]) return seasons[dpSeason.idx];
    const next = Math.min((Number(w.progress) || 0) + 1, Number(getTotal(w)) || 1);
    const s = seasonOfEpisode(seasons, next);
    dpSeason = { id: w.id, idx: s ? s.idx : 0 };
    return s;
}

const dpIcon = (p, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const DP_ICONS = {
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>', mark: '<path d="M6 3h12v18l-6-4-6 4z"/>', more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>', check: '<path d="M20 6L9 17l-5-5"/>',
    play: '<path d="M8 5v14l11-7z" fill="currentColor"/>', pencil: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', plus: '<path d="M12 5v14M5 12h14"/>'
};

function dpHero(w) {
    const seasons = seasonsOf(w), total = Number(getTotal(w)) || 0;
    const jp = /[\u3040-\u30ff\u4e00-\u9fff]/.test(w.altTitle || '') ? String(w.altTitle).split('·').map(x => x.trim()).find(x => /[\u3040-\u30ff\u4e00-\u9fff]/.test(x)) : '';
    const genres = splitList(w.genre).slice(0, 6);
    const meta = [['Estudio', w.studio], ['Año', w.year], ['Formato', w.animeFormat], ['Temporadas', seasons.length], ['Episodios', total || ''], ['Estado', w.airStatus], ['Fuente', w.basedOn]].filter(m => m[1] !== '' && m[1] != null);
    const inList = typeof myList === 'function' && myList() && myList().items.includes(w.id);
    return `
      <div class="detail-header dp-hero ${w.banner ? 'has-banner' : ''}">
        ${bannerBgHtml(w.banner, w.image)}
        <div class="dp-shade"></div>
        ${jp ? `<div class="dp-vertical" aria-hidden="true">${esc(jp.slice(0, 9))}</div>` : ''}
        <div class="dp-top">
          <button class="dp-circle" data-detail-close aria-label="Volver">${dpIcon(DP_ICONS.back, 16)}</button>
          <nav class="dp-crumb" aria-label="Ruta"><button data-detail-close>Animes</button><span>›</span><b>${esc(w.title)}</b></nav>
          <span class="dp-top-actions">
            ${isLocked(w) ? '' : `<button class="dp-sq" data-act="banner-quick" data-kind="works" data-id="${w.id}" title="${w.banner ? 'Cambiar banner' : 'Poner un banner'}" aria-label="Banner">🖼️</button>`}
            <button class="dp-sq ${inList ? 'is-on' : ''}" data-act="dp-list" data-id="${w.id}" title="Mi lista" aria-label="Mi lista">${dpIcon(DP_ICONS.mark)}</button>
            <button class="dp-sq ${w.favorite ? 'is-on is-heart' : ''}" data-act="dp-fav" data-id="${w.id}" title="Favorito" aria-label="Favorito">${dpIcon(DP_ICONS.heart)}</button>
            <button class="dp-sq" data-act="pin-search" data-q="${esc(w.title + ' anime')}" title="Buscar imágenes en Pinterest" aria-label="Buscar en Pinterest">📌</button>
            <button class="dp-sq" data-act="dp-goto" data-item="dpMore" title="Más acciones" aria-label="Más acciones">${dpIcon(DP_ICONS.more)}</button>
            <button class="dp-sq detail-close" data-detail-close aria-label="Cerrar">✕</button>
          </span>
        </div>
        <div class="dp-hero-body">
          <div class="detail-poster dp-poster-hidden">${img(w.image, w.type, w.title)}</div>
          <div class="detail-heading">
            <h2 class="detail-title">${esc(w.title)}</h2>
            ${jp ? `<div class="detail-jp">${esc(jp)}</div>` : ''}
            ${genres.length ? `<div class="dp-genres">${genres.map(g => `<span>${esc(g)}</span>`).join('')}</div>` : ''}
            ${meta.length ? `<dl class="dp-meta">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(String(v))}</dd></div>`).join('')}</dl>` : ''}
            <p class="dp-synopsis">${esc(w.synopsis || 'Sin sinopsis todavía. Edita el anime para añadirla.')}</p>
            <div class="dp-score">
              <span class="dp-star"><b>★ ${w.rating ? ratingText(w.rating) : '–'}</b><small>Mi nota</small></span>
              ${Number(w.score) ? `<span class="dp-trophy"><b>🏆 ${esc(w.score)}</b><small>Nota en las fuentes</small></span>` : ''}
            </div>
          </div>
          <button class="dp-play" data-act="video-open" data-id="${w.id}" aria-label="Ver tráiler y videos"><span>${dpIcon(DP_ICONS.play, 34)}</span>${w.trailerId || (w.videos || []).length ? 'Ver tráiler' : 'Agregar video'}</button>
        </div>
      </div>`;
}

function dpProgressCard(w) {
    const total = Number(getTotal(w)) || 0, p = Number(w.progress) || 0, pct = total ? Math.min(100, Math.round(p / total * 100)) : 0;
    const seasons = seasonsOf(w), last = p ? seasonOfEpisode(seasons, p) : null;
    const next = total && p < total ? seasonOfEpisode(seasons, p + 1) : null;
    const R = 44, C = 2 * Math.PI * R;
    const mins = Math.round(p * (Number(w.runtime) || 24));
    const lastTxt = last ? `${seasons.length > 1 ? 'T' + last.n + ' · ' : ''}Ep. ${p - last.offset}` : '–';
    const nextTxt = next ? `${seasons.length > 1 ? 'T' + next.n + ' · ' : ''}Ep. ${p + 1 - next.offset}` : 'Completado';
    return `<section class="dp-card dp-progress">
        <h3>Mi progreso</h3>
        <div class="dp-progress-body">
          <div class="dp-donut" role="img" aria-label="${pct}% completado"><svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="${R}" class="bg"/><circle cx="55" cy="55" r="${R}" class="fg" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 55 55)"/></svg><div><b>${pct}<small>%</small></b><span>Completado</span></div></div>
          <dl class="dp-kv">
            <div><dt>Episodios vistos</dt><dd>${p} / ${total || '?'}</dd></div>
            <div><dt>Tiempo visto</dt><dd>${esc(fmtMinutes(mins))}</dd></div>
            <div><dt>Último episodio</dt><dd>${esc(lastTxt)}</dd></div>
          </dl>
        </div>
        <button class="dp-btn primary" data-act="dp-continue" data-id="${w.id}">Continuar viendo<small>${esc(nextTxt)}</small></button>
        <button class="dp-btn ghost" data-act="dp-mark" data-id="${w.id}">${dpIcon(DP_ICONS.eye, 15)} Marcar como visto</button>
      </section>`;
}

function dpCharactersCard(w) {
    const chars = (w.characters || []).slice().sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || ({ protagonista: 0, secundario: 1, villano: 2 }[a.role] ?? 3) - ({ protagonista: 0, secundario: 1, villano: 2 }[b.role] ?? 3));
    const cards = chars.slice(0, 6).map(c => {
        const p = getPersonById(c.personId), src = c.image || (p && p.image) || '';
        return `<button class="dp-char" data-act="char-open" data-id="${w.id}" data-item="${c.id}">
            <span class="dp-char-img">${src ? img(src, 'person', c.name) : `<i>${esc(initials(c.name))}</i>`}</span><b>${esc(c.name)}</b></button>`;
    }).join('');
    return `<section class="dp-card dp-chars"><header><h3>Personajes principales</h3>${chars.length ? `<button class="dp-link" data-act="dp-chars" data-id="${w.id}">Ver todos ›</button>` : ''}</header>
        ${cards ? `<div class="dp-char-row">${cards}</div>` : `<p class="dp-empty">Aún no hay personajes. <button class="dp-link" data-act="dp-goto" data-item="content" data-tab="characters">Agregar personajes</button> o usa «Rellenar datos».</p>`}
      </section>`;
}

function dpSeasonsCard(w) {
    const seasons = seasonsOf(w), cur = dpCurrentSeason(w, seasons), p = Number(w.progress) || 0;
    const cards = seasons.map(s => {
        const done = s.episodes && p >= s.offset + s.episodes;
        return `<button class="dp-season ${cur && s.idx === cur.idx ? 'is-cur' : ''}" data-act="dp-season" data-id="${w.id}" data-item="${s.idx}">
            <span class="dp-season-img">${img(s.image || w.banner || w.image, 'banner', s.name)}${done ? `<i class="dp-tick">${dpIcon(DP_ICONS.check, 12)}</i>` : ''}</span>
            <span class="dp-season-txt"><b>${esc(s.name)}</b><small>${s.note ? esc(s.note) : ''}</small><small>${s.episodes} episodios</small>${s.year ? `<small>${esc(s.year)}</small>` : ''}</span></button>`;
    }).join('');
    return `<section class="dp-card dp-seasons"><header><h3>Temporadas</h3>${isLocked(w) ? '' : `<span class="dp-hbtns"><button class="dp-link" data-act="season-auto" data-id="${w.id}">${dpIcon(DP_ICONS.eye, 13)} Buscar temporadas</button><button class="dp-link" data-act="season-edit" data-id="${w.id}" data-item="${cur ? cur.idx : 0}">${dpIcon(DP_ICONS.pencil, 13)} Editar</button><button class="dp-link" data-act="season-edit" data-id="${w.id}" data-item="new">${dpIcon(DP_ICONS.plus, 13)} Temporada</button></span>`}</header>
        <div class="dp-rail">${cards}</div></section>`;
}

function dpEpisodesCard(w) {
    const seasons = seasonsOf(w), cur = dpCurrentSeason(w, seasons), p = Number(w.progress) || 0;
    if (!cur || !cur.episodes) return `<section class="dp-card dp-eps"><header><h3>Episodios</h3></header><p class="dp-empty">Indica cuántos episodios tiene para ver su lista aquí. <button class="dp-link" data-act="edit" data-id="${w.id}">Editar anime</button></p></section>`;
    const titles = w.episodeTitles || {};
    const art = w.banner || w.image;
    const MAX = 150, shown = Math.min(cur.episodes, MAX);
    const cards = Array.from({ length: shown }, (_, i) => {
        const g = cur.offset + i + 1, done = g <= p, now = g === p + 1;
        return `<button class="dp-ep ${done ? 'is-done' : ''} ${now ? 'is-now' : ''}" data-act="dp-ep" data-id="${w.id}" data-item="${g}" aria-label="Episodio ${i + 1}${done ? ' visto' : ''}">
            <span class="dp-ep-img">${art ? img(art, 'banner', '', `style="object-position:${(i * 37) % 100}% 30%"`) : ''}<em>${String(i + 1).padStart(2, '0')}</em>
            ${done ? `<i class="dp-tick">${dpIcon(DP_ICONS.check, 12)}</i>` : now ? `<i class="dp-playdot">${dpIcon(DP_ICONS.play, 14)}</i>` : ''}</span>
            <b>${esc(titles[g] || 'Episodio ' + (i + 1))}</b><small>${Number(w.runtime) || 24}m${now ? ' · Siguiente' : done ? ' · Visto' : ''}</small></button>`;
    }).join('');
    return `<section class="dp-card dp-eps"><header><h3>Episodios${seasons.length > 1 ? ' · ' + esc(cur.name) : ''}</h3>${cur.episodes > MAX ? `<span class="dp-hint">Mostrando ${MAX} de ${cur.episodes}</span>` : ''}</header>
        <div class="dp-rail dp-ep-rail">${cards}</div></section>`;
}

function dpSide(w) {
    const rating = Number(w.rating) || 0;
    const quote = (w.quotes || [])[0];
    const note = typeof notesOfWork === 'function' ? notesOfWork(appData.notes, w.id)[0] : null;
    const genres = splitList(w.genre);
    const similar = similarWorks(w, appData.works, 4).map(x => x.work);
    const links = Array.isArray(w.watchLinks) ? w.watchLinks : [];
    const labelRate = rating >= 4.5 ? 'Perfecto' : rating >= 3.5 ? 'Muy bueno' : rating >= 2.5 ? 'Bueno' : rating ? 'Flojo' : 'Sin valorar';
    return `<aside class="dp-side">
      <section class="dp-card"><h3>Mi valoración</h3>
        <div class="dp-rate"><b>${rating ? (rating * 2).toFixed(1) : '–'}</b><span>/ 10</span><div class="dp-stars" aria-hidden="true">${[1, 2, 3, 4, 5].map(n => `<i class="${rating >= n ? 'on' : rating >= n - 0.5 ? 'half' : ''}">★</i>`).join('')}</div></div>
        <small class="dp-rate-label">${labelRate}</small>
        <button class="dp-btn ghost" data-act="dp-goto" data-item="rating">Editar valoración</button></section>
      <section class="dp-card"><h3>Frase favorita</h3>
        ${quote ? `<blockquote class="dp-quote"><span>“</span><p>${esc(quote.text || quote.content || '')}</p><footer>— ${esc(quote.author || quote.by || quote.character || w.title)}</footer></blockquote>`
            : `<p class="dp-empty">Guarda aquí la frase que más te marcó. <button class="dp-link" data-act="dp-goto" data-item="content" data-tab="quotes">Agregar cita</button></p>`}</section>
      <section class="dp-card"><header><h3>Notas personales</h3><button class="dp-link" data-act="dp-goto" data-item="notes" aria-label="Editar notas">${dpIcon(DP_ICONS.pencil, 14)}</button></header>
        ${note ? `<p class="dp-note">${esc(String(note.content || '').slice(0, 260))}${String(note.content || '').length > 260 ? '…' : ''}</p>${Number(note.updatedAt || note.createdAt) > 1e11 ? `<small class="dp-hint">Actualizado: ${esc(fmtDate(new Date(Number(note.updatedAt || note.createdAt)).toISOString().slice(0, 10)))}</small>` : ''}`
            : `<p class="dp-empty">Aún no has escrito notas de este anime.</p>`}</section>
      ${genres.length ? `<section class="dp-card"><h3>Géneros</h3><div class="dp-genres sm">${genres.map(g => `<span>${esc(g)}</span>`).join('')}</div></section>` : ''}
      <section class="dp-card"><h3>Similares que te pueden gustar</h3>
        ${similar.length ? `<div class="dp-similar">${similar.map(s => `<button data-open="${s.id}"><span>${img(s.image, s.type, s.title)}</span><small>${esc(s.title)}</small></button>`).join('')}</div>` : '<p class="dp-empty">Añade géneros o etiquetas para ver recomendaciones.</p>'}</section>
      <section class="dp-card"><header><h3>Dónde ver</h3>${isLocked(w) ? '' : `<button class="dp-link" data-act="watch-add" data-id="${w.id}" aria-label="Agregar enlace">${dpIcon(DP_ICONS.plus, 14)}</button>`}</header>
        ${links.length ? `<div class="dp-where">${links.map((l, i) => { const pl = platformOf(l.url); return `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="--pc:${pl.color}" title="${esc(l.label || pl.label)}"><b>${esc(pl.label)}</b></a>`; }).join('')}</div>`
            : `<p class="dp-empty">Guarda los enlaces de las plataformas donde la ves.</p>`}</section>
    </aside>`;
}

/** Página completa de la ficha (todo lo de arriba). */
function animePageHtml(w) {
    return `${dpHero(w)}<div class="dp-grid"><div class="dp-main">
        <div class="dp-row2">${dpProgressCard(w)}${dpCharactersCard(w)}</div>${dpSeasonsCard(w)}${dpEpisodesCard(w)}</div>${dpSide(w)}</div>`;
}

// ---------- Acciones ----------
FEATURE_ACTIONS['dp-season'] = (id, el) => { dpSeason = { id, idx: Number(el.dataset.item) || 0 }; renderDetail(); };
FEATURE_ACTIONS['dp-ep'] = (id, el) => {
    const w = getWorkById(id); if (!w || isLocked(w)) return;
    const g = Number(el.dataset.item) || 0, p = Number(w.progress) || 0;
    const target = g === p ? g - 1 : g; // volver a pulsar el último visto lo desmarca
    changeProgress(id, target - p);
};
FEATURE_ACTIONS['dp-continue'] = id => {
    const w = getWorkById(id); if (!w) return;
    const link = (w.watchLinks || [])[0];
    const url = link ? link.url : 'https://www.google.com/search?q=' + encodeURIComponent(w.title + ' ver online');
    window.open(url, '_blank', 'noopener');
};
FEATURE_ACTIONS['dp-goto'] = (id, el) => {
    const key = el.dataset.item;
    if (key === 'content' && el.dataset.tab && typeof contentTab !== 'undefined') contentTab = el.dataset.tab;
    if (key === 'content') renderDetail();
    const target = key === 'dpMore' ? $('dpMore') : key === 'rating' ? document.querySelector('#detailPanel .detail-rating') : document.querySelector(`#detailPanel details[data-key="${key}"]`);
    if (!target) return;
    if (target.tagName === 'DETAILS') target.open = true;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
FEATURE_ACTIONS['dp-chars'] = id => {
    closeDetail(); navigateTo('characters');
    const sel = $('charAnime'); if (sel) { sel.value = id; renderCharacters(); }
};
FEATURE_ACTIONS['season-edit'] = (id, el) => {
    const w = getWorkById(id); if (!w || isLocked(w)) return;
    const seasons = seasonsOf(w), isNew = el.dataset.item === 'new';
    const s = isNew ? { name: 'Temporada ' + (seasons.length + 1), episodes: 12, year: '', image: '', note: '' } : seasons[Number(el.dataset.item) || 0];
    openSheet(isNew ? '＋ Nueva temporada' : '✎ Editar temporada', () => `
        <div class="form-grid">
          <label class="field"><span>Nombre</span><input class="text-input" id="seName" value="${esc(s.name)}" maxlength="60"></label>
          <label class="field"><span>Episodios</span><input class="text-input" id="seEps" type="number" min="0" max="2000" value="${s.episodes}"></label>
          <label class="field"><span>Año</span><input class="text-input" id="seYear" value="${esc(s.year || '')}" maxlength="10"></label>
          <label class="field"><span>Descripción corta</span><input class="text-input" id="seNote" value="${esc(s.note || '')}" maxlength="80" placeholder="Ej. Entrenamiento de los Pilares"></label>
          <label class="field"><span>Imagen (enlace, opcional)</span><input class="text-input" id="seImg" value="${esc(String(s.image || '').startsWith('idb:') ? '' : s.image || '')}" placeholder="https://…"></label>
        </div>
        <div class="seg-inline" style="margin-top:12px">
          <button class="btn btn-primary" data-act="season-save" data-id="${id}" data-item="${isNew ? 'new' : s.idx}">Guardar</button>
          ${!isNew && !s.auto || (!isNew && seasons.length > 1) ? `<button class="btn btn-danger" data-act="season-del" data-id="${id}" data-item="${s.idx}">Quitar temporada</button>` : ''}
        </div>`);
};
function dpWriteSeasons(w, list, msg) {
    mutate(() => {
        w.seasonList = list.map(({ id, name, episodes, year, image, note }, i) => ({ id: id || 's' + generateId(), name, episodes, year, image, note }));
        w.seasons = w.seasonList.length;
        w.totalEpisodes = w.seasonList.reduce((n, s) => n + (Number(s.episodes) || 0), 0) || w.totalEpisodes;
        w.updatedAt = Date.now();
    }, msg, { label: 'Temporadas' });
}
FEATURE_ACTIONS['season-save'] = (id, el) => {
    const w = getWorkById(id); if (!w) return;
    const list = seasonsOf(w).map(s => ({ ...s }));
    const data = { name: $('seName').value.trim() || 'Temporada', episodes: Math.max(0, Number($('seEps').value) || 0), year: $('seYear').value.trim(), note: $('seNote').value.trim(), image: $('seImg').value.trim() };
    if (el.dataset.item === 'new') { list.push({ id: '', image: '', ...data }); dpSeason = { id, idx: list.length - 1 }; }
    else { const i = Number(el.dataset.item) || 0; list[i] = { ...list[i], ...data, image: data.image || (String(list[i].image).startsWith('idb:') ? list[i].image : '') }; }
    closeModal('sheetModal');
    dpWriteSeasons(w, list, '🗂️ Temporadas guardadas');
};
FEATURE_ACTIONS['season-del'] = (id, el) => {
    const w = getWorkById(id); if (!w) return;
    const list = seasonsOf(w).map(s => ({ ...s })); list.splice(Number(el.dataset.item) || 0, 1);
    if (!list.length) { showToast('Debe quedar al menos una temporada', 'error'); return; }
    dpSeason = { id, idx: 0 };
    closeModal('sheetModal');
    dpWriteSeasons(w, list, '🗑️ Temporada quitada');
};
FEATURE_ACTIONS['watch-add'] = id => {
    const w = getWorkById(id); if (!w || isLocked(w)) return;
    openSheet('📺 Dónde ver', () => `
        <label class="field"><span>Enlace de la plataforma</span><input class="text-input" id="wlUrl" placeholder="https://www.crunchyroll.com/…" inputmode="url"></label>
        <label class="field"><span>Nombre (opcional)</span><input class="text-input" id="wlLabel" maxlength="30" placeholder="Crunchyroll"></label>
        ${(w.watchLinks || []).length ? `<div class="dp-where-edit">${w.watchLinks.map((l, i) => `<span>${esc(l.label || platformOf(l.url).label)} <button class="link-btn danger" data-act="watch-del" data-id="${id}" data-item="${i}">Quitar</button></span>`).join('')}</div>` : ''}
        <button class="btn btn-primary" data-act="watch-save" data-id="${id}" style="margin-top:10px">Agregar</button>`);
};
FEATURE_ACTIONS['watch-save'] = id => {
    const w = getWorkById(id); if (!w) return;
    const url = normalizeWebUrl($('wlUrl').value.trim());
    if (!url) { showToast('Escribe un enlace válido', 'error'); return; }
    closeModal('sheetModal');
    mutate(() => { w.watchLinks = [...(w.watchLinks || []), { url, label: $('wlLabel').value.trim() }]; w.updatedAt = Date.now(); }, '📺 Enlace agregado', { label: 'Dónde ver' });
};
FEATURE_ACTIONS['watch-del'] = (id, el) => {
    const w = getWorkById(id); if (!w) return;
    closeModal('sheetModal');
    mutate(() => { w.watchLinks = (w.watchLinks || []).filter((_, i) => i !== Number(el.dataset.item)); }, '🗑️ Enlace quitado', { label: 'Dónde ver' });
};

FEATURE_ACTIONS['dp-fav'] = (id, el) => handleAction('fav', id, el);
FEATURE_ACTIONS['dp-list'] = (id, el) => handleAction('mylist', id, el);
FEATURE_ACTIONS['dp-mark'] = id => changeProgress(id, 1);

// ---------- Temporadas automáticas ----------
FEATURE_ACTIONS['season-auto'] = async id => {
    const w = getWorkById(id); if (!w || isLocked(w)) return;
    if (!navigator.onLine) { showToast('📡 Necesito internet para buscar las temporadas', 'error'); return; }
    showToast('🔎 Buscando temporadas…');
    try {
        let aid = Number(w.anilistId) || 0;
        if (!aid) { const { results } = await searchMetadata('anime', w.title); aid = results[0] && results[0].anilistId; }
        if (!aid) { showToast('🫥 No encontré este anime en AniList', 'error'); return; }
        const chain = await fetchSeasonChain(aid);
        if (chain.length < 2) { showToast('Solo encontré una temporada: no hay precuelas ni secuelas en AniList'); return; }
        mutate(() => {
            w.anilistId = w.anilistId || aid;
            w.seasonList = chain; w.seasons = chain.length;
            w.totalEpisodes = chain.reduce((n, s) => n + (Number(s.episodes) || 0), 0) || w.totalEpisodes;
            w.updatedAt = Date.now();
        }, `🗂️ ${chain.length} temporadas unidas en esta ficha`, { label: 'Buscar temporadas' });
    } catch (e) { showToast('⚠️ No pude consultar AniList ahora. Inténtalo más tarde.', 'error'); }
};

// ---------- Unir temporadas sueltas que ya están como animes aparte ----------
function seasonGroups() {
    const groups = new Map();
    appData.works.filter(w => !w.trashedAt && w.type === 'anime').forEach(w => {
        const k = franchiseKey(w.title); if (k.length < 3) return;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(w);
    });
    return [...groups.values()].filter(g => g.length > 1).map(g => g.slice().sort((a, b) => (Number(a.year) || 9999) - (Number(b.year) || 9999) || (a.createdAt || 0) - (b.createdAt || 0)));
}
FEATURE_ACTIONS['seasons-merge-open'] = () => {
    const groups = seasonGroups();
    openSheet('🗂️ Unir temporadas sueltas', () => groups.length
        ? `<p class="panel-desc">Estos animes parecen temporadas del mismo anime. Al unirlos quedan en una sola ficha, con su progreso, notas y personajes. Se pueden deshacer.</p>
           ${groups.map((g, i) => `<div class="merge-group"><b>${esc(g[0].title)}</b><ul>${g.map(w => `<li>${esc(w.title)}${w.year ? ` · ${esc(w.year)}` : ''}${getTotal(w) ? ` · ${getTotal(w)} eps` : ''}</li>`).join('')}</ul>
           <button class="btn btn-primary btn-sm" data-act="seasons-merge" data-id="${i}">Unir en una ficha</button></div>`).join('')}`
        : '<p class="hint">No encontré temporadas sueltas. Si agregas “Anime” y “Anime 2nd Season” por separado, aparecerán aquí.</p>');
};
FEATURE_ACTIONS['seasons-merge'] = i => {
    const g = seasonGroups()[Number(i)]; if (!g) return;
    const main = g[0], others = g.slice(1);
    closeModal('sheetModal');
    mutate(() => {
        let tv = 0;
        main.seasonList = g.map(w => {
            const film = w.animeFormat === 'Película', special = /OVA|Especial|ONA/.test(w.animeFormat || '') && w.animeFormat !== 'ONA';
            return { id: 's' + generateId(), name: film ? 'Película' : special ? w.animeFormat : `Temporada ${++tv}`, note: w.title === main.title ? '' : w.title,
                episodes: Number(getTotal(w)) || Number(w.progress) || 0, year: w.year || '', image: w.image || '', format: w.animeFormat || '' };
        });
        main.seasons = main.seasonList.length;
        main.totalEpisodes = main.seasonList.reduce((n, s) => n + s.episodes, 0);
        main.progress = g.reduce((n, w) => n + (Number(w.progress) || 0), 0);
        main.status = g.some(w => w.status === 'viendo') ? 'viendo' : g.every(w => w.status === 'terminado') ? 'terminado' : main.status;
        if (main.status === 'terminado') main.progress = main.totalEpisodes || main.progress;
        const have = new Set((main.characters || []).map(c => norm(c.name)));
        others.forEach(o => {
            (o.characters || []).forEach(c => { if (!have.has(norm(c.name))) { have.add(norm(c.name)); (main.characters = main.characters || []).push(c); } });
            appData.notes.forEach(n => { if (n.workId === o.id) { n.workId = main.id; n.workTitle = main.title; } });
            (appData.collections || []).forEach(c => { if (Array.isArray(c.items) && c.items.includes(o.id)) c.items = [...new Set(c.items.map(x => x === o.id ? main.id : x))]; });
            if (!main.image && o.image) main.image = o.image;
            if (!main.banner && o.banner) main.banner = o.banner;
            trashRecord(appData, 'works', o.id, Date.now(), { from: TYPE_PLURAL[o.type] });
        });
        main.updatedAt = Date.now();
    }, `🗂️ ${g.length} temporadas unidas en “${main.title}”`, { label: 'Unir temporadas' });
};

// ---------- Videos dentro de la app (tráiler, opening…) ----------
let videoUi = { id: null, sel: '' };
/** Saca el id de un enlace de YouTube (watch, youtu.be, embed, shorts) o de un id suelto. */
function youtubeId(input) {
    const s = String(input || '').trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/i);
    return m ? m[1] : '';
}
function workVideos(w) {
    const list = [];
    if (w.trailerId) list.push({ id: w.trailerId, label: 'Tráiler', kind: 'trailer' });
    (w.videos || []).forEach((v, i) => list.push({ id: v.id, label: v.label || 'Video', kind: 'own', idx: i }));
    return list;
}
function videoSheetHtml() {
    const w = getWorkById(videoUi.id); if (!w) return '<p>No encontrado.</p>';
    const vids = workVideos(w), cur = vids.find(v => v.id === videoUi.sel) || vids[0];
    const q = encodeURIComponent(`${w.title} anime opening`);
    return `${cur ? `<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${esc(cur.id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1" title="${esc(cur.label)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
        : '<div class="video-empty">🎬 Aún no hay videos. Pega abajo el enlace de YouTube del opening o del tráiler y se verá aquí mismo.</div>'}
        ${vids.length ? `<div class="video-tabs">${vids.map(v => `<span class="${cur && v.id === cur.id ? 'is-on' : ''}"><button type="button" data-act="video-pick" data-id="${esc(v.id)}">${esc(v.label)}</button>${v.kind === 'own' && !isLocked(w) ? `<button type="button" class="video-x" data-act="video-del" data-id="${w.id}" data-item="${v.idx}" aria-label="Quitar ${esc(v.label)}">✕</button>` : ''}</span>`).join('')}</div>` : ''}
        ${isLocked(w) ? '' : `<div class="video-add"><select id="videoKind" aria-label="Tipo de video"><option>Opening</option><option>Ending</option><option>Tráiler</option><option>Otro</option></select>
            <input type="url" class="text-input" id="videoUrl" placeholder="Enlace de YouTube (https://youtu.be/…)" autocomplete="off">
            <button type="button" class="btn btn-primary btn-sm" data-act="video-add" data-id="${w.id}">Agregar</button></div>
            <small class="hint">Para encontrar el opening: <a class="link-btn" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener noreferrer">buscarlo en YouTube ↗</a>, copia el enlace del video y pégalo aquí. Se guarda y ya no hace falta salir de la app.</small>`}`;
}
FEATURE_ACTIONS['video-open'] = id => {
    const w = getWorkById(id); if (!w) return;
    videoUi = { id, sel: '' };
    openSheet(`🎬 ${w.title}`, videoSheetHtml);
};
FEATURE_ACTIONS['video-pick'] = id => { videoUi.sel = id; if (sheetRefresh) sheetRefresh(); };
FEATURE_ACTIONS['video-add'] = id => {
    const w = getWorkById(id); if (!w) return;
    const vid = youtubeId($('videoUrl').value);
    if (!vid) { showToast('Pega un enlace de YouTube válido', 'error'); $('videoUrl').focus(); return; }
    const label = $('videoKind').value + ((w.videos || []).filter(v => String(v.label).startsWith($('videoKind').value)).length ? ' ' + ((w.videos || []).length + 1) : '');
    videoUi.sel = vid;
    mutate(() => { w.videos = [...(w.videos || []), { id: vid, label }]; w.updatedAt = Date.now(); }, '🎬 Video agregado', { label: 'Agregar video' });
    if (sheetRefresh) sheetRefresh();
};
FEATURE_ACTIONS['video-del'] = (id, el) => {
    const w = getWorkById(id); if (!w) return;
    mutate(() => { w.videos = (w.videos || []).filter((_, i) => i !== Number(el.dataset.item)); if (!w.videos.length) delete w.videos; }, '🗑️ Video quitado', { label: 'Quitar video' });
    videoUi.sel = '';
    if (sheetRefresh) sheetRefresh();
};

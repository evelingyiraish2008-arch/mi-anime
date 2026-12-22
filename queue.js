/*
 * Mi Anime · queue.js
 * Página "Qué ver" (cola ordenable, Sorpréndeme, Maratón y parecidas) y calendario del mes del Centro de Emisión.
 * Los cálculos están en queuekit.js. Se carga antes que app.js.
 */
'use strict';

const queueUi = { mood: 'cualquiera', type: 'all', bl: false, available: false, picked: '', hours: 3, time: 'any', avoid: 'none', q: '' };
const typeIcon = w => (TYPE_META[w.type] || {}).icon || '🎬';
const remainingText = w => { const r = remaining(w); return r && r.minutes ? fmtMinutes(r.minutes) : ''; };

function queueRowHtml(w, i, total) {
    const rem = remainingText(w);
    return `<li class="queue-row" data-id="${w.id}">
        <span class="queue-num">${i + 1}</span>
        <button type="button" class="queue-main" data-open="${w.id}">
            <span class="thumb">${img(w.image, w.type, w.title)}</span>
            <span class="info"><b>${esc(w.title)}</b><small>${typeIcon(w)} ${esc(getTypeLabel(w.type))}${rem ? ` · ${esc(rem)}` : ''}${w.bl ? ' · 💖 BL' : ''}</small></span>
            <span class="pill ${statusClass(w.status)}">${esc(getStatusLabel(w.status))}</span>
        </button>
        <span class="queue-move">
            <button type="button" class="icon-btn sm" data-act="queue-top" data-id="${w.id}" aria-label="Poner la primera" title="Primera" ${i === 0 ? 'disabled' : ''}>⏫</button>
            <button type="button" class="icon-btn sm" data-act="queue-up" data-id="${w.id}" aria-label="Subir" title="Subir" ${i === 0 ? 'disabled' : ''}>🔼</button>
            <button type="button" class="icon-btn sm" data-act="queue-down" data-id="${w.id}" aria-label="Bajar" title="Bajar" ${i === total - 1 ? 'disabled' : ''}>🔽</button>
        </span>
    </li>`;
}
const QV_TIMES = { any: 'Cualquiera', lt1: 'Menos de 1 hora', '1-4': 'Entre 1 y 4 horas', '4-12': 'Entre 4 y 12 horas', gt12: 'Más de 12 horas' };
const QV_AVOID = { none: 'Nada específico', tristeza: 'Historias muy tristes', terror: 'Terror y gore', picante: 'Contenido picante' };
const QV_CHIPS = ['emocionante', 'llorar', 'divertido', 'inspiracion', 'suspenso', 'relajarme', 'romance', 'aventura', 'nostalgia'];
const QV_CHIP_LABEL = { emocionante: 'Quiero algo emocionante', llorar: 'Necesito llorar', divertido: 'Algo ligero y divertido', inspiracion: 'Inspiración', suspenso: 'Suspenso y misterio', relajarme: 'Relajarme', romance: 'Romance', aventura: 'Aventura épica', nostalgia: 'Me siento nostálgic@' };
function surpriseHtml() {
    const w = queueUi.picked && getWorkById(queueUi.picked);
    const opts = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${v}</option>`).join('');
    const moods = Object.fromEntries(Object.entries(WATCH_MOODS).map(([k, m]) => [k, `${m.icon} ${m.label}`]));
    const types = { all: 'Todo tipo', anime: '🎌 Anime' };
    return `<h3 class="qv-up">Ajusta tu recomendación</h3>
        <div class="queue-surprise">
        <label class="qv-field"><span>Estado de ánimo</span><select class="filter-select" id="queueMood" aria-label="Ánimo">${opts(moods, queueUi.mood)}</select></label>
        <label class="qv-field"><span>Tiempo disponible</span><select class="filter-select" id="queueTime" aria-label="Tiempo disponible">${opts(QV_TIMES, queueUi.time)}</select></label>
        <label class="qv-field"><span>Evita</span><select class="filter-select" id="queueAvoid" aria-label="Evitar">${opts(QV_AVOID, queueUi.avoid)}</select></label>
        <label class="qv-field"><span>Tipo</span><select class="filter-select" id="queueType" aria-label="Tipo">${opts(types, queueUi.type)}</select></label>
        <div class="qv-checks"><label class="checkbox-wrapper"><input type="checkbox" id="queueBl" ${queueUi.bl ? 'checked' : ''}> 💖 Solo BL</label>
        <label class="checkbox-wrapper"><input type="checkbox" id="queueAvail" ${queueUi.available ? 'checked' : ''}> 📺 Solo lo que ya puedo ver</label></div>
        <button type="button" class="btn btn-primary qv-go" data-act="surprise">Encontrar anime</button>
        <small class="qv-note">Se actualizará según tu estado de ánimo.</small>
        ${w ? `<div class="queue-pick"><button type="button" class="queue-main" data-open="${w.id}">
                <span class="thumb">${img(w.image, w.type, w.title)}</span>
                <span class="info"><b>${esc(w.title)}</b><small>${typeIcon(w)} ${esc(getTypeLabel(w.type))}${remainingText(w) ? ` · ${esc(remainingText(w))}` : ''}${w.synopsis ? ' · ' + esc(w.synopsis.slice(0, 90)) + (w.synopsis.length > 90 ? '…' : '') : ''}</small></span></button>
            <div class="queue-pick-actions"><button type="button" class="btn btn-primary btn-sm" data-act="${isRewatchWish(w) ? 'reread-start' : 'sugg-start'}" data-id="${w.id}">▶️ Empezar</button>
                <button type="button" class="btn btn-secondary btn-sm" data-act="surprise">🎲 Otra</button></div></div>`
            : queueUi.picked === '-' ? '<p class="hint">No tienes nada en la cola que encaje con eso. Prueba con otro ánimo o tipo.</p>' : ''}
    </div>`;
}
function marathonHtml() {
    const minutes = Math.max(0, Math.round((Number(queueUi.hours) || 0) * 60));
    if (!minutes) return '<p class="hint">Escribe cuántas horas tienes.</p>';
    const plan = marathonPlan(appData.works, minutes);
    if (!plan.episodes.length && !plan.whole.length) return `<p class="hint">Con ${esc(fmtMinutes(minutes))} no cabe nada entero. Prueba con más tiempo o añade la duración a tus animes (“Rellenar datos”).</p>`;
    const unit = w => (w.type === 'manga' ? 'eps' : 'eps');
    return `${plan.episodes.length ? `<div class="detail-section-title">Lo que estás siguiendo</div><ul class="queue-list">${plan.episodes.map(e => `<li class="queue-row"><button type="button" class="queue-main" data-open="${e.work.id}">
            <span class="thumb">${img(e.work.image, e.work.type, e.work.title)}</span>
            <span class="info"><b>${esc(e.work.title)}</b><small>${e.count} ${unit(e.work)} · ${esc(fmtMinutes(e.minutes))}${e.finishes ? ' · ¡la terminas!' : ''}</small></span></button></li>`).join('')}</ul>` : ''}
        ${plan.whole.length ? `<div class="detail-section-title" style="margin-top:12px">Pendientes que caben enteros</div><ul class="queue-list">${plan.whole.slice(0, 6).map(e => `<li class="queue-row"><button type="button" class="queue-main" data-open="${e.work.id}">
            <span class="thumb">${img(e.work.image, e.work.type, e.work.title)}</span>
            <span class="info"><b>${esc(e.work.title)}</b><small>${esc(fmtMinutes(e.minutes))}</small></span></button></li>`).join('')}</ul>` : ''}`;
}
const qvJp = w => { const j = String(w.altTitle || '').split('·').map(x => x.trim()).find(x => /[\u3040-\u30ff\u4e00-\u9fff]/.test(x)); return j || ''; };
const qvScore = w => (Number(w.score) ? Number(w.score) : Number(w.rating) ? Number(w.rating) * 2 : 0);
function qvMatches(w) {
    const t = norm(queueUi.q);
    return fitsMood(w, queueUi.mood) && (!t || norm([w.title, w.altTitle, w.genre, w.tags, w.studio].join(' ')).includes(t));
}
function qvCard(w) {
    const genres = splitList(w.genre).slice(0, 2).join(' · '), sc = qvScore(w), tot = getTotal(w);
    const inList = typeof myList === 'function' && myList() && myList().items.includes(w.id);
    return `<article class="qv-poster"><button class="qv-open" data-open="${w.id}" aria-label="${esc(w.title)}">${img(w.image, w.type, w.title)}</button>
        ${genres ? `<span class="qv-tag">${esc(genres)}</span>` : ''}
        <button class="qv-mark ${inList ? 'is-on' : ''}" data-act="mylist" data-id="${w.id}" aria-label="Guardar en Mi lista">🔖</button>
        <div class="qv-meta">${qvJp(w) ? `<small>${esc(qvJp(w))}</small>` : ''}<b>${esc(w.title)}</b><span>${sc ? `<em>★ ${sc.toFixed(1)}</em>` : '<em></em>'}<i>${tot ? tot + (w.animeFormat === 'Película' ? ' min' : ' eps') : ''}</i></span></div></article>`;
}
function renderQueue() {
    const items = queueItems(appData.works);
    $('queueSurprise').innerHTML = surpriseHtml();
    $('queueCount').textContent = items.length ? `· ${items.length}` : '';
    $('queueList').innerHTML = items.length
        ? `<ol class="queue-list">${items.map((w, i) => queueRowHtml(w, i, items.length)).join('')}</ol>`
        : emptyState('🎲', 'Tu cola está vacía', 'Los animes “Quiero ver/leer” y “Para rever/releer” aparecen aquí para que las ordenes.');
    $('marathonHours').value = queueUi.hours;
    $('marathonBody').innerHTML = marathonHtml();
    const rec = recommendFromLiked(appData.works);
    const recScore = new Map(rec.map(r => [r.work.id, r.score]));
    $('queueSimilar').innerHTML = rec.length
        ? `<div class="qv-disc">${rec.slice(0, 4).map(r => `<div><span class="qv-pill">Si te gustó ${esc(r.because[0])}</span><button type="button" class="qv-disc-card" data-open="${r.work.id}">
            <span class="thumb">${img(r.work.image, r.work.type, r.work.title)}</span>
            <span class="info"><small>${esc(qvJp(r.work))}</small><b>${esc(r.work.title)}</b><small>Porque te gustó ${r.because.map(esc).join(', ')}</small>${qvScore(r.work) ? `<em>★ ${qvScore(r.work).toFixed(1)}</em>` : ''}</span></button></div>`).join('')}</div>`
        : '<p class="hint">Cuando valores con 4 o más estrellas alguna anime terminada, aquí verás lo de tu cola que se le parece.</p>';
    // chips de ánimo
    $('qvMoods').innerHTML = QV_CHIPS.map(k => `<button type="button" class="qv-chip ${queueUi.mood === k ? 'is-on' : ''}" data-act="qv-mood" data-id="${k}"><i>${WATCH_MOODS[k].icon}</i><span>${QV_CHIP_LABEL[k]}</span></button>`).join('')
        + `<button type="button" class="qv-chip ${queueUi.mood === 'cualquiera' ? 'is-on' : ''}" data-act="qv-mood" data-id="cualquiera"><i>🎲</i><span>Lo que sea</span></button>`;
    // recomendado para ti
    const pool = appData.works.filter(w => !w.trashedAt && (isPlanned(w) || isRewatchWish(w) || isActive(w)));
    const cand = pool.filter(qvMatches).sort((a, b) => (recScore.get(b.id) || 0) - (recScore.get(a.id) || 0) || qvScore(b) - qvScore(a)).slice(0, 12);
    $('qvRecSub').textContent = queueUi.mood !== 'cualquiera' ? `Para cuando quieres: ${WATCH_MOODS[queueUi.mood].label.toLowerCase()}` : 'Basado en tu historial y valoraciones';
    $('qvRec').innerHTML = cand.length ? cand.map(qvCard).join('') : '<p class="hint">Nada encaja con eso todavía. Prueba otro ánimo o agrega más animes a tu cola.</p>';
    // según el tiempo
    const bands = [['lt1', 'Menos de 1 hora', 'Películas y especiales'], ['1-4', '1 a 4 horas', 'Miniseries y animes cortos'], ['4-12', '4 a 12 horas', 'Temporadas completas'], ['gt12', 'Más de 12 horas', 'Grandes historias que valen la pena']];
    $('qvTimes').innerHTML = bands.map(([k, t, s]) => { const list = pool.filter(w => fitsTime(w, k)).slice(0, 5);
        return `<button type="button" class="qv-time ${queueUi.time === k ? 'is-on' : ''}" data-act="qv-time" data-id="${k}"><b>◷ ${t}</b><small>${s}</small><span>${list.length ? list.map(w => `<i>${img(w.image, w.type, w.title)}</i>`).join('') : '<em>Nada por ahora</em>'}</span></button>`; }).join('');
    // laterales
    const best = appData.works.filter(w => !w.trashedAt && Number(w.rating) > 0).sort((a, b) => b.rating - a.rating).slice(0, 3);
    $('qvTrend').innerHTML = best.length ? best.map(w => `<button class="qv-row" data-open="${w.id}"><span>${img(w.image, w.type, w.title)}</span><div><b>${esc(w.title)}</b><small>★ ${(w.rating * 2).toFixed(1)} · ${Number(w.progress) || 0} eps</small></div><i>›</i></button>`).join('') : '<p class="hint">Valora tus animes para verlos aquí.</p>';
    const air = appData.works.filter(w => !w.trashedAt && w.airStatus === 'En emisión').slice(0, 5);
    $('qvSeason').innerHTML = air.length ? air.map(w => `<button data-open="${w.id}" title="${esc(w.title)}">${img(w.image, w.type, w.title)}</button>`).join('') : '<p class="hint">Aquí verás lo que siga en emisión.</p>';
}
function reorderQueue(id, where) {
    const items = queueItems(appData.works);
    const ids = moveInQueue(items, id, where);
    if (ids.join() === items.map(w => w.id).join()) return;
    mutate(() => { ids.forEach((wid, i) => { const w = getWorkById(wid); if (w) w.queuePos = i * 10; }); }, null, { label: 'Ordenar la cola' });
}
['top', 'up', 'down'].forEach(where => { FEATURE_ACTIONS['queue-' + where] = id => reorderQueue(id, where); });
FEATURE_ACTIONS.surprise = () => {
    const w = pickSurprise(appData.works, { mood: queueUi.mood, type: queueUi.type, bl: queueUi.bl, available: queueUi.available, time: queueUi.time, avoid: queueUi.avoid, skip: queueUi.picked });
    queueUi.picked = w ? w.id : '-';
    $('queueSurprise').innerHTML = surpriseHtml();
};
FEATURE_ACTIONS['surprise-go'] = (id, el) => {
    queueUi.mood = 'cualquiera'; queueUi.time = 'any'; queueUi.avoid = 'none';
    FEATURE_ACTIONS.surprise(); renderQueue();
    const p = document.querySelector('#queueSurprise .queue-pick'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
FEATURE_ACTIONS['qv-mood'] = id => { queueUi.mood = id; renderQueue(); };
FEATURE_ACTIONS['qv-time'] = id => { queueUi.time = queueUi.time === id ? 'any' : id; renderQueue(); };
FEATURE_ACTIONS['open-palette'] = () => openPalette();
document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'queueMood') { queueUi.mood = t.value; renderQueue(); }
    else if (t.id === 'queueTime') queueUi.time = t.value;
    else if (t.id === 'queueAvoid') queueUi.avoid = t.value;
    else if (t.id === 'queueType') queueUi.type = t.value;
    else if (t.id === 'queueBl') queueUi.bl = t.checked;
    else if (t.id === 'queueAvail') queueUi.available = t.checked;
});
document.addEventListener('input', e => {
    if (e.target.id === 'qvSearch') { queueUi.q = e.target.value; const pos = e.target.selectionStart; renderQueue(); const s = $('qvSearch'); s.value = queueUi.q; s.focus(); s.setSelectionRange(pos, pos); return; }
    if (e.target.id !== 'marathonHours') return;
    queueUi.hours = e.target.value;
    $('marathonBody').innerHTML = marathonHtml();
});

// ============================================================
// CALENDARIO DEL MES (Centro de Emisión)
// ============================================================
const calUi = { year: new Date().getFullYear(), month: new Date().getMonth(), day: '' };
const CAL_MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const eventColor = w => { const h = platformHue(w.platform); return h < 0 ? TYPE_META[w.type].color : `hsl(${h} 65% 55%)`; };
function eventLabel(e) { return `${e.work.title} · ${e.season ? 'T' + e.season + ' ' : ''}ep ${e.episode}`; }
function renderMonthCalendar() {
    const box = $('monthCalendar');
    if (!box) return;
    const weeks = monthMatrix(calUi.year, calUi.month);
    const from = weeks[0][0].iso, to = weeks[weeks.length - 1][6].iso;
    const events = calendarEvents(appData.works, from, to);
    const byDay = new Map();
    events.forEach(e => { if (!byDay.has(e.date)) byDay.set(e.date, []); byDay.get(e.date).push(e); });
    const today = localISO(Date.now());
    $('calTitle').textContent = `${CAL_MONTHS[calUi.month][0].toUpperCase()}${CAL_MONTHS[calUi.month].slice(1)} ${calUi.year}`;
    box.innerHTML = `<div class="month-head">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<span>${d}</span>`).join('')}</div>` + weeks.map(wk => `<div class="month-week">${wk.map(d => {
        const evs = byDay.get(d.iso) || [];
        return `<button type="button" class="month-day ${d.inMonth ? '' : 'is-out'} ${d.iso === today ? 'is-today' : ''} ${calUi.day === d.iso ? 'is-picked' : ''} ${evs.length ? 'has-events' : ''}" data-act="cal-day" data-id="${d.iso}" aria-label="${d.day} de ${CAL_MONTHS[new Date(d.iso + 'T12:00:00').getMonth()]}${evs.length ? ', ' + evs.length + (evs.length === 1 ? ' episodio' : ' episodios') : ''}">
            <span class="num">${d.day}</span>
            <span class="dots">${evs.slice(0, 3).map(e => `<i class="${e.projected ? 'is-proj' : ''}" style="background:${eventColor(e.work)}" title="${esc(eventLabel(e))}"></i>`).join('')}${evs.length > 3 ? `<em>+${evs.length - 3}</em>` : ''}</span></button>`;
    }).join('')}</div>`).join('');
    const list = calUi.day ? byDay.get(calUi.day) || [] : events.filter(e => e.date.slice(0, 7) === `${calUi.year}-${String(calUi.month + 1).padStart(2, '0')}`);
    const title = calUi.day ? `📌 ${esc(fmtDate(calUi.day))}` : 'Todo el mes';
    $('calDay').innerHTML = `<div class="detail-section-title">${title}</div>` + (list.length
        ? `<ul class="cal-list">${list.map(e => `<li><button type="button" class="cal-item" data-open="${e.work.id}"><i style="background:${eventColor(e.work)}"></i><span><b>${esc(e.work.title)}</b> <small>${e.season ? 'T' + e.season + ' · ' : ''}Ep ${e.episode}${e.projected ? ' · estimado' : ''}${e.work.platform ? ' · ' + esc(e.work.platform) : ''}</small></span><span class="when">${calUi.day ? '' : esc(fmtDate(e.date))}</span></button></li>`).join('')}</ul>`
        : '<p class="hint">Nada sale en estas fechas. Pulsa “🔄 Próximos episodios” o rellena el día de emisión de lo que sigues.</p>');
}
FEATURE_ACTIONS['cal-prev'] = () => { calUi.month--; if (calUi.month < 0) { calUi.month = 11; calUi.year--; } calUi.day = ''; renderMonthCalendar(); };
FEATURE_ACTIONS['cal-next'] = () => { calUi.month++; if (calUi.month > 11) { calUi.month = 0; calUi.year++; } calUi.day = ''; renderMonthCalendar(); };
FEATURE_ACTIONS['cal-today'] = () => { const d = new Date(); calUi.year = d.getFullYear(); calUi.month = d.getMonth(); calUi.day = localISO(d); renderMonthCalendar(); };
FEATURE_ACTIONS['cal-day'] = iso => { calUi.day = calUi.day === iso ? '' : iso; renderMonthCalendar(); };

/*
 * Mi Anime · visionados.js
 * Páginas "Estantes" (filas de portadas sobre una balda) y "Visionados" (diario por meses con resumen del año).
 * La lógica está en readingkit.js; aquí solo se pinta.
 */
'use strict';
let readingsYear = 0; // 0 = el año actual

function shelfBook(w) {
    const p = getProgress(w);
    return `<button class="bshelf-book" data-open="${esc(w.id)}" title="${esc(w.title)}${w.author ? ' · ' + esc(w.author) : ''}">
        ${img(w.image, w.type, w.title)}
        ${w.status === 'viendo' && p > 0 ? `<span class="bshelf-progress"><span style="width:${p}%"></span></span>` : ''}
        ${w.saga && Number(w.sagaNumber) ? `<span class="bshelf-no">#${esc(w.sagaNumber)}</span>` : ''}
    </button>`;
}
function renderShelves() {
    const shelves = shelvesOf(appData.works, appData.collections);
    $('shelvesBody').innerHTML = shelves.map(s => `
        <section class="bshelf" data-shelf="${esc(s.id)}">
            <div class="bshelf-head">
                <h3 class="section-title">${esc(s.icon)} ${esc(s.label)} <span class="muted">${s.works.length}</span></h3>
                ${s.auto ? '' : `<button class="btn btn-secondary btn-sm" data-act="coll-edit" data-id="${esc(s.id)}">✎ Editar</button>`}
            </div>
            <div class="bshelf-row">${s.works.length ? s.works.map(shelfBook).join('') : `<p class="bshelf-empty muted">${s.id === 'planned' ? 'Aquí irán los animes que quieres leer.' : 'Estante vacío. Agrega animes desde su ficha con 🗂️.'}</p>`}</div>
            <div class="bshelf-plank" aria-hidden="true"></div>
        </section>`).join('');
}

const readKindLabel = e => (e.kind === 'reread' ? `🔁 ${e.n}ª vez` : e.kind === 'current' ? (e.n ? `🔁 ${e.n}ª vez · viendo` : '📖 Viendo') : '✓ Visto');
function readingRow(e) {
    const w = getWorkById(e.workId);
    const bits = [e.author, e.start && e.end ? `${fmtDate(e.start)} → ${fmtDate(e.end)}` : e.end ? fmtDate(e.end) : e.start ? `desde ${fmtDate(e.start)}` : '',
        e.days ? `${e.days} ${e.days === 1 ? 'día' : 'días'}` : '', e.pagesPerDay ? `${e.pagesPerDay} eps/día` : '', e.pages ? `${e.pages} eps` : ''].filter(Boolean);
    return `<button class="read-row" data-open="${esc(e.workId)}">
        <span class="read-cover">${w ? img(w.image, w.type, w.title) : ''}</span>
        <span class="read-main"><b>${esc(e.title)}</b><small>${esc(bits.join(' · '))}</small>${e.note ? `<small class="read-note">“${esc(e.note)}”</small>` : ''}</span>
        <span class="read-side"><span class="pill">${esc(readKindLabel(e))}</span>${e.rating ? `<span class="read-stars">${getStars(e.rating)}</span>` : ''}</span>
    </button>`;
}
function renderReadings() {
    const entries = readEntries(appData.works);
    const years = readingYears(entries);
    const thisYear = new Date().getFullYear();
    const year = readingsYear || thisYear;
    const opts = [...new Set([thisYear, ...years])].sort((a, b) => b - a);
    const y = readingYear(entries, year);
    const goal = Number(appData.settings.yearGoal) || 0;
    const stat = (v, l) => `<div class="read-stat"><b>${v}</b><small>${l}</small></div>`;
    $('readingsSummary').innerHTML = `
        <div class="section-header"><h3 class="section-title">📅 ${year}</h3>
            <select class="filter-select" id="readingsYearSel" aria-label="Año">${opts.map(o => `<option value="${o}" ${o === year ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
        <div class="read-stats">
            ${stat(goal && year === thisYear ? `${y.books} / ${goal}` : y.books, y.books === 1 ? 'lectura' : 'visionados')}
            ${stat(y.pages.toLocaleString(APP_LOCALE), 'episodios')}
            ${stat(y.avgDays ? y.avgDays + ' días' : '–', 'por anime (media)')}
            ${stat(y.avgRating ? '★ ' + y.avgRating : '–', 'nota media')}
        </div>
        ${y.longest || y.fastest ? `<p class="muted read-extremes">${y.longest ? `📕 El más largo: <b>${esc(y.longest.title)}</b> (${y.longest.pages} eps). ` : ''}${y.fastest ? `⚡ El más rápido: <b>${esc(y.fastest.title)}</b> (${y.fastest.days} ${y.fastest.days === 1 ? 'día' : 'días'}).` : ''}</p>` : ''}`;
    renderReadingsCalendar(entries, year);
    const groups = groupReadEntries(entries);
    $('readingsLog').innerHTML = groups.length ? groups.map(g => `
        <section class="read-group">
            <div class="section-header"><h3 class="section-title">${esc(g.label)} <span class="muted">${g.books}${g.pages ? ' · ' + g.pages.toLocaleString(APP_LOCALE) + ' eps' : ''}</span></h3></div>
            ${g.entries.map(readingRow).join('')}
        </section>`).join('') : emptyState('📅', 'Aún no hay visionados', 'Cuando empieces o termines un anime, aparecerá aquí con sus fechas.', 'anime');
    const sel = $('readingsYearSel');
    if (sel) sel.addEventListener('change', () => { readingsYear = Number(sel.value) || 0; renderReadings(); });
}


// Calendario del año: un cuadrito por día; más oscuro = más animes empezados o terminados ese día.
function renderReadingsCalendar(entries, year) {
    const counts = {};
    entries.forEach(e => [e.start, e.end].forEach(d => { if (d && d.startsWith(String(year))) counts[d] = (counts[d] || 0) + 1; }));
    const days = Object.keys(counts).length;
    const months = RK_MONTHS.map((m, mi) => {
        const n = new Date(year, mi + 1, 0).getDate();
        const first = (new Date(year, mi, 1).getDay() + 6) % 7;
        let cells = '<i class="cal-pad"></i>'.repeat(first);
        for (let d = 1; d <= n; d++) {
            const key = `${year}-${String(mi + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const c = counts[key] || 0;
            cells += `<i class="cal-day ${c ? 'on l' + Math.min(c, 3) : ''}" title="${d} ${m}${c ? ' · ' + c + (c === 1 ? ' registro' : ' registros') : ''}"></i>`;
        }
        return `<div class="cal-month"><small>${esc(m.slice(0, 3))}</small><div class="cal-grid">${cells}</div></div>`;
    }).join('');
    $('readingsCalendar').innerHTML = `<div class="section-header"><h3 class="section-title">Calendario <span class="muted">${days} ${days === 1 ? 'día con actividad' : 'días con actividad'}</span></h3></div><div class="cal-year">${months}</div>`;
}

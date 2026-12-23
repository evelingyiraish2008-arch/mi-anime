'use strict';
const { test, expect } = require('@playwright/test');
const { openApp, goTo, stored, reloadSaved } = require('./helpers');

const PAGES = ['home', 'books', 'shelves', 'readings', 'persons', 'stats', 'collections', 'notes', 'settings'];

test('todas las secciones cargan sin errores ni desborde horizontal', async ({ page }) => {
    const errors = await openApp(page);
    for (const name of PAGES) {
        await goTo(page, name);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `desborde en ${name}`).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
});

test('agregar un anime lo guarda y aparece en la estantería', async ({ page }) => {
    const errors = await openApp(page);
    await page.locator('#page-home [data-add="anime"]').click();
    await expect(page.locator('#workModal')).toHaveClass(/active/);
    await page.fill('#f_title', 'Anime de prueba');
    await page.locator('#chip_actors').pressSequentially('Autora Test,'); // la coma lo deja como nombre (sin ficha)
    await page.locator('#workForm [data-field="totalEpisodes"]').fill('300');
    await page.locator('#workForm [data-field="progress"]').fill('999');
    await page.click('#workSaveBtn');
    await expect(page.locator('#workModal')).not.toHaveClass(/active/);

    await goTo(page, 'books');
    await expect(page.locator('#booksGrid')).toContainText('Anime de prueba');
    const book = (await stored(page)).works.find(w => w.title === 'Anime de prueba');
    expect(book).toMatchObject({ type: 'anime', actors: 'Autora Test', totalEpisodes: 300, status: 'viendo' });
    expect(book.progress).toBe(300); // se limita al total de episodios
    expect(errors).toEqual([]);
});

test('el título es obligatorio', async ({ page }) => {
    await openApp(page);
    await page.locator('#page-home [data-add="anime"]').click();
    await page.click('#workSaveBtn');
    await expect(page.locator('#workModal')).toHaveClass(/active/);
    await expect(page.locator('.toast').last()).toContainText('obligatorio');
});

test('el HTML en los títulos se muestra como texto', async ({ page }) => {
    const errors = await openApp(page);
    await page.locator('#page-home [data-add="anime"]').click();
    await page.fill('#f_title', '<img src=x onerror="window.__xss=1">Hack');
    await page.click('#workSaveBtn');
    await goTo(page, 'books');
    await expect(page.locator('#booksGrid .card-title').filter({ hasText: '<img src=x' })).toHaveCount(1);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expect(errors).toEqual([]);
});

test('editar y eliminar un anime', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'books');
    const card = page.locator('#booksGrid .card', { hasText: 'Given' });
    await card.click();
    await expect(page.locator('#detailPanel')).toHaveClass(/active/);
    await page.locator('#detailPanel [data-act="edit"]').click();
    await expect(page.locator('#f_status')).toHaveValue('terminado'); // el estado no se pierde al editar
    await page.fill('#f_title', 'Given (editado)');
    await page.click('#workSaveBtn');
    await expect(page.locator('#detailPanel .detail-title')).toHaveText('Given (editado)');

    page.once('dialog', d => d.accept());
    await page.locator('#detailPanel [data-act="delete"]').click();
    await expect(page.locator('#detailPanel')).not.toHaveClass(/active/);
    await expect(page.locator('#booksGrid')).not.toContainText('Given');
    // Va a la papelera: sigue guardada, marcada como borrada
    expect((await stored(page)).works.find(w => w.id === 'w2').trashedAt).toBeGreaterThan(0);
});

test('avanzar el progreso hasta el final marca el anime como terminada', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => {
        const w = appData.works.find(x => x.id === 'w4');
        w.progress = 461;
        saveData();
        openDetail('w4');
    });
    await page.locator('#detailPanel [data-act="progress"]').click();
    await expect(page.locator('.toast').last()).toContainText('Terminaste');
    const w = (await stored(page)).works.find(x => x.id === 'w4');
    expect(w).toMatchObject({ progress: 26, status: 'terminado' });
    expect(w.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test('favoritos, notas y colecciones desde el detalle', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => openDetail('w2'));
    const panel = page.locator('#detailPanel');

    await panel.locator('[data-act="fav"]').click();
    await expect(panel.locator('[data-act="fav"]')).toContainText('❤️');

    await panel.locator('summary', { hasText: 'Mis notas' }).click();
    await page.fill('#detailNote', 'Una nota de prueba');
    await panel.locator('[data-act="note-save"]').click();

    await panel.locator('[data-act="collect"]').click();
    await page.locator('#sheetModal label', { hasText: 'Mi lista' }).locator('input').check();
    await page.keyboard.press('Escape');
    await expect(page.locator('#sheetModal')).not.toHaveClass(/active/);

    const data = await stored(page);
    expect(data.works.find(w => w.id === 'w2').favorite).toBe(true);
    expect(data.notes.find(n => n.workId === 'w2').content).toBe('Una nota de prueba');
    expect(data.collections.find(c => c.name === 'Mi lista').items).toContain('w2');

    await page.keyboard.press('Escape');
    await goTo(page, 'notes');
    await expect(page.locator('#notesList')).toContainText('Una nota de prueba');
});

test('la búsqueda global abre el resultado con Enter', async ({ page }) => {
    await openApp(page);
    await page.fill('#globalSearch', 'given');
    await expect(page.locator('.search-result').first()).toContainText('Given');
    await page.keyboard.press('Enter');
    await expect(page.locator('#detailPanel .detail-title')).toHaveText('Given');
});

test('personas: crear y ver sus animes vinculadas', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'persons');
    await page.click('#addPersonBtn');
    await page.fill('#personName', 'Isabel Allende');
    await page.click('#personSaveBtn');
    await expect(page.locator('.person-card', { hasText: 'Isabel Allende' })).toHaveCount(1);
    await page.locator('.person-card', { hasText: 'Junya Enoki' }).first().click(); // autor de ejemplo con su anime
    await expect(page.locator('#personDetailOverlay')).toHaveClass(/active/);
    await expect(page.locator('#personDetailCard')).toContainText('Jujutsu Kaisen');
});

test('las imágenes rotas se cambian por su ilustración', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => { appData.works[0].image = 'https://invalid.invalid/x.png'; saveData(); openDetail(appData.works[0].id); });
    const poster = page.locator('#detailPanel .detail-poster img');
    await expect(poster).toHaveAttribute('src', /^data:image\/svg\+xml/);
});

test('modo claro y color de acento se guardan', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'settings');
    await page.click('#themeToggle');
    await page.click('[data-color="#10b981"]');
    await reloadSaved(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
    expect(accent).toBe('#10b981');
});

test('los datos se mantienen al recargar y borrar todo no vuelve a cargar los ejemplos', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'settings');
    page.on('dialog', d => d.accept());
    await page.click('#wipeBtn');
    await expect(page.locator('.toast').last()).toContainText('borrados');
    await reloadSaved(page);
    expect((await stored(page)).works).toEqual([]);
    await goTo(page, 'books');
    await expect(page.locator('#booksGrid .empty-state')).toBeVisible();
});

test('exportar e importar una copia de seguridad', async ({ page }, testInfo) => {
    await openApp(page);
    await goTo(page, 'settings');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
    const file = testInfo.outputPath('backup.json');
    await download.saveAs(file);

    await page.evaluate(() => { appData.works = []; saveData(); });
    page.on('dialog', d => d.accept());
    await page.setInputFiles('#importFileInput', file);
    await expect(page.locator('.toast').last()).toContainText('importados');
    expect((await stored(page)).works).toHaveLength(4);
});

test('una imagen subida se reduce antes de guardarse', async ({ page }) => {
    await openApp(page);
    await page.locator('#page-home [data-add="anime"]').click();
    // Genera un PNG grande en el propio navegador y lo sube
    const png = await page.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 2400; c.height = 3600;
        const ctx = c.getContext('2d');
        for (let i = 0; i < 400; i++) { ctx.fillStyle = `hsl(${i},70%,50%)`; ctx.fillRect(Math.random() * 2400, Math.random() * 3600, 300, 300); }
        return c.toDataURL('image/png').split(',')[1];
    });
    await page.setInputFiles('#workImageFile', { name: 'grande.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await expect(page.locator('#f_image')).toHaveValue(/^idb:img_/);
    const dims = await page.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r([i.width, i.height]); i.src = imageSrc(document.getElementById('f_image').value, 'anime'); }));
    expect(dims[0]).toBeLessThanOrEqual(1000);
    expect(dims[1]).toBeLessThanOrEqual(1500);
});

test('las notas de ejemplo no aparecen como editadas en 1970', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'notes');
    await expect(page.locator('#notesList .note-card')).toHaveCount(1);
    await expect(page.locator('#notesList')).not.toContainText('1970');
    await expect(page.locator('#notesList')).not.toContainText('Editada');
});

test('cada sección elige su propia imagen entre tus animes', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => {
        const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
        appData.works.forEach((w, i) => { w.banner = px + '#b' + i; });
        saveData(); navigateTo('books');
    });
    const art = async p => { await page.evaluate(n => navigateTo(n), p); return page.locator(`#page-${p} > .page-header`).evaluate(e => e.style.getPropertyValue('--art')); };
    const a = await art('books'), b = await art('characters'), c = await art('readings');
    expect([a, b, c].every(x => x.includes('data:image'))).toBe(true);
    expect(new Set([a, b, c]).size).toBe(3); // no se repite la misma imagen en secciones seguidas
    expect(errors).toEqual([]);
});

test('ficha del anime en página completa: progreso, temporadas, episodios y dónde ver', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => { const w = getWorkById('w1'); w.totalEpisodes = 28; w.progress = 10; w.seasons = 2; saveData(); openDetail('w1'); });
    const panel = page.locator('#detailPanel');
    await expect(panel.locator('.dp-progress')).toContainText('10 / 28');
    await expect(panel.locator('.dp-season')).toHaveCount(2);
    await expect(panel.locator('.dp-ep.is-now')).toContainText('Episodio 11');
    await panel.locator('.dp-ep', { hasText: 'Episodio 13' }).click(); // pulsar un episodio lo marca como visto hasta ahí
    await expect(panel.locator('.dp-progress')).toContainText('13 / 28');
    await panel.locator('.dp-season').nth(1).click();
    await expect(panel.locator('.dp-eps')).toContainText('Temporada 2');
    // nueva temporada con nombre propio
    await panel.locator('[data-act="season-edit"][data-item="new"]').click();
    await page.fill('#seName', 'La película');
    await page.fill('#seEps', '1');
    await page.click('[data-act="season-save"]');
    await expect(panel.locator('.dp-season')).toHaveCount(3);
    await expect(panel.locator('.dp-season').last()).toContainText('La película');
    // dónde ver
    await panel.locator('[data-act="watch-add"]').click();
    await page.fill('#wlUrl', 'https://www.crunchyroll.com/frieren');
    await page.click('[data-act="watch-save"]');
    await expect(panel.locator('.dp-where a')).toContainText('Crunchyroll');
    expect(errors).toEqual([]);
});

test('video dentro de la app: se agrega un opening y se reproduce sin salir', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => openDetail('w1'));
    await page.locator('#detailPanel .dp-play').click();
    await expect(page.locator('#sheetModal .video-empty')).toBeVisible();
    await page.fill('#videoUrl', 'https://youtu.be/dQw4w9WgXcQ');
    await page.click('[data-act="video-add"]');
    await expect(page.locator('#sheetModal iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
    await expect(page.locator('#sheetModal .video-tabs')).toContainText('Opening');
    await page.fill('#videoUrl', 'no es un enlace');
    await page.click('[data-act="video-add"]');
    await expect(page.locator('#sheetModal iframe')).toHaveCount(1);
    expect(errors).toEqual([]);
});

test('unir temporadas sueltas en una sola ficha', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => {
        const now = Date.now();
        appData.works = [
            { id: 'k1', type: 'anime', title: 'Mundo Roto', status: 'terminado', totalEpisodes: 12, progress: 12, year: 2019, createdAt: now },
            { id: 'k2', type: 'anime', title: 'Mundo Roto 2nd Season', status: 'viendo', totalEpisodes: 13, progress: 3, year: 2021, createdAt: now },
            { id: 'o1', type: 'anime', title: 'Otro Distinto', status: 'viendo', totalEpisodes: 12, progress: 1, createdAt: now }
        ];
        appData.notes = [{ id: 'n1', workId: 'k2', workTitle: 'Mundo Roto 2nd Season', content: 'nota', createdAt: now }];
        saveData(); refreshView();
    });
    await goTo(page, 'settings');
    await page.click('#seasonsMergeBtn');
    await expect(page.locator('#sheetModal .merge-group')).toHaveCount(1);
    await page.click('[data-act="seasons-merge"]');
    const s = await page.evaluate(() => ({ live: appData.works.filter(w => !w.trashedAt).map(w => w.id), main: getWorkById('k1'), note: appData.notes[0].workId }));
    expect(s.main.seasonList.map(x => x.name)).toEqual(['Temporada 1', 'Temporada 2']);
    expect(s.main.progress).toBe(15);
    expect(s.main.totalEpisodes).toBe(25);
    expect(s.main.status).toBe('viendo');
    expect(s.note).toBe('k1');
    expect(s.live).not.toContain('k2');
    expect(errors).toEqual([]);
});

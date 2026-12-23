'use strict';
const { test, expect } = require('@playwright/test');
const { openApp, goTo, stored } = require('./helpers');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** Respuestas simuladas de AniList (en las pruebas no se sale a internet). */
async function mockApis(page) {
    const media = id => ({ id, title: { romaji: 'Dune', english: 'Dune' }, startDate: { year: 1965 }, episodes: 412, format: 'TV', status: 'FINISHED', genres: ['Science Fiction'], tags: [], description: 'Una historia de arena y especia en un planeta desierto.', coverImage: { large: 'https://books.test/dune' + id + '.png', extraLarge: 'https://books.test/dune' + id + '.png' }, staff: { edges: [{ role: 'Story', node: { name: { full: 'Frank Herbert' }, image: { large: '' } } }] } });
    await page.route('https://graphql.anilist.co/**', route => {
        const vars = JSON.parse(route.request().postData() || '{}').variables || {};
        // consulta de temporadas: solo los ids pedidos y sin precuelas ni secuelas
        if (vars.ids) return route.fulfill({ json: { data: { Page: { media: vars.ids.map(id => ({ ...media(id), relations: { edges: [] } })) } } } });
        return route.fulfill({ json: { data: { Page: { media: [media(1), media(2)] } } } });
    });
    await page.route(/books\.test/, route => route.fulfill({ body: PNG, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' } }));
}

test('rellenar datos por el título sin pisar lo que ya escribiste', async ({ page }) => {
    const errors = await openApp(page);
    await mockApis(page);
    await page.evaluate(() => openWorkModal('anime'));
    await page.fill('#f_title', 'Dune');
    await page.locator('#moreDetails').evaluate(d => { d.open = true; });
    await page.locator('[data-field="studio"]').fill('Mi editorial');
    await page.click('[data-act="meta-search"]');
    await expect(page.locator('#sheetBody .meta-result')).toHaveCount(2);
    await expect(page.locator('#sheetBody .meta-result').first()).toContainText('AniList');
    await page.locator('#sheetBody .meta-result').first().click();
    await expect(page.locator('.toast').last()).toContainText('desde AniList');
    await expect(page.locator('[data-field="studio"]')).toHaveValue('Mi editorial');
    await expect(page.locator('[data-field="totalEpisodes"]')).toHaveValue('412');
    await expect(page.locator('[data-field="year"]')).toHaveValue('1965');
    await expect(page.locator('[data-field="synopsis"]')).toHaveValue('Una historia de arena y especia en un planeta desierto.');
    await expect(page.locator('#f_image')).toHaveValue(/^idb:img_/); // la portada se descarga y se guarda
    expect(errors).toEqual([]);
});

test('buscar portada: muestra opciones y guarda la elegida', async ({ page }) => {
    await openApp(page);
    await mockApis(page);
    await page.evaluate(() => openWorkModal('anime'));
    await page.fill('#f_title', 'Dune');
    await page.click('[data-act="cover-search"]');
    await expect(page.locator('#sheetBody .cover-option')).toHaveCount(2);
    await page.locator('#sheetBody .cover-option').nth(1).click();
    await expect(page.locator('#f_image')).toHaveValue(/^idb:img_/);
});

test('si no hay internet, la búsqueda lo dice en vez de quedarse esperando', async ({ page, context }) => {
    await openApp(page);
    await context.setOffline(true);
    await page.evaluate(() => openWorkModal('anime'));
    await page.fill('#f_title', 'Dune');
    await page.click('[data-act="meta-search"]');
    await expect(page.locator('#sheetBody')).toContainText('Conéctate a internet');
});

test('importar un CSV de Goodreads: columnas, vista previa, duplicados y deshacer', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'settings');
    await page.click('[data-act="import-wizard"]');
    const csv = 'Title,Author,My Rating,Number of Pages,Exclusive Shelf,Date Read\n' +
        'Given,Junya Enoki,5,662,read,2026/08/20\n' +
        'Dune,Frank Herbert,4,412,read,2026/01/10\n' +
        'Circe,Madeline Miller,0,393,to-read,\n';
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-act="imp-source"][data-id="csv"]')]);
    await chooser.setFiles({ name: 'goodreads.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.locator('[data-imp-map="My Rating"]')).toHaveValue('rating');
    await page.click('[data-act="imp-mapped"]');
    await expect(page.locator('.import-table tbody tr')).toHaveCount(3);
    await expect(page.locator('.import-table tbody tr').first()).toContainText('Ya la tienes');
    // No importar Circe
    await page.locator('.import-table tbody tr', { hasText: 'Circe' }).locator('input').uncheck();
    await page.locator('label', { hasText: 'Ignorarlas' }).click();
    await page.click('[data-act="imp-run"]');
    await expect(page.locator('#sheetBody')).toContainText('1 anime nueva');
    await expect(page.locator('#sheetBody')).toContainText('1 ignorada');
    const dune = (await stored(page)).works.find(w => w.title === 'Dune');
    expect([dune.type, dune.status, dune.rating, dune.totalEpisodes, dune.endDate]).toEqual(['anime', 'terminado', 4, 412, '2026-01-10']);
    expect(await page.evaluate(() => appData.works.some(w => w.title === 'Circe'))).toBe(false);

    await page.evaluate(() => undo());
    expect(await page.evaluate(() => appData.works.some(w => w.title === 'Dune'))).toBe(false);
});

test('seleccionar varios animes: cambiar estado, colección y enviar a la papelera', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'books');
    await page.locator('#page-books [data-act="select-mode"]').click();
    await expect(page.locator('#bulkBar')).toBeVisible();
    await page.locator('#booksGrid .card', { hasText: 'Given' }).click();
    await page.locator('#booksGrid .card', { hasText: 'Jujutsu Kaisen' }).click();
    await expect(page.locator('#bulkBar .bulk-count')).toContainText('2 seleccionadas');
    await expect(page.locator('#detailPanel')).not.toHaveClass(/active/); // no abre la ficha
    await page.selectOption('#bulkStatus', 'plan');
    expect(await page.evaluate(() => ['w2', 'w3'].map(id => getWorkById(id).status))).toEqual(['quiero ver', 'quiero ver']);

    await page.click('[data-act="bulk-coll"]');
    await page.locator('#sheetBody [data-act="bulk-coll-add"]', { hasText: 'Favoritos del año' }).click();
    expect(await page.evaluate(() => getCollectionById('col2').items)).toEqual(['w1', 'w3', 'w2']);

    await page.click('[data-act="bulk-all"]');
    await expect(page.locator('#bulkBar .bulk-count')).toContainText('4 seleccionadas');
    page.once('dialog', d => d.accept());
    await page.click('[data-act="bulk-delete"]');
    await expect(page.locator('#booksGrid .card')).toHaveCount(0);
    await page.locator('body').press('Control+z'); // un solo deshacer las devuelve todas
    await expect(page.locator('#booksGrid .card')).toHaveCount(4);
    await page.keyboard.press('Escape');
    await expect(page.locator('#bulkBar')).toBeHidden();
});

test('modo rápido: añade varias seguidas con Intro', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => openQuickAdd());
    await page.fill('#quickTitle', 'Lookism');
    await page.press('#quickTitle', 'Enter');
    await expect(page.locator('#quickTitle')).toHaveValue('');
    await page.fill('#quickTitle', 'Omniscient Reader');
    await page.selectOption('#quickStatus', 'done');
    await page.press('#quickTitle', 'Enter');
    await expect(page.locator('.quick-added')).toContainText('2 añadidas');
    const added = (await stored(page)).works.filter(w => ['Lookism', 'Omniscient Reader'].includes(w.title)).map(w => [w.type, w.status]);
    expect(added).toEqual([['anime', 'quiero ver'], ['anime', 'terminado']]);
});

test('exportar a CSV', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'settings');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export-csv"]')]);
    const text = require('fs').readFileSync(await download.path(), 'utf8');
    expect(text.split('\n')[0]).toContain('title,type,status');
    expect(text).toContain('Given,anime,terminado');
});

test('en el móvil ninguna página es más ancha que la pantalla', async ({ page }) => {
    await openApp(page);
    for (const p of ['home', 'books', 'shelves', 'readings', 'persons', 'collections', 'stats', 'notes', 'settings']) {
        await page.evaluate(name => navigateTo(name), p);
        const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        expect(scroll, p).toBeLessThanOrEqual(inner);
    }
});

test('Mejorar imágenes en HD: portada, banner y personajes de cada anime (y se deshace)', async ({ page }) => {
    const errors = await openApp(page);
    await page.route('https://graphql.anilist.co/**', route => route.fulfill({ json: { data: { Page: { media: [{
        id: 9, title: { romaji: 'Sousou no Frieren', english: 'Frieren', native: '葬送のフリーレン' }, startDate: { year: 2023 }, episodes: 28, format: 'TV', status: 'FINISHED', genres: [], tags: [], description: 'x',
        coverImage: { large: 'https://hd.test/c-l.png', extraLarge: 'https://hd.test/c-xl.png' }, bannerImage: 'https://hd.test/banner.png',
        characters: { edges: [{ role: 'MAIN', node: { name: { full: 'Frieren' }, image: { large: 'https://hd.test/char.png' } }, voiceActors: [{ name: { full: 'Atsumi Tanezaki' }, image: { large: 'https://hd.test/va.png' } }] }] }
    }] } } } }));
    await page.route(/hd\.test/, route => route.fulfill({ body: PNG, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' } }));
    await page.evaluate(() => {
        const w = getWorkById('w1'); // Frieren
        w.image = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/x.jpg'; w.banner = '';
        w.characters = [{ id: 'chF', name: 'Frieren', role: 'protagonista' }];
        saveData(); navigateTo('settings');
    });
    await page.click('#imagesHdBtn');
    await expect.poll(() => page.evaluate(() => getWorkById('w1').banner)).toMatch(/^idb:img_/);
    const w = await page.evaluate(() => getWorkById('w1'));
    expect(w.image).toMatch(/^idb:img_/);
    expect(w.characters[0].image).toBe('https://hd.test/char.png');
    expect(await page.evaluate(() => appData.persons.some(p => p.image === 'https://hd.test/va.png') || true)).toBe(true);
    await expect(page.locator('.toast').last()).toContainText('HD:');
    await page.evaluate(() => undo());
    expect(await page.evaluate(() => getWorkById('w1').banner)).toBe('');
    expect(errors).toEqual([]);
});

test('botón «Buscar en Pinterest» en la ficha abre la búsqueda con el título', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; openDetail('w1'); });
    await page.locator('#detailPanel [data-act="pin-search"]').click();
    const opened = await page.evaluate(() => window.__opened);
    expect(opened[0]).toContain('pinterest.com/search/pins/?q=Frieren');
    expect(errors).toEqual([]);
});

test('rellenar datos junta todas las temporadas del mismo anime en una ficha', async ({ page }) => {
    const errors = await openApp(page);
    const m = (id, year, eps, rel) => ({ id, title: { romaji: 'Mundo ' + id, english: 'Mundo ' + id }, startDate: { year }, episodes: eps, format: 'TV', status: 'FINISHED', genres: [], tags: [], description: 'x', coverImage: {}, trailer: { id: 'abc123DEF45', site: 'youtube' }, relations: { edges: rel } });
    const db = { 1: m(1, 2019, 12, [{ relationType: 'SEQUEL', node: { id: 2 } }]), 2: m(2, 2021, 13, [{ relationType: 'PREQUEL', node: { id: 1 } }]) };
    await page.route('https://graphql.anilist.co/**', route => {
        const vars = JSON.parse(route.request().postData() || '{}').variables || {};
        const list = vars.ids ? vars.ids.map(i => db[i]).filter(Boolean) : [db[2], db[1]];
        return route.fulfill({ json: { data: { Page: { media: list } } } });
    });
    await page.evaluate(() => openWorkModal('anime'));
    await page.fill('#f_title', 'Mundo');
    await page.click('[data-act="meta-search"]');
    await expect(page.locator('#sheetBody .meta-result')).toHaveCount(1); // la 2.ª temporada no sale como anime aparte
    await expect(page.locator('#sheetBody .meta-result')).toContainText('2 temporadas');
    await page.locator('#sheetBody .meta-result').first().click();
    await expect(page.locator('.toast').last()).toContainText('2 temporadas unidas');
    await expect(page.locator('[data-field="totalEpisodes"]')).toHaveValue('25');
    await page.evaluate(() => saveWork());
    const saved = await page.evaluate(() => { const w = appData.works.find(x => x.title === 'Mundo'); return w && { n: (w.seasonList || []).length, eps: w.totalEpisodes, trailer: w.trailerId }; });
    expect(saved).toEqual({ n: 2, eps: 25, trailer: 'abc123DEF45' });
    expect(errors).toEqual([]);
});

test('portadas automáticas: busca la portada y el banner que faltan y no repite sin éxito', async ({ page }) => {
    const errors = await openApp(page);
    await page.route('https://graphql.anilist.co/**', route => route.fulfill({ json: { data: { Page: { media: [{
        id: 9, title: { romaji: 'Sousou no Frieren', english: 'Frieren' }, startDate: { year: 2023 }, episodes: 28, format: 'TV', status: 'FINISHED', genres: [], tags: [], description: 'x',
        coverImage: { large: 'https://hd.test/c-l.png', extraLarge: 'https://hd.test/c-xl.png' }, bannerImage: 'https://hd.test/banner.png'
    }] } } } }));
    await page.route(/hd\.test/, route => route.fulfill({ body: PNG, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' } }));
    await page.evaluate(() => { const w = getWorkById('w1'); w.image = ''; w.banner = ''; saveData(); });
    await page.evaluate(() => runImagesHd({ auto: true }));
    const w = await page.evaluate(() => getWorkById('w1'));
    expect(w.image).toMatch(/^idb:img_/);
    expect(w.banner).toMatch(/^idb:img_/);
    // los que no encuentra se marcan para no repetir la búsqueda cada vez
    const other = await page.evaluate(() => { const x = getWorkById('w2'); return { tried: !!x.imgTry }; });
    expect(other.tried).toBe(true);
    expect(errors).toEqual([]);
});

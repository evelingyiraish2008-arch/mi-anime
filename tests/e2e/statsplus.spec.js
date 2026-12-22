'use strict';
const { test, expect } = require('@playwright/test');
const { openApp, goTo } = require('./helpers');

test('estadísticas avanzadas: comparativas, ritmo, rankings, distribuciones y notas', async ({ page }) => {
    const errors = await openApp(page);
    await goTo(page, 'stats');
    await expect(page.locator('#statsCompareTiles .cmp-tile')).toHaveCount(3);
    await expect(page.locator('#statsPace .pace-item').first()).toBeVisible();
    await expect(page.locator('#statsPace')).toContainText('terminarás hacia el');
    await expect(page.locator('#statsRankings')).toContainText('Mejor anime');
    await expect(page.locator('#statsSpread .viz-strip-row')).toHaveCount(1);
    await expect(page.locator('#statsNotesKpis')).toContainText('notas');
    // Cada gráfico nuevo tiene su tabla
    const card = page.locator('.viz-card', { has: page.locator('#statsSpread') });
    await card.locator('[data-table-toggle]').click();
    await expect(card.locator('table.viz-table')).toBeVisible();
    // Cambiar el periodo cambia los rankings
    await page.locator('[data-act="stats-period"][data-id="prev"]').click();
    await expect(page.locator('[data-stats-period="prev"]')).toHaveClass(/is-on/);
    await expect(page.locator('#statsRankings')).toContainText('Valora tus animes');
    expect(errors).toEqual([]);
});

test('tu año en Mi Anime: historia, navegación e imagen para descargar', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'stats');
    await page.click('[data-act="wrapped"]');
    await expect(page.locator('#wrapped')).toBeVisible();
    await expect(page.locator('.wrapped-big')).toHaveText(/20\d\d/);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.wrapped-text')).toContainText('terminada');
    const bars = await page.locator('.wrapped-bars span').count();
    for (let i = 0; i < bars; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.wrapped-big')).toHaveText('¡Gracias!');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="wrapped-image"]')]);
    expect(download.suggestedFilename()).toMatch(/^mi-anime-20\d\d\.png$/);
    const size = require('fs').statSync(await download.path()).size;
    expect(size).toBeGreaterThan(10000);
    await page.keyboard.press('Escape');
    await expect(page.locator('#wrapped')).toBeHidden();
});

test('panel principal de estadísticas: periodo, top 5 y exportar', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => navigateTo('stats'));
    await expect(page.locator('#statsDash .sd-kpi')).toHaveCount(6);
    await page.locator('[data-act="dash-range"][data-id="3m"]').click();
    await expect(page.locator('[data-act="dash-range"][data-id="3m"]')).toHaveClass(/is-on/);
    await page.locator('[data-act="dash-top"][data-id="rated"]').click();
    await expect(page.locator('.sd-top-row').first()).toContainText('Frieren');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="stats-export"]')]);
    expect(download.suggestedFilename()).toContain('.csv');
    expect(errors).toEqual([]);
});

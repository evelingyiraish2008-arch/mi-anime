'use strict';
const { test, expect } = require('@playwright/test');
const { openApp, goTo, stored } = require('./helpers');

test('Para rever: se marca desde la ficha, sigue contando como terminado y se puede volver a ver ya', async ({ page }) => {
    const errors = await openApp(page);
    const doneBefore = await page.evaluate(() => appData.works.filter(w => isDone(w)).length);
    await page.evaluate(() => openDetail('w2')); // Given, terminado
    await page.locator('#detailPanel [data-act="rewatch-mark"]').click();
    await expect(page.locator('#toastStack')).toContainText('quedó para');
    expect((await stored(page)).works.find(w => w.id === 'w2').status).toBe('para rever');
    await expect(page.locator('#detailPanel')).toContainText('Para rever');
    expect(await page.evaluate(() => appData.works.filter(w => isDone(w)).length)).toBe(doneBefore); // no cambia lo "terminado" de las estadísticas
    // En el formulario es un estado más
    await page.evaluate(() => openWorkModal(null, getWorkById('w2')));
    await expect(page.locator('#f_status')).toHaveValue('para rever');
    await expect(page.locator('#f_status option')).toHaveText(['Viendo', 'Terminado', 'Para rever', 'Quiero ver', 'Abandonado']);
    await page.evaluate(() => closeModal('workModal', { force: true }));
    // Volver a verlo ya lo pone en curso desde el principio
    await page.evaluate(() => openDetail('w2'));
    await page.locator('#detailPanel .detail-actions [data-act="reread-start"]').click();
    const w = (await stored(page)).works.find(x => x.id === 'w2');
    expect([w.status, w.progress, w.rereading]).toEqual(['viendo', 0, true]);
    expect(errors).toEqual([]);
});

test('Para rever en animes, filtro por estado, búsqueda "estado:rever" y cambio de estado en grupo', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => { getWorkById('w2').status = 'para rever'; saveData(); refreshView(); });
    await goTo(page, 'books');
    if (!(await page.locator('#booksFilterBar').isVisible())) await page.click('[data-toggle-filters="booksFilterBar"]');
    await page.selectOption('#booksStatusFilter', 'para rever');
    await expect(page.locator('#booksGrid .card')).toHaveCount(1);
    await expect(page.locator('#booksGrid')).toContainText('Given');
    await expect(page.locator('#booksGrid .card')).toContainText('Para rever');
    await page.selectOption('#booksStatusFilter', 'all');
    await page.fill('#booksSearch', 'estado:repetir');
    await expect(page.locator('#booksGrid .card')).toHaveCount(1);
    // Marcar varios a la vez
    await page.fill('#booksSearch', '');
    const status = await page.evaluate(() => { return statusFor('rewatch', 'anime') + '/' + statusFor('plan', 'anime'); });
    expect(status).toBe('para rever/quiero ver');
    expect(errors).toEqual([]);
});

'use strict';
const test = require('node:test');
const assert = require('node:assert');
const m = require('../../metadata.js');

test('franchiseKey junta las temporadas de un mismo anime', () => {
    assert.strictEqual(m.franchiseKey('Shingeki no Kyojin Season 2'), m.franchiseKey('Shingeki no Kyojin'));
    assert.strictEqual(m.franchiseKey('Kimetsu no Yaiba: Entertainment District Arc'), m.franchiseKey('Kimetsu no Yaiba'));
    assert.strictEqual(m.franchiseKey('Re:Zero 2nd Season'), m.franchiseKey('Re:Zero'));
    assert.notStrictEqual(m.franchiseKey('Re:Zero'), m.franchiseKey('Re:Creators'));
    assert.strictEqual(m.franchiseKey('Mob Psycho 100 II'), m.franchiseKey('Mob Psycho 100'));
});

test('buildSeasonList ordena por estreno y nombra temporadas y películas', () => {
    const list = m.buildSeasonList([
        { id: 3, format: 'MOVIE', startDate: { year: 2020, month: 10 }, title: { romaji: 'Película' } },
        { id: 2, format: 'TV', episodes: 12, startDate: { year: 2021 }, title: { english: 'Dos' } },
        { id: 1, format: 'TV', episodes: 24, startDate: { year: 2019 }, title: { english: 'Uno' } }
    ]);
    assert.deepStrictEqual(list.map(s => s.name), ['Temporada 1', 'Película', 'Temporada 2']);
    assert.strictEqual(list[1].episodes, 1);
});

test('collapseSeasons deja solo la primera temporada y cuenta el resto', () => {
    const r = (id, rel) => ({ anilistId: id, relations: rel });
    const out = m.collapseSeasons([r(2, [{ type: 'PREQUEL', id: 1 }]), r(1, [{ type: 'SEQUEL', id: 2 }]), r(9, [])]);
    assert.deepStrictEqual(out.map(x => x.anilistId), [1, 9]);
    assert.strictEqual(out[0].seasonCount, 2);
});

test('fetchSeasonChain sigue precuelas y secuelas', async () => {
    const nodes = {
        1: { id: 1, format: 'TV', episodes: 12, startDate: { year: 2019 }, title: { romaji: 'A' }, relations: { edges: [{ relationType: 'SEQUEL', node: { id: 2 } }] } },
        2: { id: 2, format: 'TV', episodes: 12, startDate: { year: 2020 }, title: { romaji: 'B' }, relations: { edges: [{ relationType: 'PREQUEL', node: { id: 1 } }, { relationType: 'SEQUEL', node: { id: 3 } }] } },
        3: { id: 3, format: 'TV', episodes: 8, startDate: { year: 2021 }, title: { romaji: 'C' }, relations: { edges: [{ relationType: 'PREQUEL', node: { id: 2 } }] } }
    };
    const fetchFn = async (url, init) => { const ids = JSON.parse(init.body).variables.ids; return { ok: true, status: 200, json: async () => ({ data: { Page: { media: ids.map(i => nodes[i]) } } }) }; };
    const list = await m.fetchSeasonChain(2, { fetchFn });
    assert.deepStrictEqual(list.map(s => s.anilistId), [1, 2, 3]);
});

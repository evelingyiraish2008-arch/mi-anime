'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
Object.assign(global, require('../../utils.js'));
const im = require('../../importers.js');
const md = require('../../metadata.js');

describe('CSV', () => {
    it('lee comillas, saltos de línea dentro de comillas y detecta el separador', () => {
        const { headers, rows } = im.parseCSV('﻿Title;Author;Notes\n"Dune; edición";"Herbert, Frank";"línea 1\nlínea ""2"""\n\n');
        assert.deepEqual(headers, ['Title', 'Author', 'Notes']);
        assert.equal(rows.length, 1);
        assert.equal(rows[0].Title, 'Dune; edición');
        assert.equal(rows[0].Notes, 'línea 1\nlínea "2"');
    });
    it('Goodreads: adivina columnas, convierte estados, notas, fechas y "Apellido, Nombre"', () => {
        const csv = 'Book Id,Title,Author l-f,Author,My Rating,Number of Pages,Original Publication Year,Date Read,Exclusive Shelf,Bookshelves\n' +
            '1,El Nombre del Viento,"Rothfuss, Patrick",Patrick Rothfuss,5,662,2007,2026/08/20,read,"fantasía, favoritos"\n' +
            '2,Dune,"Herbert, Frank",Frank Herbert,0,412,1965,,to-read,to-read\n' +
            '3,Circe,"Miller, Madeline",Madeline Miller,4,393,2018,,currently-reading,';
        const { headers, rows } = im.parseCSV(csv);
        const map = im.guessMapping(headers);
        assert.equal(map['Title'], 'title');
        assert.equal(map['My Rating'], 'rating');
        assert.equal(map['Exclusive Shelf'], 'status');
        assert.equal(map['Number of Pages'], 'total');
        const works = im.rowsToWorks(rows, map, { defaultType: 'anime' });
        assert.deepEqual(works[0], {
            type: 'anime', title: 'El Nombre del Viento', status: 'terminado', rating: 5, totalEpisodes: 662, progress: 662, year: 2007,
            author: 'Patrick Rothfuss', tags: 'fantasía, favoritos', endDate: '2026-08-20'
        });
        assert.equal(works[1].status, 'quiero ver');
        assert.equal(works[1].tags, undefined);
        assert.equal(works[2].status, 'viendo');
    });
    it('normaliza tipos, estados, valoraciones y fechas de otras apps', () => {
        assert.equal(im.normalizeType('Película'), 'anime');
        assert.equal(im.normalizeType('TV', 'anime'), 'anime');
        assert.equal(im.normalizeStatus('Plan to Watch', 'anime'), 'quiero ver');
        assert.equal(im.normalizeStatus('Watching', 'anime'), 'viendo');
        assert.equal(im.normalizeStatus('Completed', 'anime'), 'terminado');
        assert.equal(im.normalizeStatus('Dropped', 'anime'), 'abandonado');
        assert.equal(im.normalizeRating('8', 10), 4);
        assert.equal(im.normalizeRating('87'), 4.5);
        assert.equal(im.normalizeRating('3,5'), 3.5);
        assert.equal(im.normalizeDate('15/08/2026'), '2026-08-15');
        assert.equal(im.normalizeDate('0000-00-00'), '');
    });
    it('exporta a CSV y se puede volver a ver', () => {
        const csv = im.worksToCSV([{ type: 'anime', title: 'Spy, Family', status: 'terminado', totalEpisodes: 25, rating: 5, bl: false }]);
        const { headers, rows } = im.parseCSV(csv);
        const back = im.rowsToWorks(rows, im.guessMapping(headers));
        assert.deepEqual(back[0], { type: 'anime', title: 'Spy, Family', status: 'terminado', rating: 5, totalEpisodes: 25, progress: 25 });
    });
});

describe('plan de importación', () => {
    const existing = [{ id: '1', type: 'anime', title: 'Dune', status: 'viendo', progress: 100, rating: 0, author: 'Frank Herbert' }];
    const incoming = [{ type: 'anime', title: 'dune', status: 'terminado', progress: 412, rating: 4, author: 'Otro' }, { type: 'anime', title: 'Nuevo', status: 'quiero ver' }];
    it('actualizar: completa lo vacío y avanza progreso/estado sin pisar lo tuyo', () => {
        const plan = im.planImport(incoming, existing, 'update');
        assert.equal(plan.create.length, 1);
        assert.deepEqual(plan.update[0].patch, { status: 'terminado', progress: 412, rating: 4 });
        assert.deepEqual(im.markExisting(incoming, existing), [true, false]);
    });
    it('ignorar o duplicar', () => {
        assert.deepEqual([im.planImport(incoming, existing, 'skip')].map(p => [p.create.length, p.update.length, p.skip.length]), [[1, 0, 1]]);
        assert.equal(im.planImport(incoming, existing, 'duplicate').create.length, 2);
    });
});

describe('búsqueda de datos', () => {
    it('AniList: estudio, actores de voz con su personaje, dirección y duración', () => {
        const json = { data: { Page: { media: [
            { id: 1, countryOfOrigin: 'JP', format: 'TV', title: { romaji: 'Sousou no Frieren', english: 'Frieren' }, episodes: 28, duration: 24, status: 'RELEASING', source: 'MANGA', description: '<p>Una maga &amp; su viaje</p>', genres: ['Fantasy'], tags: [], coverImage: { large: 'c.jpg', extraLarge: 'cl.jpg' }, startDate: { year: 2023 }, studios: { nodes: [{ name: 'Madhouse' }] },
              staff: { edges: [{ role: 'Director', node: { name: { full: 'Keiichirō Saitō' }, image: { large: 'k.jpg' } } }, { role: 'Sound Director', node: { name: { full: 'Otro' } } }] },
              characters: { edges: [{ role: 'MAIN', node: { name: { full: 'Frieren' }, image: { large: 'f.jpg' } }, voiceActors: [{ name: { full: 'Atsumi Tanezaki' }, image: { large: 'a.jpg' } }] }, { role: 'SUPPORTING', node: { name: { full: 'Sin voz' } }, voiceActors: [] }] } }
        ] } } };
        const [r] = md.parseAniList(json);
        assert.equal(r.title, 'Frieren');
        assert.equal(r.animeFormat, 'Serie');
        assert.equal(r.totalEpisodes, 28);
        assert.equal(r.runtime, 24);
        assert.equal(r.airStatus, 'En emisión');
        assert.equal(r.studio, 'Madhouse');
        assert.equal(r.actors, 'Atsumi Tanezaki');
        assert.equal(r.directors, 'Keiichirō Saitō');
        assert.equal(r.synopsis, 'Una maga & su viaje');
        assert.equal(r.coverLarge, 'cl.jpg');
        assert.deepEqual(r.people.map(p => [p.name, p.role, p.character || '']), [['Atsumi Tanezaki', 'actor', 'Frieren'], ['Keiichirō Saitō', 'director', '']]);
    });
});

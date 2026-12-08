import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, starterIds } from '../public/catalog.mjs';
import { evaluate, profiles } from '../public/evaluation.mjs';
import { createRecommender } from '../public/recommender.mjs';

const ids = games => games.map(game => game.id);
const sample = [
  ['city', 'Стратегия', 'Развивайте город, стройте дороги и мосты.', 20],
  ['roads', 'Стратегия', 'Планируйте город, ремонтируйте дороги.', 30],
  ['orbit', 'Стратегия', 'Управляйте космической станцией на орбите.', 25],
  ['cosmos', 'Стратегия', 'Стройте флот на космической орбите.', 40],
  ['action', 'Экшен', 'Сражайтесь с врагами, меняйте оружие.', 50],
  ['puzzle', 'Головоломка', 'Решайте логические загадки.', 45],
].map(([id, genre, description, popularity]) => ({
  id, genres: [genre], description, popularity,
}));
const { rank } = createRecommender(sample);

test('an empty profile uses the same ordering as the popularity baseline', () => {
  assert.deepEqual(ids(rank()), ids(rank({}, 'baseline')));
  assert.deepEqual(rank().map(game => game.popularity),
    sample.map(game => game.popularity).sort((a, b) => b - a));
});

test('a like raises similar games and a dislike lowers them', () => {
  assert.equal(rank({ city: 'like' })[0].id, 'roads');
  assert.equal(rank({ orbit: 'like' })[0].id, 'cosmos');
  assert.deepEqual(ids(rank({ city: 'dislike' })).slice(0, 2), ['action', 'puzzle']);
});

test('both rankings exclude rated and seen games, and seen games do not change preferences', () => {
  const rated = { city: 'like', action: 'dislike' };
  const feedback = { ...rated, roads: 'seen' };
  for (const mode of ['personal', 'baseline']) {
    assert.deepEqual(ids(rank(feedback, mode)), ids(rank(rated, mode)).filter(id => id !== 'roads'));
    assert.ok(ids(rank(feedback, mode)).every(id => !Object.hasOwn(feedback, id)));
  }
});

test('starter cards and held-out scenarios reference distinct catalog entries', () => {
  const gameIds = new Set(ids(catalog));
  assert.equal(gameIds.size, catalog.length, 'Game IDs must be unique');
  assert.equal(new Set(starterIds).size, starterIds.length, 'Starter game IDs must be unique');
  for (const id of starterIds) assert.ok(gameIds.has(id), `Unknown starter game ${id}`);
  for (const { feedback, relevant } of profiles) {
    assert.ok(relevant.length > 0, 'Each scenario needs at least one relevant game');
    assert.equal(new Set(relevant).size, relevant.length, 'Relevant game IDs must be unique');
    for (const id of [...Object.keys(feedback), ...relevant]) {
      assert.ok(gameIds.has(id), `Unknown evaluation game ${id}`);
    }
    for (const id of relevant) {
      assert.ok(!Object.hasOwn(feedback, id), `Evaluation game ${id} is already in the profile`);
    }
  }
});

test('NDCG rewards an earlier hit when precision and recall are equal', () => {
  const scenarios = [{ feedback: {}, relevant: ['match'] }];
  const recommender = {
    rank(_feedback, mode) {
      const games = [{ id: 'match' }, { id: 'other' }];
      return mode === 'personal' ? games : games.reverse();
    },
  };
  const { personal, baseline } = evaluate(recommender, scenarios, 2);
  assert.deepEqual(personal, { precision: 0.5, recall: 1, ndcg: 1 });
  assert.deepEqual(baseline, { precision: 0.5, recall: 1, ndcg: 1 / Math.log2(3) });
});

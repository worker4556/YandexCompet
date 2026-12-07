export const profiles = [
  { feedback: { s1: 'like', s2: 'like', r1: 'dislike' }, relevant: ['s3', 's4', 's6'] },
  { feedback: { p1: 'like', p2: 'like', a1: 'dislike' }, relevant: ['p3', 'p4', 'p6'] },
  { feedback: { a1: 'like', a2: 'like', s1: 'dislike' }, relevant: ['a3', 'a4', 'a6'] },
  { feedback: { r1: 'like', r2: 'like', p1: 'dislike' }, relevant: ['r3', 'r4', 'r5'] },
];

export function evaluate(recommender, scenarios = profiles, k = 5) {
  return Object.fromEntries(['personal', 'baseline'].map(mode => {
    const totals = { precision: 0, recall: 0, ndcg: 0 };

    for (const { feedback, relevant } of scenarios) {
      const expected = new Set(relevant);
      const ranking = recommender.rank(feedback, mode).slice(0, k);
      let hits = 0;
      let dcg = 0;
      for (const [index, game] of ranking.entries()) {
        if (expected.has(game.id)) {
          hits++;
          dcg += 1 / Math.log2(index + 2);
        }
      }
      const ideal = relevant.slice(0, k)
        .reduce((sum, _, index) => sum + 1 / Math.log2(index + 2), 0);

      totals.precision += hits / k;
      totals.recall += hits / relevant.length;
      totals.ndcg += dcg / ideal;
    }

    return [mode, Object.fromEntries(Object.entries(totals).map(([metric, value]) => [
      metric, value / scenarios.length,
    ]))];
  }));
}

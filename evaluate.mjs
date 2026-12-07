import { catalog } from './public/catalog.mjs';
import { evaluate } from './public/evaluation.mjs';
import { createRecommender } from './public/recommender.mjs';

const results = evaluate(createRecommender(catalog));
console.table(Object.fromEntries(Object.entries(results).map(([mode, metrics]) => [
  mode,
  Object.fromEntries(Object.entries(metrics).map(([key, value]) => [key + '@5', value.toFixed(3)])),
])));

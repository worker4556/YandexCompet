const genreWeight = 1.5;
const dislikeWeight = 0.75;

function tokens(description) {
  return description.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(word => word.length > 3) ?? [];
}

function addScaled(target, source, scale) {
  for (const [feature, value] of source) {
    target.set(feature, (target.get(feature) ?? 0) + value * scale);
  }
}

function unitVector(vector) {
  const norm = Math.sqrt([...vector.values()].reduce((sum, value) => sum + value ** 2, 0));
  if (norm > 0) {
    for (const [feature, value] of vector) vector.set(feature, value / norm);
  }
  return vector;
}

export function createRecommender(catalog) {
  const gameTokens = catalog.map(game => tokens(game.description));
  const documentFrequency = new Map();
  for (const words of gameTokens) {
    for (const word of new Set(words)) {
      documentFrequency.set(word, (documentFrequency.get(word) ?? 0) + 1);
    }
  }

  const vectors = new Map(catalog.map((game, index) => {
    const counts = new Map();
    for (const word of gameTokens[index]) counts.set(word, (counts.get(word) ?? 0) + 1);

    const description = unitVector(new Map([...counts].map(([word, count]) => [
      `word:${word}`,
      count * (1 + Math.log((catalog.length + 1) / (documentFrequency.get(word) + 1))),
    ])));
    const genres = unitVector(new Map(game.genres.map(genre => [`genre:${genre}`, 1])));
    addScaled(description, genres, genreWeight);
    return [game.id, unitVector(description)];
  }));

  function rank(feedback = {}, mode = 'personal') {
    const profile = new Map();
    for (const [id, vote] of Object.entries(feedback)) {
      const vector = vectors.get(id);
      if (vector && vote === 'like') addScaled(profile, vector, 1);
      if (vector && vote === 'dislike') addScaled(profile, vector, -dislikeWeight);
    }
    unitVector(profile);

    return catalog
      .filter(game => !Object.hasOwn(feedback, game.id))
      .map(game => ({
        ...game,
        score: mode === 'personal'
          ? [...vectors.get(game.id)].reduce((sum, [feature, value]) =>
            sum + value * (profile.get(feature) ?? 0), 0)
          : 0,
      }))
      .sort((a, b) => b.score - a.score || b.popularity - a.popularity || a.id.localeCompare(b.id));
  }

  return { rank };
}

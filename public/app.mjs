import { catalog, starterIds } from './catalog.mjs';
import { evaluate } from './evaluation.mjs';
import { createRecommender } from './recommender.mjs';

const storageKey = 'what-to-play-next:feedback:v1';
const starterGames = starterIds.map(id => catalog.find(game => game.id === id));
const recommender = createRecommender(catalog);
const seed = document.querySelector('#seed');
const results = document.querySelector('#results');
const profileStatus = document.querySelector('#profile-status');
const reset = document.querySelector('#reset');
const switches = [...document.querySelectorAll('[data-mode]')];
const genreStyle = {
  'Стратегия': 'strategy',
  'Головоломка': 'puzzle',
  'Приключение': 'adventure',
  'Экшен': 'action',
};

function loadFeedback() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return Object.fromEntries(catalog
      .filter(({ id }) => ['like', 'dislike', 'seen'].includes(saved?.[id]))
      .map(({ id }) => [id, saved[id]]));
  } catch {
    return {};
  }
}

let feedback = loadFeedback();
let mode = 'personal';

function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(feedback));
  } catch {
    // The profile remains usable for this visit when storage is unavailable.
  }
}

function voteButtons(game, isStarter) {
  const actions = element('div', null, isStarter ? 'vote compact-vote' : 'vote');
  const choices = [
    ['like', 'Нравится', isStarter ? '+' : '+ Нравится'],
    ['dislike', 'Не нравится', isStarter ? '−' : '− Не нравится'],
  ];
  if (!isStarter) choices.push(['seen', 'Уже видел', 'Уже видел']);
  for (const [vote, label, visibleLabel] of choices) {
    const button = element('button', visibleLabel);
    button.type = 'button';
    button.setAttribute('aria-label', `${label} · ${game.title}`);
    button.setAttribute('aria-pressed', String(feedback[game.id] === vote));
    button.addEventListener('click', () => {
      if (feedback[game.id] === vote) delete feedback[game.id];
      else feedback[game.id] = vote;
      save();
      render();
      if (isStarter) {
        seed.querySelector(`[data-game="${game.id}"] [data-vote="${vote}"]`)?.focus();
      } else {
        document.querySelector('#recommendations-title').focus({ preventScroll: true });
      }
    });
    button.dataset.vote = vote;
    actions.append(button);
  }
  return actions;
}

function starterCard(game) {
  const card = element('article', null, `seed-card ${genreStyle[game.genres[0]] ?? ''}`);
  card.dataset.game = game.id;
  const title = element('div');
  title.append(element('span', game.genres.join(' · '), 'genre'), element('h3', game.title));
  card.append(title, voteButtons(game, true), element('p', game.description));
  return card;
}

function gameCard(game) {
  const card = element('article', null, `game-card ${genreStyle[game.genres[0]] ?? ''}`);
  const art = element('div', null, 'card-art');
  art.setAttribute('aria-hidden', 'true');
  const body = element('div', null, 'card-body');
  body.append(
    element('span', game.genres.join(' · '), 'genre'),
    element('h3', game.title),
    element('p', game.description),
    voteButtons(game, false),
  );
  card.append(art, body);
  return card;
}

function render() {
  const votes = Object.values(feedback);
  const likes = votes.filter(vote => vote === 'like').length;
  const dislikes = votes.filter(vote => vote === 'dislike').length;
  const seen = votes.length - likes - dislikes;
  profileStatus.textContent = votes.length
    ? `${likes} понравилось · ${dislikes} не понравилось · ${seen} без оценки`
    : 'Пока нет оценок';
  reset.disabled = votes.length === 0;
  seed.replaceChildren(...starterGames.map(starterCard));

  const hasRatings = likes + dislikes > 0;
  const rankingNote = hasRatings && mode === 'personal'
    ? 'Подборка учитывает ваши оценки, описания и жанры игр.'
    : 'Игры по убыванию популярности.';
  document.querySelector('#ranking-note').textContent = rankingNote;
  for (const button of switches) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }

  const top = recommender.rank(feedback, mode).slice(0, 3);
  results.replaceChildren(...top.map(gameCard));
  if (top.length === 0) {
    results.append(element('p', 'Вы отметили весь каталог. Сбросьте профиль, чтобы начать заново.'));
  }
}

reset.addEventListener('click', () => {
  feedback = {};
  save();
  render();
  seed.querySelector('button')?.focus();
});

for (const button of switches) {
  button.addEventListener('click', () => {
    mode = button.dataset.mode;
    render();
  });
}

for (const [mode, result] of Object.entries(evaluate(recommender))) {
  const row = element('tr');
  const heading = element('th', mode === 'personal' ? 'Для вас' : 'По популярности');
  heading.scope = 'row';
  row.append(heading, ...Object.values(result).map(value =>
    element('td', value.toLocaleString('ru-RU', { minimumFractionDigits: 3, maximumFractionDigits: 3 }))));
  document.querySelector('#metrics').append(row);
}

render();

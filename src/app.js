import { LEVELS } from './levels.js';
import { PixelPromptGame } from './game.js';
import { bugSvg, catSvg, goalSvg, starSvg } from './sprites.js';

const STORAGE_KEY = 'pixel-prompt-save-v1';
const defaultSave = { unlocked: 1, stars: {}, best: {}, sound: true, rushBest: 0 };
const state = {
  screen: 'home',
  mode: 'campaign',
  levelIndex: 0,
  game: null,
  rushScore: 0,
  rushTime: 60,
  rushRound: 0,
  timerId: null,
  deadline: 0,
  dashArmed: false,
  modalType: null,
  previousFocus: null,
  lastResult: null,
};

let save = loadSave();
let audioContext = null;

const elements = {};

function loadSave() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return { ...defaultSave, ...parsed, stars: { ...defaultSave.stars, ...parsed?.stars }, best: { ...defaultSave.best, ...parsed?.best } };
  } catch {
    return { ...defaultSave, stars: {}, best: {} };
  }
}

function persistSave() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    return;
  }
}

function cacheElements() {
  const ids = [
    'home-screen', 'game-screen', 'hero-cat', 'level-list', 'game-mode-label', 'game-title',
    'header-score', 'rush-stat', 'header-timer', 'board-level-number', 'board-status', 'board',
    'message', 'message-avatar', 'message-text', 'mission-number', 'mission-title', 'mission-objective',
    'mission-progress-text', 'mission-progress-bar', 'prompt-slots', 'inventory-count', 'inventory',
    'meow-button', 'meow-status', 'dash-button', 'dash-status', 'sound-icon', 'modal-backdrop',
    'modal', 'modal-content', 'confetti',
  ];
  for (const id of ids) elements[id] = document.getElementById(id);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
}

function formatScore(score) {
  return String(Math.max(0, Math.round(score))).padStart(5, '0');
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(safeSeconds / 60)).padStart(2, '0')}:${String(safeSeconds % 60).padStart(2, '0')}`;
}

function starsMarkup(count, className = '') {
  return `<span class="level-stars ${className}" aria-label="${count} étoile${count > 1 ? 's' : ''}">${[0, 1, 2].map((index) => starSvg(index < count)).join('')}</span>`;
}

function renderLevelList() {
  elements['level-list'].innerHTML = LEVELS.map((level, index) => {
    const unlocked = index < save.unlocked;
    const stars = save.stars[level.id] ?? 0;
    const best = save.best[level.id];
    const status = !unlocked ? 'Verrouillé' : stars > 0 ? 'Rejouer' : 'À jouer';
    return `<button class="level-card" type="button" data-level="${index}" ${unlocked ? '' : 'disabled'} style="--card-color: ${['var(--yellow)', 'var(--pink)', 'var(--purple)'][index]}">
      <span class="level-card-top"><span class="level-number">ATELIER / 0${index + 1}</span><span class="level-status ${unlocked ? 'unlocked' : ''}">${unlocked ? status : '◇ Verrouillé'}</span></span>
      <h3>${escapeHtml(level.title)}</h3>
      <p>${escapeHtml(level.objective)}</p>
      <span class="level-card-bottom"><span class="level-tags"><span>${level.solution.length} MOTS</span><span>·</span><span>${best ? `RECORD ${formatScore(best)}` : `PAR ${level.par}`}</span></span>${starsMarkup(stars)}</span>
      <span class="level-arrow" aria-hidden="true">${unlocked ? '↗' : '·'}</span>
    </button>`;
  }).join('');
}

function showHome() {
  stopTimer();
  closeModal(false);
  state.screen = 'home';
  state.game = null;
  state.dashArmed = false;
  elements['home-screen'].hidden = false;
  elements['game-screen'].hidden = true;
  renderLevelList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function startCampaign(index = 0) {
  if (index >= save.unlocked) return;
  state.mode = 'campaign';
  state.rushScore = 0;
  startLevel(index);
}

function startRush() {
  stopTimer();
  state.mode = 'rush';
  state.rushScore = 0;
  state.rushTime = 60;
  state.rushRound = 1;
  startLevel(0);
}

function startLevel(index) {
  stopTimer();
  closeModal(false);
  state.levelIndex = index;
  state.game = new PixelPromptGame(LEVELS[index]);
  state.screen = 'game';
  state.dashArmed = false;
  state.lastResult = null;
  elements['home-screen'].hidden = true;
  elements['game-screen'].hidden = false;
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (state.mode === 'rush') startTimer();
}

function restartLevel() {
  if (!state.game) return;
  stopTimer();
  if (state.mode === 'rush') state.rushTime = Math.max(5, state.rushTime - 5);
  startLevel(state.levelIndex);
}

function startTimer() {
  if (state.mode !== 'rush' || state.screen !== 'game' || !state.game || state.game.status !== 'playing' || state.modalType) return;
  stopTimer();
  state.deadline = Date.now() + state.rushTime * 1000;
  state.timerId = window.setInterval(() => {
    state.rushTime = Math.max(0, (state.deadline - Date.now()) / 1000);
    renderTimer();
    if (state.rushTime <= 0) endRush();
  }, 200);
}

function stopTimer() {
  if (state.timerId !== null) {
    window.clearInterval(state.timerId);
    state.timerId = null;
    if (state.mode === 'rush' && state.deadline) state.rushTime = Math.max(0, (state.deadline - Date.now()) / 1000);
  }
}

function endRush() {
  if (!state.game || state.game.status !== 'playing') return;
  stopTimer();
  state.game.status = 'lost';
  state.game.setMessage('Temps écoulé ! Le chat part faire une sieste. Ton score est sauvegardé.', 'error');
  save.rushBest = Math.max(save.rushBest ?? 0, state.rushScore);
  persistSave();
  renderAll();
  playSound('error');
  openModal(`<p class="modal-kicker">RUSH TERMINÉ · VAGUE ${state.rushRound}</p><div class="modal-cat">${catSvg()}</div><h2 id="modal-title">Le mistral a refroidi.</h2><p class="modal-description">Les tokens restent en place, mais le chrono a gagné cette manche. Une autre rafale ?</p><div class="result-score"><strong>${formatScore(state.rushScore)}</strong><span>points · record ${formatScore(save.rushBest)}</span></div><div class="modal-actions"><button class="button button-primary" type="button" data-action="rush">↻ Rejouer le Rush</button><button class="button button-secondary" type="button" data-action="home">Retour aux ateliers</button></div>`, 'gameover');
}

function renderAll() {
  if (!state.game) return;
  renderHeader();
  renderBoard();
  renderSidebar();
  renderMessage();
  renderTimer();
}

function renderHeader() {
  const { game, levelIndex, mode } = state;
  const level = game.level;
  elements['game-mode-label'].textContent = mode === 'rush' ? `RUSH · VAGUE ${state.rushRound}` : `CAMPAGNE · ATELIER 0${levelIndex + 1}`;
  elements['game-title'].textContent = level.title;
  elements['header-score'].textContent = formatScore(mode === 'rush' ? state.rushScore : game.score());
  elements['rush-stat'].hidden = mode !== 'rush';
  elements['board-level-number'].textContent = `0${levelIndex + 1}`;
  elements['board-status'].textContent = game.status === 'won' ? 'PROMPT RÉUSSI' : game.status === 'lost' ? 'TEMPS ÉCOULÉ' : game.atGoal() ? 'MACHINE PRÊTE' : 'À TOI DE JOUER';
}

function renderTimer() {
  elements['header-timer'].textContent = formatTime(state.rushTime);
  elements['header-timer'].style.color = state.rushTime <= 10 ? 'var(--orange-dark)' : '';
}

function cellLabel(game, x, y, token, bug, goal, player) {
  const parts = [`case ${x + 1}, ${y + 1}`];
  if (game.isWall(x, y)) parts.push('mur');
  if (goal) parts.push(`machine ${goal.type}`);
  if (token && game.isTokenVisible(token) && !game.isCollected(token.id)) parts.push(`token ${token.word}`);
  if (bug) parts.push('bug');
  if (player) parts.push('chat joueur');
  return parts.join(', ');
}

function renderBoard() {
  const { game } = state;
  elements.board.style.setProperty('--columns', game.width);
  elements.board.style.setProperty('--rows', game.height);
  elements.board.setAttribute('aria-rowcount', game.height);
  elements.board.setAttribute('aria-colcount', game.width);
  const cells = [];
  for (let y = 0; y < game.height; y += 1) {
    for (let x = 0; x < game.width; x += 1) {
      const wall = game.isWall(x, y);
      const token = game.tokenAt(x, y);
      const visibleToken = token && game.isTokenVisible(token) && !game.isCollected(token.id);
      const bug = game.bugAt(x, y);
      const goal = game.level.goal.x === x && game.level.goal.y === y ? game.level.goal : null;
      const player = game.player.x === x && game.player.y === y;
      const classes = ['cell', wall ? 'wall' : 'floor'];
      if (goal) classes.push('goal-cell');
      if (visibleToken) classes.push('token-cell', token.hidden ? 'hidden-token-cell' : '');
      if (token?.hidden && game.isTokenVisible(token)) classes.push('revealed');
      if (bug) classes.push('bug-cell');
      if (player) classes.push('player-cell');
      let content = '';
      if (goal) content += goalSvg(goal.type);
      if (visibleToken) content += `<span class="board-token" title="${escapeHtml(token.word)}">${escapeHtml(token.word)}</span>`;
      if (bug) content += bugSvg();
      if (player) content += catSvg('board-cat');
      cells.push(`<div class="${classes.filter(Boolean).join(' ')}" role="gridcell" aria-label="${escapeHtml(cellLabel(game, x, y, token, bug, goal, player))}" data-x="${x}" data-y="${y}">${content}</div>`);
    }
  }
  elements.board.innerHTML = cells.join('');
}

function renderSidebar() {
  const { game } = state;
  const level = game.level;
  const requiredCollected = level.solution.filter((tokenId) => game.isCollected(tokenId)).length;
  elements['mission-number'].textContent = `0${state.levelIndex + 1}`;
  elements['mission-title'].textContent = level.title;
  elements['mission-objective'].textContent = level.objective;
  elements['mission-progress-text'].textContent = `${requiredCollected} / ${level.solution.length} tokens requis${game.atGoal() ? ' · à la machine !' : ''}`;
  elements['mission-progress-bar'].style.width = `${(requiredCollected / level.solution.length) * 100}%`;

  const slotCount = Math.max(level.solution.length, game.prompt.length);
  const slots = Array.from({ length: slotCount }, (_, index) => {
    const tokenId = game.prompt[index];
    if (!tokenId) return '<span class="prompt-slot empty" aria-label="Emplacement vide">·</span>';
    const token = level.tokens.find((item) => item.id === tokenId);
    return `<button class="prompt-slot" type="button" data-prompt-token="${escapeHtml(tokenId)}" title="Retirer ${escapeHtml(token.word)}">${escapeHtml(token.word)} <span aria-hidden="true">×</span></button>`;
  });
  elements['prompt-slots'].innerHTML = game.prompt.length === 0 ? `<span class="prompt-placeholder">Clique les tokens dans l’ordre.<br />La machine fera le reste.</span>${slots.join('')}` : slots.join('');

  const collected = level.tokens.filter((token) => game.isCollected(token.id));
  elements['inventory-count'].textContent = `${collected.length} / ${level.tokens.length}`;
  elements.inventory.innerHTML = collected.length === 0 ? '<p class="inventory-empty">Explore l’atelier pour ramasser des mots.</p>' : collected.map((token) => {
    const index = collected.indexOf(token);
    const used = game.prompt.includes(token.id);
    return `<button class="inventory-token" type="button" data-token="${escapeHtml(token.id)}" ${used || game.status !== 'playing' ? 'disabled' : ''} title="Ajouter ${escapeHtml(token.word)} au prompt"><kbd>${index + 1}</kbd>${escapeHtml(token.word)}<span aria-hidden="true">${used ? '✓' : '+'}</span></button>`;
  }).join('');

  const meowDisabled = game.status !== 'playing' || game.meowCooldown > 0;
  elements['meow-button'].disabled = meowDisabled;
  elements['meow-status'].textContent = game.revealTurns > 0 ? `Révélation · ${game.revealTurns} tours` : game.meowCooldown > 0 ? `Recharge · ${game.meowCooldown} tours` : 'Révéler les tokens · Espace';
  elements['dash-button'].disabled = game.status !== 'playing' || game.dashCooldown > 0;
  elements['dash-button'].classList.toggle('is-armed', state.dashArmed);
  elements['dash-status'].textContent = state.dashArmed ? 'Armé · choisis une direction' : game.dashCooldown > 0 ? `Recharge · ${game.dashCooldown} tours` : 'Armer · puis une direction';
}

function renderMessage() {
  const { game } = state;
  elements.message.className = `message-console ${game.messageType}`;
  elements['message-text'].textContent = game.message;
}

function move(direction, dash = false) {
  if (!state.game || state.game.status !== 'playing' || state.modalType) return;
  const shouldDash = dash || state.dashArmed;
  state.dashArmed = false;
  const result = state.game.move(direction, shouldDash);
  if (result.moved || result.collided) playSound(result.collided ? 'error' : result.collectedTokens?.length ? 'collect' : shouldDash ? 'dash' : 'move');
  if (result.collided) shakeBoard();
  renderAll();
}

function moveToward(x, y) {
  if (!state.game || state.game.status !== 'playing' || state.modalType) return;
  const start = state.game.player;
  if (start.x === x && start.y === y) return;
  const queue = [{ x: start.x, y: start.y, firstDirection: null }];
  const seen = new Set([`${start.x},${start.y}`]);
  const steps = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const [direction, dx, dy] of steps) {
      const nextX = current.x + dx;
      const nextY = current.y + dy;
      const key = `${nextX},${nextY}`;
      if (state.game.isWall(nextX, nextY) || state.game.bugAt(nextX, nextY) || seen.has(key)) continue;
      const firstDirection = current.firstDirection ?? direction;
      if (nextX === x && nextY === y) {
        move(firstDirection);
        return;
      }
      seen.add(key);
      queue.push({ x: nextX, y: nextY, firstDirection });
    }
  }
  state.game.setMessage('Ce chemin est bloqué. Essaie une autre case ou utilise le miaou !', 'info');
  renderAll();
}

function meow() {
  if (!state.game || state.modalType) return;
  const result = state.game.meow();
  if (result.ok) playSound('meow');
  renderAll();
}

function toggleDash() {
  if (!state.game || state.game.status !== 'playing' || state.game.dashCooldown > 0) return;
  state.dashArmed = !state.dashArmed;
  renderSidebar();
  playSound('move');
}

function addToken(tokenId) {
  if (!state.game || state.modalType) return;
  if (state.game.addToken(tokenId)) playSound('move');
  renderAll();
}

function removeToken(tokenId) {
  if (!state.game || state.modalType) return;
  state.game.removeToken(tokenId);
  renderAll();
}

function undo() {
  if (!state.game || state.modalType) return;
  state.game.undo();
  renderAll();
}

function clearPrompt() {
  if (!state.game || state.modalType) return;
  state.game.clearPrompt();
  renderAll();
}

function submitPrompt() {
  if (!state.game || state.modalType || state.game.status !== 'playing') return;
  const result = state.game.submit();
  if (!result.correct) {
    playSound('error');
    shakeBoard();
    renderAll();
    return;
  }

  state.lastResult = result;
  stopTimer();
  const level = state.game.level;
  save.stars[level.id] = Math.max(save.stars[level.id] ?? 0, result.stars);
  save.best[level.id] = Math.max(save.best[level.id] ?? 0, result.score);
  if (state.mode === 'campaign') save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, state.levelIndex + 2));
  let timeBonus = 0;
  if (state.mode === 'rush') {
    timeBonus = Math.ceil(state.rushTime) * 10;
    state.rushScore += result.score + timeBonus;
    save.rushBest = Math.max(save.rushBest ?? 0, state.rushScore);
  }
  persistSave();
  renderAll();
  playSound('win');
  launchConfetti();
  const finalCampaignLevel = state.mode === 'campaign' && state.levelIndex === LEVELS.length - 1;
  openModal(`<p class="modal-kicker">${state.mode === 'rush' ? `VAGUE ${state.rushRound} RÉPARÉE` : 'ATELIER RÉPARÉ'} · PROMPT VALIDÉ</p><div class="modal-cat">${catSvg()}</div><h2 id="modal-title">Miaou-gique !</h2><p class="modal-description">${escapeHtml(state.game.message)}</p><div class="result-stars">${starsMarkup(result.stars)}</div><div class="result-score"><strong>+${formatScore(result.score + timeBonus)}</strong><span>points${timeBonus ? ` · dont ${timeBonus} de bonus temps` : ''}</span></div><div class="modal-actions"><button class="button button-primary" type="button" data-action="next-level">${finalCampaignLevel ? 'Voir les ateliers' : state.mode === 'rush' ? 'Vague suivante +15 s' : 'Atelier suivant'} <span>↗</span></button><button class="button button-secondary" type="button" data-action="restart">↻ Rejouer</button><button class="text-button" type="button" data-action="home">Retour à l’accueil</button></div>`, 'win');
}

function nextLevel() {
  if (state.mode === 'rush') {
    state.rushRound += 1;
    state.rushTime = Math.min(99, state.rushTime + 15);
    startLevel((state.levelIndex + 1) % LEVELS.length);
    return;
  }
  if (state.levelIndex < LEVELS.length - 1) startLevel(state.levelIndex + 1);
  else showHome();
}

function shakeBoard() {
  elements.board.classList.remove('cell-shake');
  void elements.board.offsetWidth;
  elements.board.classList.add('cell-shake');
}

function openHelp() {
  if (state.mode === 'rush') stopTimer();
  openModal(`<p class="modal-kicker">MODE D’EMPLOI · 30 SECONDES</p><h2 id="modal-title">Un chat. Des mots.<br />Beaucoup de bugs.</h2><p class="modal-description">Le mistral a mélangé les prompts de l’atelier. À toi de les réparer avant que les hallucinations ne prennent le pouvoir.</p><div class="help-grid"><div class="help-item"><b>01 · Explore</b><p>Utilise les flèches, WASD ou le pad tactile. Marche sur les tokens pour les ramasser.</p></div><div class="help-item"><b>02 · Assemble</b><p>Clique les tokens dans l’ordre. Clique un mot du prompt pour le retirer.</p></div><div class="help-item"><b>03 · Répare</b><p>Rejoins la machine jaune puis exécute le prompt. Les erreurs font des gags, pas de game over.</p></div><div class="help-item"><b>✦ · Pouvoirs</b><p>Miaou révèle les tokens cachés et fige les bugs. Dash avance de deux cases.</p></div></div><div class="help-keys"><span><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> bouger</span><span><kbd>ESPACE</kbd> miaou</span><span><kbd>ENTRÉE</kbd> exécuter</span><span><kbd>MAJ</kbd> + flèche dash</span></div><div class="modal-actions"><button class="button button-primary" type="button" data-action="close-modal">C’est parti ! ↗</button></div>`, 'help');
}

function openModal(content, type) {
  if (state.mode === 'rush') stopTimer();
  state.previousFocus = document.activeElement;
  state.modalType = type;
  elements['modal-content'].innerHTML = content;
  elements['modal-backdrop'].hidden = false;
  document.body.style.overflow = 'hidden';
  elements.modal.querySelector('.modal-close')?.focus();
}

function closeModal(resume = true) {
  if (elements['modal-backdrop']?.hidden ?? true) return;
  elements['modal-backdrop'].hidden = true;
  document.body.style.overflow = '';
  state.modalType = null;
  if (state.previousFocus?.isConnected) state.previousFocus.focus();
  if (resume && state.mode === 'rush' && state.game?.status === 'playing') startTimer();
}

function launchConfetti() {
  const colors = ['#f25c38', '#ffd84d', '#ff8fc7', '#d89cff', '#63c174', '#8ed8e8'];
  elements.confetti.innerHTML = Array.from({ length: 42 }, (_, index) => `<i style="left:${Math.random() * 100}%;background:${colors[index % colors.length]};animation-delay:${Math.random() * 0.35}s;transform:rotate(${Math.random() * 180}deg)"></i>`).join('');
  window.setTimeout(() => { elements.confetti.innerHTML = ''; }, 2400);
}

function playSound(type) {
  if (!save.sound) return;
  try {
    audioContext ??= new (window.AudioContext ?? window.webkitAudioContext)();
    const now = audioContext.currentTime;
    const notes = { move: [180, 0.035], collect: [520, 0.09], dash: [260, 0.08], error: [110, 0.18], meow: [620, 0.22], win: [660, 0.35] }[type] ?? [220, 0.05];
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type === 'meow' ? 'sawtooth' : 'square';
    oscillator.frequency.setValueAtTime(notes[0], now);
    if (type === 'meow') {
      oscillator.frequency.exponentialRampToValueAtTime(900, now + 0.08);
      oscillator.frequency.exponentialRampToValueAtTime(280, now + notes[1]);
    } else if (type === 'win') {
      oscillator.frequency.exponentialRampToValueAtTime(1320, now + notes[1]);
    } else {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(60, notes[0] * 0.72), now + notes[1]);
    }
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + notes[1]);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + notes[1]);
  } catch {
    return;
  }
}

function toggleSound() {
  save.sound = !save.sound;
  persistSave();
  updateSoundButton();
  if (save.sound) playSound('collect');
}

function updateSoundButton() {
  elements['sound-icon'].textContent = save.sound ? '♪' : '×';
  const button = document.querySelector('[data-action="sound"]');
  button.setAttribute('aria-label', save.sound ? 'Couper le son' : 'Activer le son');
  button.title = save.sound ? 'Couper le son' : 'Activer le son';
}

function handleAction(action) {
  const actions = {
    home: showHome,
    play: () => startCampaign(0),
    rush: startRush,
    help: openHelp,
    sound: toggleSound,
    restart: restartLevel,
    submit: submitPrompt,
    undo,
    clear: clearPrompt,
    meow,
    dash: toggleDash,
    'close-modal': () => closeModal(),
    'next-level': nextLevel,
  };
  actions[action]?.();
}

function handleClick(event) {
  const actionTarget = event.target.closest('[data-action]');
  if (actionTarget) {
    handleAction(actionTarget.dataset.action);
    return;
  }
  const levelTarget = event.target.closest('[data-level]');
  if (levelTarget && !levelTarget.disabled) {
    startCampaign(Number(levelTarget.dataset.level));
    return;
  }
  const tokenTarget = event.target.closest('[data-token]');
  if (tokenTarget && !tokenTarget.disabled) {
    addToken(tokenTarget.dataset.token);
    return;
  }
  const promptTarget = event.target.closest('[data-prompt-token]');
  if (promptTarget) removeToken(promptTarget.dataset.promptToken);
  const directionTarget = event.target.closest('[data-direction]');
  if (directionTarget) {
    move(directionTarget.dataset.direction);
    return;
  }
  const cellTarget = event.target.closest('[data-x][data-y]');
  if (cellTarget && elements.board.contains(cellTarget)) moveToward(Number(cellTarget.dataset.x), Number(cellTarget.dataset.y));
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    if (state.modalType) closeModal();
    else if (state.screen === 'game') openHelp();
    return;
  }
  if (state.modalType || state.screen !== 'game' || !state.game || state.game.status !== 'playing') return;
  const directions = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const direction = directions[event.code];
  if (direction) {
    event.preventDefault();
    move(direction, event.shiftKey);
    return;
  }
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) meow();
  } else if (event.code === 'Enter') {
    event.preventDefault();
    submitPrompt();
  } else if (event.code === 'Backspace') {
    event.preventDefault();
    undo();
  } else if (/^Digit[1-9]$/.test(event.code)) {
    const index = Number(event.code.slice(-1)) - 1;
    const collected = state.game.level.tokens.filter((token) => state.game.isCollected(token.id));
    if (collected[index]) addToken(collected[index].id);
  }
}

function init() {
  cacheElements();
  elements['hero-cat'].innerHTML = catSvg();
  elements['message-avatar'].innerHTML = catSvg();
  renderLevelList();
  updateSoundButton();
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKeydown);
  elements['modal-backdrop'].addEventListener('click', (event) => {
    if (event.target === elements['modal-backdrop'] && state.modalType === 'help') closeModal();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopTimer();
    else if (state.mode === 'rush' && !state.modalType) startTimer();
  });
}

init();

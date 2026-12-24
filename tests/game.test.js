import test from 'node:test';
import assert from 'node:assert/strict';
import { PixelPromptGame } from '../src/game.js';
import { LEVELS } from '../src/levels.js';

function fixture(overrides = {}) {
  return {
    id: 'fixture',
    title: 'Fixture',
    intro: 'Intro',
    success: 'Gagné',
    par: 20,
    map: [
      '#######',
      '#P....#',
      '#.....#',
      '#.....#',
      '#######',
    ],
    goal: { x: 5, y: 3, type: 'door' },
    tokens: [{ id: 'mot', word: 'mot', x: 2, y: 1 }],
    solution: ['mot'],
    bugs: [],
    failures: {},
    ...overrides,
  };
}

function reachableCells(level) {
  const y = level.map.findIndex((row) => row.includes('P'));
  const start = { x: level.map[y].indexOf('P'), y };
  const queue = [start];
  const seen = new Set([`${start.x},${start.y}`]);
  while (queue.length > 0) {
    const { x, y } = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (ny < 0 || ny >= level.map.length || nx < 0 || nx >= level.map[0].length || level.map[ny][nx] === '#' || seen.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function pathTo(game, target) {
  const queue = [{ ...game.player, path: [] }];
  const seen = new Set([`${game.player.x},${game.player.y}`]);
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === target.x && current.y === target.y) return current.path;
    for (const [direction, dx, dy] of [['right', 1, 0], ['left', -1, 0], ['down', 0, 1], ['up', 0, -1]]) {
      const x = current.x + dx;
      const y = current.y + dy;
      const key = `${x},${y}`;
      if (game.isWall(x, y) || seen.has(key)) continue;
      seen.add(key);
      queue.push({ x, y, path: [...current.path, direction] });
    }
  }
  throw new Error(`No path to ${target.x},${target.y}`);
}

function walk(game, path) {
  for (const direction of path) {
    const result = game.move(direction);
    assert.equal(result.collided, undefined, 'the test path should not collide with a bug');
    assert.equal(result.moved, true, `expected to move ${direction}`);
  }
}

test('levels are rectangular and all required objects are reachable', () => {
  for (const level of LEVELS) {
    assert.equal(new Set(level.map.map((row) => row.length)).size, 1, level.id);
    assert.equal(level.map.join('').match(/P/g).length, 1, level.id);
    const reachable = reachableCells(level);
    for (const token of level.tokens) {
      assert.equal(level.map[token.y][token.x] === '#', false, `${level.id} token ${token.id} is in a wall`);
      assert.equal(reachable.has(`${token.x},${token.y}`), true, `${level.id} token ${token.id} is unreachable`);
      assert.equal(level.solution.includes(token.id) || !token.hidden, true, `${level.id} hidden tokens must be required`);
    }
    assert.equal(reachable.has(`${level.goal.x},${level.goal.y}`), true, `${level.id} goal is unreachable`);
    for (const tokenId of level.solution) assert.equal(level.tokens.some((token) => token.id === tokenId), true, `${level.id} missing ${tokenId}`);
    const occupied = new Set();
    for (const entity of [...level.tokens, ...level.bugs, level.goal]) {
      const key = `${entity.x},${entity.y}`;
      assert.equal(occupied.has(key), false, `${level.id} has overlapping entities at ${key}`);
      occupied.add(key);
    }
  }
});

test('walls block movement and walking over a token collects it', () => {
  const game = new PixelPromptGame(fixture());
  assert.equal(game.move('up').reason, 'wall');
  assert.equal(game.move('right').moved, true);
  assert.deepEqual(game.collected, ['mot']);
  assert.equal(game.move('right').moved, true);
  assert.equal(game.player.x, 3);
});

test('prompt tokens can be added, removed, undone and cleared', () => {
  const game = new PixelPromptGame(fixture({
    tokens: [{ id: 'mot', word: 'mot', x: 2, y: 1 }, { id: 'autre', word: 'autre', x: 3, y: 1 }],
  }));
  assert.equal(game.addToken('mot'), false);
  game.move('right');
  game.move('right');
  assert.equal(game.addToken('mot'), true);
  assert.equal(game.addToken('mot'), false);
  assert.equal(game.addToken('autre'), true);
  assert.equal(game.removeToken('mot'), true);
  assert.deepEqual(game.prompt, ['autre']);
  game.addToken('mot');
  game.undo();
  assert.deepEqual(game.prompt, ['autre']);
  game.clearPrompt();
  assert.deepEqual(game.prompt, []);
});

test('a prompt can only be submitted at the goal and must be in the right order', () => {
  const game = new PixelPromptGame(fixture({
    tokens: [{ id: 'un', word: 'un', x: 2, y: 1 }, { id: 'mot', word: 'mot', x: 3, y: 1 }],
    solution: ['un', 'mot'],
  }));
  game.move('right');
  game.move('right');
  game.addToken('mot');
  game.addToken('un');
  assert.equal(game.submit().reason, 'goal');
  walk(game, pathTo(game, game.level.goal));
  assert.equal(game.submit().correct, false);
  assert.equal(game.mistakes, 1);
  game.clearPrompt();
  game.addToken('un');
  game.addToken('mot');
  const result = game.submit();
  assert.equal(result.correct, true);
  assert.equal(game.status, 'won');
  assert.equal(result.stars >= 1 && result.stars <= 3, true);
  assert.equal(game.move('left').reason, 'inactive');
});

test('hidden tokens require a meow and can be collected under the player', () => {
  const game = new PixelPromptGame(fixture({
    tokens: [{ id: 'secret', word: 'secret', x: 2, y: 1, hidden: true }],
    solution: ['secret'],
  }));
  game.move('right');
  assert.deepEqual(game.collected, []);
  const result = game.meow();
  assert.equal(result.ok, true);
  assert.deepEqual(game.collected, ['secret']);
  assert.equal(game.meow().reason, 'cooldown');
});

test('meow freezes bugs for the following turn', () => {
  const game = new PixelPromptGame(fixture({
    bugs: [{ x: 4, y: 2, dx: 1, dy: 0 }],
  }));
  const before = { x: game.bugs[0].x, y: game.bugs[0].y };
  game.meow();
  game.move('right');
  assert.deepEqual({ x: game.bugs[0].x, y: game.bugs[0].y }, before);
  game.move('right');
  assert.notDeepEqual({ x: game.bugs[0].x, y: game.bugs[0].y }, before);
});

test('dash moves two cells and respects its cooldown', () => {
  const game = new PixelPromptGame(fixture());
  const result = game.move('right', true);
  assert.equal(result.steps, 2);
  assert.equal(game.player.x, 3);
  assert.equal(game.move('right', true).reason, 'cooldown');
});

test('bug collisions reset the player and count a mistake', () => {
  const game = new PixelPromptGame(fixture({
    bugs: [{ x: 2, y: 1, dx: 1, dy: 0 }],
  }));
  const result = game.move('right');
  assert.equal(result.collided, true);
  assert.deepEqual(game.player, game.start);
  assert.equal(game.mistakes, 1);
});

test('each campaign level can be completed through its real movement and prompt rules', () => {
  for (const level of LEVELS) {
    const game = new PixelPromptGame({ ...level, bugs: [] });
    for (const tokenId of level.solution) {
      const token = level.tokens.find((item) => item.id === tokenId);
      if (token.hidden && !game.isTokenVisible(token)) game.meow();
      walk(game, pathTo(game, token));
      if (!game.isCollected(tokenId)) game.meow();
      assert.equal(game.isCollected(tokenId), true, `${level.id} could not collect ${tokenId}`);
    }
    for (const tokenId of level.solution) assert.equal(game.addToken(tokenId), true);
    walk(game, pathTo(game, level.goal));
    assert.equal(game.submit().correct, true, `${level.id} should be completable`);
  }
});

test('each campaign level has a winning path with its active bugs', () => {
  const paths = {
    'porte-boudeuse': 'right right right down down down right right up right up up right down down right down down down left left left left left left left left',
    'jardin-miaous': 'right left down down right right right down down right right up meow up up up right meow right right right down meow down down down left down left left left left left left left left',
    'bug-gourmand': 'down down right left up up right right right right right right right right meow down down right down left down left down right',
  };
  for (const level of LEVELS) {
    const game = new PixelPromptGame(level);
    for (const action of paths[level.id].split(' ')) {
      const result = action === 'meow' ? game.meow() : game.move(action);
      assert.equal(result.collided, undefined, `${level.id} unexpectedly collided during ${action}`);
      assert.equal(action === 'meow' ? result.ok : result.moved, true, `${level.id} failed during ${action}`);
    }
    assert.equal(game.atGoal(), true, `${level.id} path should end at the goal`);
    for (const tokenId of level.solution) assert.equal(game.addToken(tokenId), true);
    assert.equal(game.submit().correct, true, `${level.id} should be winnable with active bugs`);
  }
});

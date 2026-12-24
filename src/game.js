export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export class PixelPromptGame {
  constructor(level) {
    this.level = level;
    this.width = level.map[0].length;
    this.height = level.map.length;
    this.start = this.findStart();
    this.player = { ...this.start };
    this.collected = [];
    this.prompt = [];
    this.moves = 0;
    this.mistakes = 0;
    this.status = 'playing';
    this.message = level.intro;
    this.messageType = 'info';
    this.revealTurns = 0;
    this.meowCooldown = 0;
    this.dashCooldown = 0;
    this.bugFreeze = 0;
    this.bugs = level.bugs.map((bug, index) => ({
      ...bug,
      id: index,
      startX: bug.x,
      startY: bug.y,
    }));
  }

  findStart() {
    for (let y = 0; y < this.level.map.length; y += 1) {
      const x = this.level.map[y].indexOf('P');
      if (x !== -1) return { x, y };
    }
    throw new Error(`No start position in level ${this.level.id}`);
  }

  isWall(x, y) {
    return y < 0 || y >= this.height || x < 0 || x >= this.width || this.level.map[y][x] === '#';
  }

  tokenAt(x, y) {
    return this.level.tokens.find((token) => token.x === x && token.y === y);
  }

  bugAt(x, y) {
    return this.bugs.find((bug) => bug.x === x && bug.y === y);
  }

  isCollected(tokenId) {
    return this.collected.includes(tokenId);
  }

  isTokenVisible(token) {
    return !token.hidden || this.revealTurns > 0 || this.isCollected(token.id);
  }

  atGoal() {
    return this.player.x === this.level.goal.x && this.player.y === this.level.goal.y;
  }

  move(direction, dash = false) {
    if (this.status !== 'playing') return { moved: false, reason: 'inactive' };
    const vector = DIRECTIONS[direction];
    if (!vector) return { moved: false, reason: 'direction' };
    if (dash && this.dashCooldown > 0) {
      this.setMessage(`Dash en recharge : ${this.dashCooldown} tour${this.dashCooldown > 1 ? 's' : ''}.`, 'info');
      return { moved: false, reason: 'cooldown' };
    }

    const distance = dash ? 2 : 1;
    const collectedTokens = [];
    let moved = 0;
    let bumped = false;
    let hitBug = null;

    for (let step = 0; step < distance; step += 1) {
      const x = this.player.x + vector.x;
      const y = this.player.y + vector.y;
      if (this.isWall(x, y)) {
        bumped = true;
        break;
      }
      const bug = this.bugAt(x, y);
      if (bug) {
        hitBug = bug;
        break;
      }
      this.player = { x, y };
      moved += 1;
      const token = this.tokenAt(x, y);
      if (token && !this.isCollected(token.id) && this.isTokenVisible(token)) {
        this.collected.push(token.id);
        collectedTokens.push(token);
      }
    }

    if (hitBug) {
      this.moves += 1;
      this.tickCooldowns();
      this.handleBugCollision(hitBug);
      return { moved: false, reason: 'bug', collided: true };
    }

    if (moved === 0) {
      this.setMessage(bumped ? 'Un mur pixelisé. Même le mistral ne passe pas.' : 'Le passage est bloqué.', 'info');
      return { moved: false, reason: bumped ? 'wall' : 'blocked', bumped };
    }

    this.moves += 1;
    this.tickTurn();
    if (dash) this.dashCooldown = 3;

    const collision = this.bugAt(this.player.x, this.player.y);
    if (collision) {
      this.handleBugCollision(collision);
      return { moved: true, collectedTokens, collided: true, dashed: dash, steps: moved };
    }

    const collectedToken = collectedTokens.at(-1);
    if (collectedToken) {
      this.setMessage(`Token « ${collectedToken.word} » récupéré ! Clique dessus pour l’ajouter au prompt.`, 'success');
    } else {
      const goal = this.level.goal;
      if (goal.x === this.player.x && goal.y === this.player.y) {
        this.setMessage('La machine attend ton prompt. Assemble les tokens dans le bon ordre !', 'info');
      } else {
        this.setMessage(dash ? 'Dash félin ! Les bugs n’ont qu’à bien se tenir.' : this.level.intro, 'info');
      }
    }

    return { moved: true, collectedToken, collectedTokens, dashed: dash, steps: moved };
  }

  tickCooldowns() {
    this.revealTurns = Math.max(0, this.revealTurns - 1);
    this.meowCooldown = Math.max(0, this.meowCooldown - 1);
    this.dashCooldown = Math.max(0, this.dashCooldown - 1);
    this.bugFreeze = Math.max(0, this.bugFreeze - 1);
  }

  tickTurn() {
    const bugsWereFrozen = this.bugFreeze > 0;
    this.tickCooldowns();
    if (!bugsWereFrozen) this.moveBugs();
  }

  moveBugs() {
    for (const bug of this.bugs) {
      let x = bug.x + bug.dx;
      let y = bug.y + bug.dy;
      if (this.isWall(x, y)) {
        bug.dx *= -1;
        bug.dy *= -1;
        x = bug.x + bug.dx;
        y = bug.y + bug.dy;
      }
      if (!this.isWall(x, y)) {
        bug.x = x;
        bug.y = y;
      }
    }
  }

  handleBugCollision(bug = this.bugAt(this.player.x, this.player.y)) {
    this.mistakes += 1;
    this.setMessage('BIP BOUP ! Un bug te chatouille les pixels. Retour au départ, mais aucun miaou blessé.', 'error');
    if (bug) {
      bug.x = bug.startX;
      bug.y = bug.startY;
    }
    this.player = { ...this.start };
  }

  meow() {
    if (this.status !== 'playing') return { ok: false, reason: 'inactive' };
    if (this.meowCooldown > 0) {
      this.setMessage(`Ta gorge de chat recharge : ${this.meowCooldown} tour${this.meowCooldown > 1 ? 's' : ''}.`, 'info');
      return { ok: false, reason: 'cooldown' };
    }
    this.revealTurns = 6;
    this.meowCooldown = 4;
    this.bugFreeze = 1;
    this.moves += 1;
    const token = this.tokenAt(this.player.x, this.player.y);
    const collectedToken = token && !this.isCollected(token.id) && this.isTokenVisible(token) ? token : null;
    if (collectedToken) this.collected.push(collectedToken.id);
    this.setMessage(collectedToken ? `MIAOU ! Le token « ${collectedToken.word} » était sous tes pattes ! Les bugs sont figés pour un tour.` : 'MIAOU ! Tokens invisibles révélés pendant 6 tours. Les bugs sont figés pour un tour.', 'success');
    return { ok: true, collectedToken };
  }

  addToken(tokenId) {
    if (this.status !== 'playing') return false;
    const token = this.level.tokens.find((item) => item.id === tokenId);
    if (!token || !this.isCollected(tokenId) || this.prompt.includes(tokenId)) return false;
    this.prompt.push(tokenId);
    this.setMessage(`« ${token.word} » ajouté au prompt.`, 'info');
    return true;
  }

  removeToken(tokenId) {
    const index = this.prompt.indexOf(tokenId);
    if (index === -1 || this.status !== 'playing') return false;
    this.prompt.splice(index, 1);
    return true;
  }

  undo() {
    if (this.status !== 'playing' || this.prompt.length === 0) return false;
    this.prompt.pop();
    return true;
  }

  clearPrompt() {
    if (this.status !== 'playing') return false;
    this.prompt = [];
    return true;
  }

  submit() {
    if (this.status !== 'playing') return { correct: false, reason: 'inactive' };
    if (!this.atGoal()) {
      this.setMessage('Rejoins la machine avec ton prompt. Le chat fait les allers-retours, pas la magie !', 'info');
      return { correct: false, reason: 'goal' };
    }
    if (this.prompt.length === 0) {
      this.setMessage('Le prompt est vide. Même un chat pixelisé ne peut pas deviner ça !', 'error');
      return { correct: false, reason: 'empty' };
    }

    const correct = this.prompt.length === this.level.solution.length
      && this.prompt.every((tokenId, index) => tokenId === this.level.solution[index]);

    if (correct) {
      this.status = 'won';
      this.setMessage(this.level.success, 'success');
      return { correct: true, stars: this.stars(), score: this.score() };
    }

    this.mistakes += 1;
    const key = this.prompt.join('|');
    const fallback = [
      'La machine réfléchit très fort… puis produit un nuage en forme de chaussette. Réessaie !',
      'MIAOU ? Non. L’ordre des mots compte autant que les mots eux-mêmes.',
      'Ça a fait SPROING ! Une hallucination glamour, mais pas le résultat attendu.',
    ];
    this.setMessage(this.level.failures[key] ?? fallback[(this.mistakes - 1) % fallback.length], 'error');
    return { correct: false, reason: 'wrong' };
  }

  stars() {
    if (this.mistakes === 0 && this.moves <= this.level.par) return 3;
    if (this.mistakes <= 1 && this.moves <= this.level.par * 1.5) return 2;
    return 1;
  }

  score() {
    const moveBonus = Math.max(0, (this.level.par - this.moves) * 20);
    const starBonus = this.status === 'won' ? this.stars() * 250 : 0;
    return Math.max(100, 1000 + moveBonus - this.mistakes * 200 + starBonus);
  }

  setMessage(message, type = 'info') {
    this.message = message;
    this.messageType = type;
  }
}

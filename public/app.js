import { blockAt, blockById, countGoals, directions, isComplete, move, restoreHistory, starsForMoves, twoStarLimit } from './engine.js';
import { chapterNames, levels } from './levels.js';
import { lessons, tutorialDirection } from './tutorial.js';

const byId = (id) => document.getElementById(id);
const element = (tag, className, label) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
};

const saveKey = 'folded-rooms:v1';
const keyboardMoves = {
  ArrowUp: 'north', ArrowRight: 'east', ArrowDown: 'south', ArrowLeft: 'west',
  w: 'north', d: 'east', s: 'south', a: 'west',
};
const board = byId('board');
const help = byId('help');
const roomMap = byId('room-map');
const playfield = byId('playfield');
const arrival = byId('room-arrival');
const completion = byId('completion');
const preview = byId('room-preview');
const feedback = byId('feedback');
const undoButton = byId('undo');
const resetButton = byId('reset');
const nextButton = byId('next-stage');
const directionButtons = [...document.querySelectorAll('[data-direction]')];
const progress = readProgress();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const arrows = { north: '↑', east: '→', south: '↓', west: '←' };

let mode = progress.mode;
let stageIndex = savedIndex(mode);
let level = activities()[stageIndex];
let chapterIndex = levels[savedIndex('campaign')].chapter;
let history = restoreHistory(level, runsFor().routes[level.id]);
let touchStart;
let ignoreClickUntil = 0;
let boardMotion;
let arrivalTimer;

const currentState = () => history.at(-1).state;
const numberLabel = (number) => String(number).padStart(2, '0');
const formatGoals = (count, total) => `${count} / ${total}`;

function activities(group = mode) {
  return group === 'tutorial' ? lessons : levels;
}

function runsFor(group = mode) {
  return group === 'tutorial' ? progress.tutorial : progress;
}

function savedIndex(group) {
  return Math.max(0, activities(group).findIndex(item => item.id === runsFor(group).selected));
}

function readRuns(saved, stages) {
  const data = { best: {}, routes: {}, selected: saved?.selected ?? null };
  for (const item of stages) {
    const best = saved?.best?.[item.id];
    if (Number.isSafeInteger(best) && best > 0) data.best[item.id] = best;
    if (Array.isArray(saved?.routes?.[item.id])) data.routes[item.id] = saved.routes[item.id];
  }
  return data;
}

function readProgress() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(saveKey));
  } catch {
    // Saving is optional when the browser blocks local storage.
  }
  return {
    ...readRuns(saved, levels),
    tutorial: readRuns(saved?.tutorial, lessons),
    mode: saved?.mode === 'tutorial' ? 'tutorial' : 'campaign',
  };
}

function saveProgress() {
  const runs = runsFor();
  progress.mode = mode;
  runs.selected = level.id;
  runs.routes[level.id] = history.slice(1).map(entry => entry.direction);
  try {
    localStorage.setItem(saveKey, JSON.stringify(progress));
  } catch {
    // Keep the current game playable if storage is unavailable.
  }
}

const chapterButtons = chapterNames.map((name, index) => {
  const button = element('button', 'chapter-button', name);
  button.type = 'button';
  button.setAttribute('aria-controls', 'stage-list');
  button.addEventListener('click', () => {
    chapterIndex = index;
    renderStages();
  });
  byId('chapter-picker').append(button);
  return button;
});

const stageEntries = ['campaign', 'tutorial'].flatMap(group => activities(group).map((item, index) => {
  const row = element('li');
  const button = element('button', 'stage-choice');
  button.type = 'button';
  button.dataset.stage = item.id;
  const stateMark = element('span', 'stage-choice__state');
  stateMark.setAttribute('aria-hidden', 'true');
  button.append(element('span', 'stage-choice__number', numberLabel(index + 1)), element('span', '', item.title), stateMark);
  button.addEventListener('click', () => {
    selectStage(index, group);
    if (matchMedia('(max-width: 710px)').matches) {
      window.scrollTo({ top: 0 });
      board.focus({ preventScroll: true });
    }
  });
  row.append(button);
  byId('stage-list').append(row);
  return { row, button, stateMark, item, index, group };
}));

function showStars(node, count) {
  node.replaceChildren();
  for (let i = 0; i < 3; i += 1) {
    node.append(element('span', i < count ? 'star--filled' : '', i < count ? '★' : '☆'));
  }
}

function renderStages() {
  const tutorial = mode === 'tutorial';
  const runs = runsFor();
  const groupLabel = tutorial ? '튜토리얼' : `${chapterNames[level.chapter]} · 스테이지`;
  byId('stage-index').textContent = `${groupLabel} ${numberLabel(stageIndex + 1)} / ${numberLabel(activities().length)}`;
  byId('stage-title').textContent = level.title;
  byId('stage-hint').textContent = level.hint;
  byId('stages-title').textContent = tutorial ? '튜토리얼' : '스테이지';
  byId('stage-progress').textContent = `${Object.keys(runs.best).length} / ${activities().length} 완료`;
  byId('chapter-picker').hidden = tutorial;
  byId('tutorial-toggle-label').textContent = tutorial ? '게임으로 돌아가기' : '튜토리얼';
  byId('star-guide').hidden = tutorial;
  if (!tutorial) {
    byId('three-star-limit').textContent = `${level.starTarget}수 이내`;
    byId('two-star-limit').textContent = `${twoStarLimit(level.starTarget)}수 이내`;
  }

  chapterButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(chapterIndex === index)));
  for (const { row, button, stateMark, item, index, group } of stageEntries) {
    row.hidden = group !== mode || (!tutorial && item.chapter !== chapterIndex);
    if (row.hidden) continue;

    const best = runs.best[item.id];
    const current = index === stageIndex;
    const stars = tutorial ? 0 : starsForMoves(item.starTarget, best);
    if (current) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
    const record = best ? (tutorial ? ', 완료' : `, 별 ${stars}개, 최소 ${best}수`) : '';
    button.setAttribute('aria-label', `${index + 1}. ${item.title}${record}`);
    button.title = best && !tutorial ? `최소 ${best}수 · 별 ${stars}개` : item.title;
    stateMark.className = stars ? 'stars stars--compact' : best ? 'stage-choice__state' : 'stage-choice__arrow';
    if (stars) showStars(stateMark, stars);
    else stateMark.textContent = best ? '✓' : current ? '›' : '';
  }
}

function sizeGrid(grid, room) {
  grid.style.setProperty('--columns', room.width);
  grid.style.setProperty('--rows', room.height);
}

function drawPlan(room, state, originId, showPlayer = true) {
  const plan = element('span', `plan tone-${room.tone}`);
  sizeGrid(plan, room);
  plan.setAttribute('aria-hidden', 'true');
  for (const [y, row] of room.tiles.entries()) {
    for (const [x, tile] of row.entries()) {
      const cell = element('span', 'plan-cell');
      const block = blockAt(state, room.id, x, y);
      const playerHere = state.player.room === room.id && state.player.x === x && state.player.y === y;
      if (tile.wall) cell.classList.add('plan-cell--wall');
      if (tile.door) cell.classList.add('plan-cell--door');
      if (tile.goal) cell.classList.add('plan-cell--goal');
      if (block) cell.classList.add(`plan-cell--${block.kind}`);
      if (block && block.id === originId) cell.classList.add('plan-cell--origin');
      if (showPlayer && playerHere) cell.classList.add('plan-cell--player');
      plan.append(cell);
    }
  }
  return plan;
}

function drawFrame(block, state) {
  const inside = level.rooms[block.inside];
  const piece = element('span', `piece piece--frame tone-${inside.tone}`);
  if (block.fixed) piece.classList.add('piece--fixed');
  piece.append(drawPlan(inside, state, null, false));
  for (const side of Object.keys(inside.doors)) {
    const door = element('span', 'frame-door');
    door.dataset.side = side;
    piece.append(door);
  }
  if (block.loop) piece.append(element('span', 'frame-loop', '∞'));
  return piece;
}

function renderBoard(state, previous, change, guideDirection) {
  const { room: roomId, x: playerX, y: playerY, path } = state.player;
  const room = level.rooms[roomId];
  sizeGrid(board, room);
  board.setAttribute('aria-label', `${room.name} 게임판, 깊이 ${path.length}, 가로 ${playerX + 1} 세로 ${playerY + 1} 위치`);
  const tiles = document.createDocumentFragment();
  const hint = directions[guideDirection];
  const hintX = playerX + (hint?.dx ?? 0);
  const hintY = playerY + (hint?.dy ?? 0);
  const guideAtDoor = hint && (hintX < 0 || hintY < 0 || hintX >= room.width || hintY >= room.height);

  for (const [y, row] of room.tiles.entries()) {
    for (const [x, tile] of row.entries()) {
      const cell = element('div', 'tile');
      cell.setAttribute('aria-hidden', 'true');
      cell.dataset.x = x;
      cell.dataset.y = y;
      if (tile.wall) {
        cell.classList.add('tile--wall');
        tiles.append(cell);
        continue;
      }

      if (Math.abs(playerX - x) + Math.abs(playerY - y) === 1) cell.classList.add('tile--adjacent');
      if (hint && (guideAtDoor ? x === playerX && y === playerY : x === hintX && y === hintY)) {
        cell.classList.add('tile--guided');
      }
      if (tile.door) {
        const threshold = element('span', 'threshold');
        threshold.dataset.side = tile.door;
        cell.append(threshold);
      }
      if (tile.goal) cell.append(element('span', `goal goal--${tile.goal}`));

      const block = blockAt(state, room.id, x, y);
      if (block) {
        if (block.kind === tile.goal && !block.fixed) cell.classList.add('tile--filled');
        cell.append(block.inside ? drawFrame(block, state) : element('span', 'piece piece--crate'));
      }
      if (x === playerX && y === playerY) {
        if (change) cell.classList.add('tile--arrival');
        const pawn = element('span', 'piece piece--player');
        if (previous && !change) {
          const dx = previous.player.x - playerX;
          const dy = previous.player.y - playerY;
          if (Math.abs(dx) + Math.abs(dy) === 1) {
            pawn.classList.add('piece--slide');
            pawn.style.setProperty('--slide-x', `${dx * 155}%`);
            pawn.style.setProperty('--slide-y', `${dy * 148}%`);
          }
        }
        cell.append(pawn);
      }
      tiles.append(cell);
    }
  }
  board.replaceChildren(tiles);
}

function roomChange(previous, state) {
  if (!previous) return null;
  const before = previous.player.path;
  const after = state.player.path;
  let shared = 0;
  while (shared < before.length && shared < after.length && before[shared] === after[shared]) shared += 1;
  if (shared === before.length && shared === after.length) return null;
  if (shared === before.length) return 'enter';
  if (shared === after.length) return 'exit';
  return 'cross';
}

function boardOrigin(position, room) {
  return `${((position.x + .5) / room.width) * 100}% ${((position.y + .5) / room.height) * 100}%`;
}

function animateOldRoom(previous, state, change) {
  boardMotion?.cancel();
  playfield.querySelector('.board--ghost')?.remove();
  if (reduceMotion.matches) return;

  const fieldRect = playfield.getBoundingClientRect();
  const boardRect = board.getBoundingClientRect();
  const ghost = board.cloneNode(true);
  ghost.removeAttribute('id');
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.classList.add('board--ghost');
  Object.assign(ghost.style, {
    top: `${boardRect.top - fieldRect.top}px`, left: `${boardRect.left - fieldRect.left}px`,
    width: `${boardRect.width}px`, height: `${boardRect.height}px`,
  });
  playfield.append(ghost);

  const oldRoom = level.rooms[previous.player.room];
  const nextFrame = change === 'enter' && blockById(previous, state.player.path[previous.player.path.length]);
  const anchor = nextFrame?.room === oldRoom.id ? nextFrame : previous.player;
  const transformOrigin = boardOrigin(anchor, oldRoom);
  const scale = change === 'enter' ? 1.16 : change === 'exit' ? .89 : 1.04;
  const motion = ghost.animate([
    { opacity: .85, transform: 'scale(1)', transformOrigin },
    { opacity: 0, transform: `scale(${scale})`, transformOrigin },
  ], { duration: 220, easing: 'ease-out' });
  motion.onfinish = () => ghost.remove();
}

function announceArrival(state, change) {
  clearTimeout(arrivalTimer);
  const label = { enter: '방 안으로', exit: '바깥으로', cross: '다른 방으로' }[change];
  arrival.textContent = `${label} · 깊이 ${state.player.path.length}`;
  arrival.hidden = false;
  arrivalTimer = setTimeout(() => { arrival.hidden = true; }, 1100);

  if (reduceMotion.matches) return;
  const scale = change === 'enter' ? .89 : change === 'exit' ? 1.12 : .97;
  const transformOrigin = boardOrigin(state.player, level.rooms[state.player.room]);
  boardMotion = board.animate([
    { opacity: .55, transform: `scale(${scale})`, transformOrigin },
    { opacity: 1, transform: 'scale(1)', transformOrigin },
  ], { duration: 220, easing: 'ease-out' });
}

function renderLocation(state) {
  const { path } = state.player;
  const crumbs = byId('room-path');
  const recent = path.slice(-2).map(id => level.rooms[blockById(state, id).inside].name);
  const names = [path.length > 2 ? '…' : level.rooms[level.root].name, ...recent];
  crumbs.replaceChildren();
  names.forEach((name, index) => {
    if (index) crumbs.append(element('span', 'crumb-divider', '›'));
    crumbs.append(element('span', index === names.length - 1 ? 'crumb-current' : 'crumb-parent', name));
  });
  crumbs.title = names.join(' › ');
  byId('open-room-map').setAttribute('aria-label', `방 경로 열기. ${names.join(', ')}. 깊이 ${path.length}`);
  byId('game-surface').dataset.tone = level.rooms[state.player.room].tone;
  byId('depth').textContent = path.length;
  byId('move-count').textContent = state.moves;
}

function renderPreview(state) {
  const { player } = state;
  const entry = blockById(state, player.path.at(-1));
  const nearby = state.blocks.filter(item => item.inside && item.room === player.room)
    .sort((a, b) => distance(a, player) - distance(b, player))[0];
  const room = level.rooms[entry?.room ?? nearby?.inside ?? player.room];

  byId('preview-title').textContent = entry ? '한 겹 바깥' : nearby ? '방 미리보기' : '현재 위치';
  byId('preview-name').textContent = room.name;
  const tip = entry ? '테두리는 들어온 방 상자예요.' : nearby
    ? '밝게 표시된 면으로 들어갈 수 있어요.'
    : '밝은 표시는 현재 위치예요.';
  byId('preview-tip').textContent = tip;
  preview.className = `room-preview tone-${room.tone}`;
  preview.replaceChildren(drawPlan(room, state, entry?.id, !entry && !nearby));
}

function renderRoomMap() {
  const state = currentState();
  const { path } = state.player;
  const list = byId('room-route');
  const rooms = [level.root, ...path.map(id => blockById(state, id).inside)];
  const firstRecent = Math.max(1, rooms.length - 6);
  list.replaceChildren();

  for (const [depth, id] of rooms.entries()) {
    if (depth === 1 && firstRecent > 1) {
      list.append(element('li', 'route-gap', `중간 ${firstRecent - 1}겹`));
    }
    if (depth > 0 && depth < firstRecent) continue;

    const room = level.rooms[id];
    const current = depth === path.length;
    const row = element('li', 'route-room');
    if (current) row.setAttribute('aria-current', 'location');
    const map = element('span', `room-preview tone-${room.tone}`);
    map.append(drawPlan(room, state, path[depth], current));
    const detail = element('span', 'route-detail');
    detail.append(element('span', 'route-depth', depth === 0 ? '바깥 · 깊이 0' : `깊이 ${depth}`));
    detail.append(element('strong', '', room.name));
    row.append(map, detail);
    if (current) row.append(element('span', 'route-current', '현재 방'));
    list.append(row);
  }
}

function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function nextStageIndex() {
  if (stageIndex + 1 < activities().length) return stageIndex + 1;
  return mode === 'tutorial' ? -1 : levels.findIndex(item => !progress.best[item.id]);
}

function renderCompletion(state, finished) {
  completion.hidden = !finished;
  for (const button of directionButtons) button.disabled = finished;
  if (!finished) return;

  const tutorial = mode === 'tutorial';
  const allDone = Object.keys(runsFor().best).length === activities().length;
  const title = tutorial
    ? (allDone ? '튜토리얼 완료' : '연습 완료')
    : (allDone ? '모든 스테이지 완료' : '스테이지 완료');
  byId('completion-title').textContent = title;
  const stars = byId('completion-stars');
  stars.hidden = tutorial;
  byId('completion-mark').hidden = !tutorial;
  if (!tutorial) {
    const count = starsForMoves(level.starTarget, state.moves);
    showStars(stars, count);
    stars.setAttribute('aria-label', `이번 풀이 별 ${count}개`);
  }
  byId('completion-detail').textContent = tutorial
    ? '직접 조작해 연습을 마쳤어요.'
    : `${state.moves}수로 해결했어요 · 최소 ${progress.best[level.id]}수`;

  const next = nextStageIndex();
  nextButton.textContent = tutorial
    ? (next < 0 ? '게임으로 돌아가기 →' : '다음 연습 →')
    : (next < 0 ? '다시 풀기' : stageIndex + 1 === next ? '다음 스테이지 →' : '남은 스테이지 →');
}

function renderTutorial(state, finished) {
  const tutorial = mode === 'tutorial';
  const direction = tutorial && !finished ? tutorialDirection(level, state) : null;
  byId('tutorial-guide').hidden = !tutorial;
  for (const button of directionButtons) {
    button.classList.toggle('direction--guided', button.dataset.direction === direction);
  }
  if (!tutorial) return null;

  byId('guide-arrow').textContent = finished ? '✓' : (arrows[direction] ?? '↶');
  const guideText = finished
    ? '연습을 완료했어요.'
    : direction
      ? level.guide.findLast(step => !step.when || step.when(state)).text
      : '길이 막혔어요. 되돌리거나 다시 시작해 보세요.';
  if (byId('guide-text').textContent !== guideText) byId('guide-text').textContent = guideText;
  return direction;
}

function render(previous) {
  const state = currentState();
  const change = roomChange(previous, state);
  const finished = isComplete(level, state);
  const guide = renderTutorial(state, finished);
  if (change) animateOldRoom(previous, state, change);
  renderBoard(state, previous, change, guide);
  renderLocation(state);
  renderPreview(state);
  byId('goal-count').textContent = formatGoals(countGoals(level, state), level.goals.length);
  undoButton.disabled = history.length < 2;
  if (change) announceArrival(state, change);
  renderCompletion(state, finished);
}

function rememberCompletion(state) {
  if (!isComplete(level, state)) return;
  const best = runsFor().best;
  best[level.id] = Math.min(best[level.id] ?? state.moves, state.moves);
}

function clearArrival() {
  clearTimeout(arrivalTimer);
  arrival.hidden = true;
  boardMotion?.cancel();
  playfield.querySelector('.board--ghost')?.remove();
}

function selectStage(index, group = mode) {
  clearArrival();
  mode = group;
  stageIndex = index;
  level = activities()[index];
  if (mode === 'campaign') chapterIndex = level.chapter;
  history = restoreHistory(level, runsFor().routes[level.id]);
  rememberCompletion(currentState());
  feedback.textContent = '';
  renderStages();
  render();
  saveProgress();
}

function attempt(direction) {
  const previous = currentState();
  if (isComplete(level, previous)) return;

  const state = move(level, previous, direction);
  if (state === previous) {
    feedback.textContent = '그쪽은 막혀 있어요.';
    return;
  }

  history.push({ direction, state });
  const finished = isComplete(level, state);
  const room = level.rooms[state.player.room].name;
  const change = roomChange(previous, state);
  const goals = countGoals(level, state);
  const oldGoals = countGoals(level, previous);

  if (finished) feedback.textContent = '목표를 모두 채웠어요.';
  else if (change === 'enter') feedback.textContent = `${room}에 들어왔어요.`;
  else if (change === 'exit') feedback.textContent = `${room}으로 나왔어요.`;
  else if (change === 'cross') feedback.textContent = `${room}으로 이동했어요.`;
  else if (goals !== oldGoals) feedback.textContent = `목표 ${formatGoals(goals, level.goals.length)}`;
  else feedback.textContent = '';

  rememberCompletion(state);
  render(previous);
  if (finished) {
    renderStages();
    nextButton.focus({ preventScroll: true });
  }
  saveProgress();
}

function undo() {
  if (history.length < 2) return;
  const returnFocus = completion.contains(document.activeElement)
    || (document.activeElement === undoButton && history.length === 2);
  const previous = currentState();
  history.pop();
  feedback.textContent = '직전 이동을 되돌렸어요.';
  render(previous);
  if (returnFocus) board.focus({ preventScroll: true });
  saveProgress();
}

function reset() {
  const returnFocus = completion.contains(document.activeElement);
  clearArrival();
  history = restoreHistory(level);
  feedback.textContent = mode === 'tutorial' ? '연습을 다시 시작했어요.' : '스테이지를 다시 시작했어요.';
  render();
  if (returnFocus) board.focus({ preventScroll: true });
  saveProgress();
}

byId('open-help').addEventListener('click', () => help.showModal());
byId('open-room-map').addEventListener('click', () => {
  renderRoomMap();
  roomMap.showModal();
});
byId('tutorial-toggle').addEventListener('click', () => {
  const destination = mode === 'tutorial' ? 'campaign' : 'tutorial';
  selectStage(savedIndex(destination), destination);
  window.scrollTo({ top: 0 });
  board.focus({ preventScroll: true });
});
undoButton.addEventListener('click', undo);
resetButton.addEventListener('click', reset);
for (const button of directionButtons) {
  button.addEventListener('click', () => attempt(button.dataset.direction));
}
nextButton.addEventListener('click', () => {
  const index = nextStageIndex();
  if (index < 0 && mode === 'tutorial') selectStage(savedIndex('campaign'), 'campaign');
  else if (index < 0) reset();
  else selectStage(index);
  if (matchMedia('(max-width: 710px)').matches) window.scrollTo({ top: 0 });
  board.focus({ preventScroll: true });
});

document.addEventListener('keydown', (event) => {
  if (help.open || roomMap.open || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (Object.hasOwn(keyboardMoves, key)) {
    event.preventDefault();
    attempt(keyboardMoves[key]);
  } else if (key === 'z' || key === 'r') {
    event.preventDefault();
    if (key === 'z') undo();
    else if (!event.repeat) reset();
  }
});

board.addEventListener('click', (event) => {
  if (performance.now() < ignoreClickUntil) return;
  const tile = event.target.closest('.tile');
  if (!tile) return;

  const { x, y } = currentState().player;
  const dx = Number(tile.dataset.x) - x;
  const dy = Number(tile.dataset.y) - y;
  const direction = Object.keys(directions).find(side => directions[side].dx === dx && directions[side].dy === dy);
  if (direction) attempt(direction);
});

board.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.pointerType === 'mouse') return;
  ignoreClickUntil = 0;
  touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
});

board.addEventListener('touchmove', (event) => {
  if (touchStart && event.touches.length === 1 && event.cancelable) event.preventDefault();
}, { passive: false });

board.addEventListener('pointerup', (event) => {
  if (touchStart?.id !== event.pointerId) return;
  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  touchStart = undefined;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;

  ignoreClickUntil = performance.now() + 280;
  const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
  const beforeSwipe = currentState();
  // Keep the touched tile mounted until the browser finishes the gesture.
  requestAnimationFrame(() => {
    if (currentState() === beforeSwipe) attempt(direction);
  });
});
board.addEventListener('pointercancel', () => { touchStart = undefined; });

selectStage(stageIndex);

if (navigator.serviceWorker && window.isSecureContext && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

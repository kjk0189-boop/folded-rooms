export const directions = {
  north: { dx: 0, dy: -1, opposite: 'south', label: '위' },
  east: { dx: 1, dy: 0, opposite: 'west', label: '오른쪽' },
  south: { dx: 0, dy: 1, opposite: 'north', label: '아래' },
  west: { dx: -1, dy: 0, opposite: 'east', label: '왼쪽' },
};

const doorSymbols = { '^': 'north', '>': 'east', v: 'south', '<': 'west' };
const goalSymbols = { '*': 'crate', '+': 'frame' };

export function createLevel({ rooms: maps, frames, ...details }) {
  const rooms = {};
  const blocks = [];
  const goals = [];
  let player;

  for (const [id, map] of Object.entries(maps)) {
    const width = map.rows[0].length;
    const height = map.rows.length;
    const doors = {};

    const tiles = map.rows.map((row, y) => {
      if (row.length !== width) throw new Error(`${details.id}/${id}: row width`);

      return [...row].map((symbol, x) => {
        const position = { room: id, x, y };
        const door = doorSymbols[symbol];
        const goal = goalSymbols[symbol];

        if (door) {
          const { dx, dy } = directions[door];
          if (doors[door] || inBounds({ width, height }, x + dx, y + dy)) {
            throw new Error(`${details.id}/${id}: misplaced ${door} door`);
          }
          doors[door] = position;
        }
        if (goal) goals.push({ ...position, kind: goal });
        if (symbol === '@') {
          if (player || id !== details.root) throw new Error(`${details.id}: player start`);
          player = { ...position, path: [] };
        }
        if (symbol === 'c' || Object.hasOwn(frames, symbol)) {
          const frame = frames[symbol];
          blocks.push({ ...position, id: `${id}:${x},${y}`, kind: frame ? 'frame' : 'crate', ...frame });
        } else if (!door && !goal && !'#.@'.includes(symbol)) {
          throw new Error(`${details.id}/${id}: unknown tile ${symbol}`);
        }

        return { wall: symbol === '#', door, goal };
      });
    });

    rooms[id] = { id, name: map.name, tone: map.tone, width, height, doors, tiles };
  }

  if (!player || !goals.length || blocks.some(block => block.inside && !rooms[block.inside])) {
    throw new Error(`${details.id}: incomplete level`);
  }

  return { ...details, rooms, goals, start: { player, blocks, moves: 0 } };
}

function inBounds(room, x, y) {
  return x >= 0 && y >= 0 && x < room.width && y < room.height;
}

export function blockAt(state, room, x, y) {
  return state.blocks.find(block => block.room === room && block.x === x && block.y === y);
}

export function blockById(state, id) {
  return state.blocks.find(block => block.id === id);
}

// Each path entry is the doorway used to enter the current layer. It identifies
// the exit even when several doorways lead to the same physical room.
function destination(level, state, origin, direction) {
  const { dx, dy, opposite } = directions[direction];
  const path = origin.path;
  let { room, x, y } = origin;
  let depth = path.length;

  while (!inBounds(level.rooms[room], x + dx, y + dy)) {
    const door = level.rooms[room].doors[direction];
    if (!depth || door?.x !== x || door?.y !== y) return null;

    depth -= 1;
    const frame = blockById(state, path[depth]);
    ({ room, x, y } = frame);
  }

  x += dx;
  y += dy;
  if (level.rooms[room].tiles[y][x].wall) return null;

  const frame = blockAt(state, room, x, y);
  const entrance = frame?.inside && level.rooms[frame.inside].doors[opposite];
  const remainingPath = depth === path.length ? path : path.slice(0, depth);
  if (entrance) return { ...entrance, path: [...remainingPath, frame.id] };

  return { room, x, y, path: remainingPath };
}

function canPlaceFrame(state, frame, room) {
  // Fixed links may point back to an existing room. Moving a physical room
  // into its own contents would instead strand its movable outer shell.
  let containingRoom = room;
  while (containingRoom) {
    if (containingRoom === frame.inside) return false;
    containingRoom = state.blocks.find(block => !block.fixed && block.inside === containingRoom)?.room;
  }
  return true;
}

export function move(level, state, direction) {
  if (typeof direction !== 'string' || !Object.hasOwn(directions, direction)) return state;

  const player = destination(level, state, state.player, direction);
  if (!player) return state;

  const block = blockAt(state, player.room, player.x, player.y);
  let blocks = state.blocks;
  if (block) {
    if (block.fixed || player.path.includes(block.id)) return state;

    const next = destination(level, state, player, direction);
    if (!next || blockAt(state, next.room, next.x, next.y)) return state;
    if (block.inside && !canPlaceFrame(state, block, next.room)) return state;

    blocks = state.blocks.map(item => item === block
      ? { ...item, room: next.room, x: next.x, y: next.y }
      : item);
  }

  return { player, blocks, moves: state.moves + 1 };
}

export function countGoals(level, state) {
  return level.goals.filter(goal => {
    const block = blockAt(state, goal.room, goal.x, goal.y);
    return block?.kind === goal.kind && !block.fixed;
  }).length;
}

export function isComplete(level, state) {
  return countGoals(level, state) === level.goals.length;
}

export function twoStarLimit(target) {
  return target + Math.max(4, Math.ceil(target / 4));
}

export function starsForMoves(target, moves) {
  if (!Number.isSafeInteger(target) || target < 1 || !Number.isSafeInteger(moves) || moves < 1) return 0;
  if (moves <= target) return 3;
  return moves <= twoStarLimit(target) ? 2 : 1;
}

export function restoreHistory(level, savedMoves) {
  const history = [{ direction: null, state: level.start }];
  if (!Array.isArray(savedMoves)) return history;

  for (const direction of savedMoves) {
    const previous = history.at(-1).state;
    if (isComplete(level, previous)) break;
    const state = move(level, previous, direction);
    if (state === previous) break;
    history.push({ direction, state });
  }

  return history;
}

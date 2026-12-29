import { createLevel, isComplete, move } from './engine.js';

const outside = (rows) => ({ name: '연습실', tone: 'stone', rows });
const inside = (rows) => ({ name: '라일락 방', tone: 'violet', rows });

export const lessons = [
  {
    id: 'push',
    title: '상자 밀기',
    hint: '나무 상자를 둥근 목표 칸에 올리세요.',
    root: 'outside',
    frames: {},
    rooms: {
      outside: outside([
        '#######',
        '#.....#',
        '#.@c.*#',
        '#.....#',
        '#######',
      ]),
    },
    guide: [
      { text: '빛나는 화살표를 따라 나무 상자를 밀어 보세요.' },
      { when: state => state.blocks[0].x > 3, text: '나무 상자를 둥근 목표까지 옮기세요.' },
    ],
  },
  {
    id: 'doors',
    title: '방 드나들기',
    hint: '밝은 문으로 들어가 안쪽의 상자를 바깥 목표로 가져오세요.',
    root: 'outside',
    frames: { A: { inside: 'inside', fixed: true } },
    rooms: {
      outside: outside([
        '#########',
        '#.......#',
        '#.@.A.*.#',
        '#.......#',
        '#########',
      ]),
      inside: inside([
        '#####',
        '#...#',
        '<.c.>',
        '#...#',
        '#####',
      ]),
    },
    guide: [
      { text: '방 상자의 왼쪽에 밝은 문이 있어요. 그쪽으로 걸어가세요.' },
      { when: state => state.player.room === 'inside', text: '방 안에서도 같은 방식으로 상자를 밀어요. 오른쪽 출구까지 보내세요.' },
      { when: state => state.blocks.some(block => block.kind === 'crate' && block.room === 'outside'), text: '플레이어도 밝은 출구를 통해 나가서 상자를 목표까지 밀어요.' },
    ],
  },
  {
    id: 'frames',
    title: '방 밀기',
    hint: '문이 없는 면에서 방을 밀어 사각 목표에 올리세요.',
    root: 'outside',
    frames: { A: { inside: 'inside' } },
    rooms: {
      outside: outside([
        '#######',
        '#.....#',
        '#.@A.+#',
        '#.....#',
        '#######',
      ]),
      inside: inside([
        '##^##',
        '#...#',
        '#...#',
        '#####',
      ]),
    },
    guide: [
      { text: '문은 방 상자의 위쪽에 있어요. 문이 없는 왼쪽에서 밀면 방 전체가 움직여요.' },
      { when: state => state.blocks[0].x > 3, text: '방 상자를 사각 목표까지 옮기세요.' },
    ],
  },
  {
    id: 'cargo',
    title: '화물 들여보내기',
    hint: '나무 상자를 라일락 방 안에 있는 목표까지 옮기세요.',
    root: 'outside',
    frames: { A: { inside: 'inside', fixed: true } },
    rooms: {
      outside: outside([
        '#########',
        '#.......#',
        '#.@c.A..#',
        '#.......#',
        '#########',
      ]),
      inside: inside([
        '#####',
        '#...#',
        '<..*#',
        '#...#',
        '#####',
      ]),
    },
    guide: [
      { text: '상자를 오른쪽으로 밀어 방 상자의 밝은 문에 넣으세요.' },
      { when: state => state.blocks.some(block => block.kind === 'crate' && block.room === 'inside'), text: '상자를 따라 방에 들어간 뒤 둥근 목표까지 밀어요.' },
    ],
  },
  {
    id: 'recursion',
    title: '같은 방으로 들어가기',
    hint: '∞ 문을 돌아 오른쪽 구역으로 들어가 상자를 목표에 올리세요.',
    root: 'outside',
    frames: { A: { inside: 'inside', fixed: true }, R: { inside: 'inside', fixed: true, loop: true } },
    rooms: {
      outside: outside([
        '#######',
        '#...#.#',
        '#.@A#.#',
        '#.....#',
        '#######',
      ]),
      inside: inside([
        '#########',
        '#...#...#',
        '<.R.#*.c>',
        '#...#...#',
        '#########',
      ]),
    },
    guide: [
      { text: '먼저 밝은 문으로 라일락 방에 들어가세요.' },
      { when: state => state.player.room === 'inside', text: '∞ 문 뒤로 돌아가 오른쪽 면에서 들어가 보세요. 같은 방의 반대편 문에 도착해요.' },
      { when: state => state.player.room === 'inside' && state.player.x > 4, text: '방이 한 겹 깊어졌어요. 상자를 왼쪽으로 밀어 마무리하세요.' },
    ],
  },
].map(createLevel);

export function tutorialDirection(level, start) {
  const key = ({ player, blocks }) => JSON.stringify([
    player,
    blocks.filter(block => !block.fixed).map(({ room, x, y }) => [room, x, y]),
  ]);
  const queue = [{ state: start, first: null }];
  const visited = new Set([key(start)]);
  const furthestLayer = Math.max(3, start.player.path.length + 2);

  for (let i = 0; i < queue.length && i < 4000; i += 1) {
    const { state, first } = queue[i];
    if (isComplete(level, state)) return first;
    for (const direction of ['east', 'west', 'south', 'north']) {
      const next = move(level, state, direction);
      if (next === state || next.player.path.length > furthestLayer) continue;
      const id = key(next);
      if (visited.has(id)) continue;
      visited.add(id);
      queue.push({ state: next, first: first ?? direction });
    }
  }
  return null;
}

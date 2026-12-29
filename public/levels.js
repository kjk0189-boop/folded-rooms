import { createLevel } from './engine.js';
import { challenges } from './challenges.js';

const workshop = (rows) => ({ name: '바깥 작업실', tone: 'stone', rows });
const lilac = (rows) => ({ name: '라일락 방', tone: 'violet', rows });
const mint = (rows) => ({ name: '민트 방', tone: 'mint', rows });
const amber = (rows) => ({ name: '호박색 방', tone: 'amber', rows });

const introduction = [
  {
    id: 'doorway',
    starTarget: 15,
    title: '문 너머',
    hint: '바깥쪽과 라일락 방 안에 목표가 하나씩 있어요.',
    root: 'workshop',
    frames: { A: { inside: 'lilac' } },
    rooms: {
      workshop: workshop([
        '#########',
        '#...#...#',
        '#......*#',
        '##....A.#',
        '#.@c....#',
        '#..#....#',
        '#########',
      ]),
      lilac: lilac([
        '#####',
        '#...#',
        '<.c*#',
        '#...#',
        '#####',
      ]),
    },
  },
  {
    id: 'moving-room',
    starTarget: 15,
    title: '움직이는 방',
    hint: '문이 없는 면에서 방을 밀어 사각 목표에 올려보세요.',
    root: 'workshop',
    frames: { A: { inside: 'lilac' } },
    rooms: {
      workshop: workshop([
        '#########',
        '#.......#',
        '#...#...#',
        '#.....+.#',
        '#.@A....#',
        '#.......#',
        '#########',
      ]),
      lilac: lilac([
        '##^##',
        '#...#',
        '#.c*#',
        '#...#',
        '#####',
      ]),
    },
  },
  {
    id: 'cargo',
    starTarget: 11,
    title: '방 안의 화물',
    hint: '나무 상자도 문을 통과해 방 안으로 들어갈 수 있어요.',
    root: 'workshop',
    frames: { A: { inside: 'mint' } },
    rooms: {
      workshop: workshop([
        '#########',
        '#.......#',
        '#.#...#.#',
        '#.....A.#',
        '#.@c....#',
        '#.#.....#',
        '#########',
      ]),
      mint: mint([
        '#####',
        '#...#',
        '<..*#',
        '#...#',
        '#####',
      ]),
    },
  },
  {
    id: 'two-doors',
    starTarget: 21,
    title: '두 겹의 출구',
    hint: '안쪽 방의 상자를 두 개의 출구를 거쳐 바깥으로 보내세요.',
    root: 'workshop',
    frames: { A: { inside: 'lilac' }, B: { inside: 'amber' } },
    rooms: {
      workshop: workshop([
        '#########',
        '#.......#',
        '#...#...#',
        '#.@.A.*.#',
        '#.......#',
        '#.......#',
        '#########',
      ]),
      lilac: lilac([
        '#######',
        '#...#.#',
        '<..B..>',
        '#.....#',
        '#######',
      ]),
      amber: amber([
        '#####',
        '#...#',
        '#.c.>',
        '#...#',
        '#####',
      ]),
    },
  },
  {
    id: 'room-in-room',
    starTarget: 13,
    title: '방을 품은 방',
    hint: '호박색 방을 민트 방 안으로 옮긴 뒤, 그 안의 목표도 채우세요.',
    root: 'workshop',
    frames: { A: { inside: 'mint' }, B: { inside: 'amber' } },
    rooms: {
      workshop: workshop([
        '#########',
        '#...#...#',
        '#.......#',
        '#.@.B.A.#',
        '#.......#',
        '#.......#',
        '#########',
      ]),
      mint: mint([
        '#######',
        '#.....#',
        '<....+#',
        '#.....#',
        '#######',
      ]),
      amber: amber([
        '##^##',
        '#...#',
        '#.c.#',
        '#.*.#',
        '#####',
      ]),
    },
  },
  {
    id: 'loop',
    starTarget: 13,
    title: '자기 안의 방',
    hint: '라일락 방 안의 연결문은 같은 방으로 이어져요. 상자도 그 문을 통과할 수 있어요.',
    root: 'workshop',
    frames: { A: { inside: 'lilac', fixed: true }, R: { inside: 'lilac', fixed: true, loop: true } },
    rooms: {
      workshop: workshop([
        '#########',
        '#.......#',
        '#......##',
        '#.@..A#.#',
        '#......##',
        '#.......#',
        '#########',
      ]),
      lilac: lilac([
        '###########',
        '#....#....#',
        '#....#....#',
        '<.Rc.#.*..>',
        '#....#....#',
        '#....#....#',
        '###########',
      ]),
    },
  },
].map(level => ({ ...level, chapter: 0 }));

const advanced = [...challenges].sort((a, b) => a.chapter - b.chapter || a.starTarget - b.starTarget);
export const levels = [...introduction, ...advanced].map(createLevel);
export const chapterNames = ['입문', '응용', '심화'];

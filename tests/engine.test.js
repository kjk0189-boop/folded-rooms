import assert from 'node:assert/strict';
import test from 'node:test';
import { blockById, countGoals, createLevel, isComplete, move, restoreHistory, starsForMoves, twoStarLimit } from '../public/engine.js';
import { levels } from '../public/levels.js';
import { lessons, tutorialDirection } from '../public/tutorial.js';

const shortcuts = { n: 'north', e: 'east', s: 'south', w: 'west' };
const directionsFor = (route) => [...route].map(key => shortcuts[key]);
const solutions = {
  doorway: 'eeeesennswwneee',
  'moving-room': 'eeesenennwsswse',
  cargo: 'eesenwneeee',
  'two-doors': 'eeeeeseenwwnwwseeeeee',
  'room-in-room': 'eeeeeeeenesss',
  loop: 'eeeeneeeswwww',
  'split-shelves': 'eeeeeneeeeneswseewwwswweeneeeeeesennnwnwwwsswswnnseseeeswsee',
  'freight-transfer': 'nennnneennnnwwsssssssswseeeesennnnwneeesennswwwswsswswwnnnnnwwwnneewnneesssssssswseeeesennnnwneeenneewsswse',
  'docking-order': 'esseesennwneeenessnwwwwnwwseeeeenesssenwnnwssseeewnwnwneee',
  'shared-passage': 'eseeennnwwnwwseeeeennwsssseennssswwwwwnwnneeenesswse',
  'deep-freight': 'eeeeeeneeeneeseeseenwwweeeeeseeneenwwseeeeeeeeneeneeswwwnwseswwwwwwwweeeeeseeneeswwnswwswnenwwwwnwseswwswnnseeneeeeeseeeennww',
  'hinged-cradle': 'nneeenesssseswwswwwneeeeenwwsenesnessswse',
  'mirror-dock': 'eeeeseeenwwwswnneseeessswnnenww',
  'closed-cycle': 'eeeeneneeswnwswseeesenwneeeeneseswwwwnnwwssewseenn',
};

for (const level of levels) {
  test(`original stage has a valid solution: ${level.title}`, () => {
    const route = directionsFor(solutions[level.id]);
    const history = restoreHistory(level, route);
    assert.equal(history.length, route.length + 1);
    assert.equal(history.at(-1).state.moves, route.length);
    assert.ok(isComplete(level, history.at(-1).state));
    assert.equal(countGoals(level, level.start), 0);
    assert.ok(route.length <= level.starTarget);
  });
}

test('three rating tiers include their move limits and preserve unrated attempts', () => {
  assert.equal(twoStarLimit(11), 15);
  assert.equal(twoStarLimit(60), 75);
  assert.equal(starsForMoves(60), 0);
  assert.equal(starsForMoves(60, 60), 3);
  assert.equal(starsForMoves(60, 61), 2);
  assert.equal(starsForMoves(60, 75), 2);
  assert.equal(starsForMoves(60, 76), 1);
});

for (const lesson of lessons) {
  test(`guided moves finish the tutorial: ${lesson.title}`, () => {
    let state = lesson.start;
    for (let count = 0; count < 20 && !isComplete(lesson, state); count += 1) {
      const recommendation = tutorialDirection(lesson, state);
      assert.ok(recommendation);
      const next = move(lesson, state, recommendation);
      assert.notStrictEqual(next, state);
      state = next;
    }
    assert.ok(isComplete(lesson, state));
    assert.equal(tutorialDirection(lesson, state), null);
  });
}

test('tutorial movement guides a player who takes a detour', () => {
  const lesson = lessons[0];
  const detour = move(lesson, lesson.start, 'north');
  assert.notStrictEqual(detour, lesson.start);
  assert.ok(tutorialDirection(lesson, detour));
});

test('pushing two adjacent crates cannot change the board', () => {
  const level = createLevel({
    id: 'blocked-push',
    root: 'hall',
    frames: {},
    rooms: { hall: { rows: ['#######', '#@cc**#', '#######'] } },
  });
  assert.strictEqual(move(level, level.start, 'east'), level.start);
});

test('exiting a relocated room uses its new outer position', () => {
  const level = levels.find(item => item.id === 'moving-room');
  const history = restoreHistory(level, directionsFor('eeesenennwss'));
  const inside = history.at(-1).state;
  const frame = blockById(inside, inside.player.path.at(-1));
  assert.deepEqual([frame.room, frame.x, frame.y], ['workshop', 6, 3]);
  assert.deepEqual([inside.player.room, inside.player.x, inside.player.y], ['lilac', 2, 1]);

  const threshold = move(level, inside, 'north');
  const outside = move(level, threshold, 'north');
  assert.deepEqual(outside.player, { room: 'workshop', x: 6, y: 2, path: [] });
});

test('entering a room after moving it into another room preserves both exit contexts', () => {
  const level = levels.find(item => item.id === 'room-in-room');
  const inside = restoreHistory(level, directionsFor('eeeeeeeene' + 's')).at(-1).state;
  const [outer, inner] = inside.player.path.map(id => blockById(inside, id));
  assert.equal(outer.room, 'workshop');
  assert.equal(inner.room, 'mint');
  assert.equal(inside.player.room, 'amber');

  const threshold = move(level, inside, 'north');
  const outside = move(level, threshold, 'north');
  assert.equal(outside.player.room, 'mint');
  assert.deepEqual(outside.player.path, [outer.id]);
});

test('a recursive doorway shares its room contents and tracks the traversed exit', () => {
  const level = levels.find(item => item.id === 'loop');
  const history = restoreHistory(level, directionsFor('eeeeneeesw'));
  const before = history.at(-2).state;
  const pushed = history.at(-1).state;
  assert.equal(before.player.room, 'lilac');
  assert.equal(before.player.path.length, 1);
  assert.equal(pushed.blocks.find(block => block.kind === 'crate').x, 10);

  const entered = move(level, pushed, 'west');
  assert.deepEqual([entered.player.room, entered.player.x, entered.player.path.length], ['lilac', 10, 2]);
  assert.equal(entered.blocks.find(block => block.kind === 'crate').x, 9);

  const exited = move(level, entered, 'east');
  assert.deepEqual(exited.player, { room: 'lilac', x: 3, y: 3, path: before.player.path });
  assert.deepEqual(pushed.player.path, before.player.path);
});

test('repeatedly entering the same doorway adds a layer each time', () => {
  const level = levels.find(item => item.id === 'loop');
  const route = directionsFor('eee' + 'ee'.repeat(24));
  const deep = restoreHistory(level, route).at(-1).state;
  assert.deepEqual([deep.player.room, deep.player.x, deep.player.path.length], ['lilac', 0, 25]);

  const exit = move(level, deep, 'west');
  assert.deepEqual([exit.player.room, exit.player.x, exit.player.path.length], ['lilac', 1, 24]);
  assert.deepEqual(exit.blocks, level.start.blocks);
});

test('replaying a saved attempt stops at invalid input and at completion', () => {
  const level = levels[0];
  const route = directionsFor(solutions.doorway);
  assert.equal(restoreHistory(level, ['east', { toString: null }, 'east']).length, 2);
  assert.equal(restoreHistory(level, [...route, 'west']).length, route.length + 1);
});

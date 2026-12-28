import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { Locomotion } from '../src/sim/Locomotion.ts';
import { accumulateSeparation } from '../src/sim/move/Separation.ts';

const dt = 1 / 120;

function setup(ids, spacing) {
  const loco = new Locomotion();
  for (const id of ids) loco.create({ id, team: id % 2, pos: new Vector3(id * spacing, 0, 0) });
  return loco;
}

for (const spacing of [0.9, 0]) {
  test(`soft corrections follow the player at ${spacing} m separation`, () => {
    const { players } = setup([1, 2], spacing);
    if (spacing) {
      players[0].cmd.x = 1;
      players[1].cmd.x = -1;
    }
    function offsets(list) {
      const x = new Float64Array(2), z = new Float64Array(2);
      assert.equal(accumulateSeparation(list, dt, x, z), 1);
      assert.ok(Math.hypot(x[0], z[0]) > 0);
      return list.map((p, i) => [p.id, x[i], z[i]]);
    }
    assert.deepEqual(offsets(players), offsets([...players].reverse()).reverse());
  });
}

function contact(ids, spacing) {
  const loco = setup(ids, spacing);
  loco.separate = false;
  loco.resolveCollisions(dt);
  assert.deepEqual(loco.players.map(p => p.id), ids);
  return ids.map(id => loco.get(id).pos.toArray());
}

test('overlapping contacts resolve in stable order without reordering the roster', () => {
  const forward = contact([1, 2, 3], 0.45);
  assert.ok(forward[0][0] < 0.45);
  assert.deepEqual(forward, contact([3, 2, 1], 0.45).reverse());
});

test('coincident hard contacts stay within one body diameter', () => {
  const [a, b] = contact([1, 2], 0);
  const gap = Math.hypot(a[0] - b[0], a[2] - b[2]);
  assert.ok(gap > 0 && gap <= 0.64, String(gap));
});

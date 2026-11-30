import assert from 'node:assert/strict';
import test from 'node:test';
import { ModeEngine } from '../src/game/modes/mode-engine.ts';

test('last stand opens fog at 50 seconds and simultaneous knockouts award no star', () => {
  const engine = new ModeEngine('last_stand', 2, 1);
  engine.step(49);
  assert.equal(engine.snapshot().fogLeft, 1);
  engine.step(1);
  assert.equal(engine.snapshot().fogLeft, 0);
  engine.onObjectiveEvent({ kind: 'ring_out', round: 1, id: 'a', slot: 0 });
  engine.onObjectiveEvent({ kind: 'ring_out', round: 1, id: 'b', slot: 1 });
  engine.step(1 / 60);
  assert.deepEqual(engine.snapshot().scores, [0, 0]);
  assert.equal(engine.snapshot().phase, 'round_end');
});

test('team score overtime accepts the first scoring event and ignores stale events', () => {
  const engine = new ModeEngine('team_score', 2, 1, 5);
  engine.step(180);
  assert.equal(engine.snapshot().phase, 'overtime');
  assert.equal(engine.onObjectiveEvent({ kind: 'goal', id: 'old', round: 0, team: 0, points: 5 }), false);
  assert.equal(engine.onObjectiveEvent({ kind: 'goal', id: 'first', round: 1, team: 1, points: 1 }), true);
  assert.equal(engine.snapshot().winner, 1);
});

test('heist accepts only extraction and deduplicates a loot id in each round', () => {
  const engine = new ModeEngine('heist_rush', 2, 1);
  const event = { kind: 'extract', id: 'loot-12', round: 1, team: 0, points: 40 } as const;
  assert.equal(engine.onObjectiveEvent(event), true);
  assert.equal(engine.onObjectiveEvent(event), false);
  engine.step(90);
  engine.step(3);
  assert.equal(engine.snapshot().round, 2);
  assert.deepEqual(engine.snapshot().scores, [40, 0]);
});

test('chaos eliminates one team per round and rotates mutators deterministically', () => {
  const engine = new ModeEngine('chaos_lab', 4, 2);
  const other = new ModeEngine('chaos_lab', 4, 2);
  assert.deepEqual(other.snapshot().mutators, engine.snapshot().mutators);
  for (let round = 1; round <= 3; round++) {
    engine.step(90);
    if (round < 3) engine.step(3);
  }
  assert.equal(engine.snapshot().eliminatedTeams.length, 2);
  assert.equal(engine.snapshot().phase, 'match_end');
  assert.ok(!engine.snapshot().eliminatedTeams.includes(engine.snapshot().winner!));
});

test('untied team score ends at 180 seconds and scoreless overtime ends in a draw', () => {
  const scored = new ModeEngine('team_score', 2, 1);
  scored.onObjectiveEvent({ kind: 'goal', id: 'goal', round: 1, team: 1, points: 25 });
  scored.step(180);
  assert.equal(scored.snapshot().winner, 1);
  const tied = new ModeEngine('team_score', 2, 1);
  tied.step(180);
  tied.step(30);
  assert.equal(tied.snapshot().winner, -1);
});

test('heist scores persist across three rounds and stale loot cannot score', () => {
  const engine = new ModeEngine('heist_rush', 2, 1);
  for (let round = 1; round <= 3; round++) {
    assert.equal(engine.onObjectiveEvent({ kind: 'extract', id: 'a', round: round - 1, team: 1, points: 40 }), false);
    assert.equal(engine.onObjectiveEvent({ kind: 'extract', id: 'a', round, team: 0, points: 10 }), true);
    engine.step(90);
    if (round < 3) engine.step(3);
  }
  assert.deepEqual(engine.snapshot().scores, [30, 0]);
  assert.equal(engine.snapshot().winner, 0);
});

// Full playthroughs. The driver only supplies left, right, jump, and wait.
// Targets are in tile coordinates and apply to ordinary game frames.
import test from 'node:test'
import assert from 'node:assert/strict'
import { rowY } from '../public/levels.js'
import { levels } from './first-levels.js'
import { begin, advance, actorHeight, actorRadius, finishDuration, plateRise } from '../public/physics.js'

for (const level of levels)
  test('two-player solution ' + level.id + ' · ' + level.name, () => {
    const state = begin(level)
    function tick(role, keys) {
      advance(level, state, role ? [0, keys] : [keys, 0])
      for (const actor of state.players) {
        const overlap = level.floors.find(
          (floor) =>
            actor.left + actorRadius > floor.left + 0.01 &&
            actor.left - actorRadius < floor.left + floor.width - 0.01 &&
            actor.top > floor.top + 0.01 &&
            actor.top - actorHeight < floor.top + floor.depth - 0.01,
        )
        if (overlap) throw Error('inside stone at ' + position(actor) + ' ' + JSON.stringify(overlap))
      }
      if (state.dead >= 0) throw Error('lost ' + position(state.players[state.dead]))
    }
    const position = (actor) =>
      (actor.left / 50).toFixed(2) + ' at row ' + ((642 - actor.top) / 79).toFixed(2)
    function go(role, point, hop = false) {
      const actor = state.players[role]
      const target = point * 50
      let last = actor.left
      for (let duration = 0; duration < 1000; duration++) {
        if (state.rank || state.finishedAt) return
        const distance = target - actor.left
        const dir = Math.sign(distance)
        const braking =
          actor.horizontal * dir > 0 ? Math.abs(actor.horizontal) ** 2 / (actor.grounded ? 0.76 : 0.42) : 0
        const walking = Math.abs(distance) > braking + 2.5
        let keys = walking ? (dir > 0 ? 2 : 1) : 0
        if (
          !actor.grounded &&
          actor.velocity > 0 &&
          level.pools.some(
            (pool) =>
              pool.top - 41 > actor.top &&
              pool.top - 41 < actor.top + 50 &&
              pool.width > 225 &&
              Math.abs(actor.left - pool.left - pool.width / 2) < 45,
          )
        )
          keys = 0
        if (actor.grounded) {
          if (
            !hop &&
            ((Math.abs(distance) < 3 && Math.abs(actor.horizontal) < 1.8) ||
              (Math.abs(distance) < 8 &&
                state.crates.some(
                  (crate) =>
                    actor.top === crate.top &&
                    Math.abs(crate.limit - crate.left) < 10 &&
                    Math.abs(actor.left - crate.left) < 42,
                )))
          )
            return
          const danger = level.pools.find(
            (pool) =>
              pool.role !== role &&
              actor.top === pool.top &&
              (dir > 0 ? pool.left - actor.left : actor.left - pool.left - pool.width) >= 0 &&
              (dir > 0 ? pool.left - actor.left : actor.left - pool.left - pool.width) < 27,
          )
          const rock = level.pools.find(
            (pool) =>
              actor.top === pool.top - 41 &&
              Math.abs(actor.left - pool.left - pool.width / 2) < 64 &&
              (actor.left - pool.left - pool.width / 2) * dir > (actor.top < 160 ? 48 : 44),
          )
          const stuck =
            walking &&
            last === actor.left &&
            duration > 1 &&
            !level.pools.some((pool) => actor.top === pool.top - 41)
          if (hop || rock || danger || stuck) keys |= 4
          hop = false
        }
        last = actor.left
        tick(role, keys)
      }
      throw Error(
        'blocked ' + role + ' at ' + position(actor) + ' aiming for ' + point + ' pads ' + state.active,
      )
    }
    function exits() {
      level.exits.forEach((door, role) => go(role, door.left / 50))
    }
    function rise(role, base, from, to, landing, lift) {
      go(role, from)
      if (lift) {
        while (!state.finishedAt && state.ticks % 240 !== 220) tick(role, 0)
        go(role, to)
        for (let frame = 0; frame < 285 && state.players[role].top > base - 105; frame++) tick(role, 0)
      } else go(role, to, true)
      go(role, landing, true)
    }
    function fold() {
      const floors = level.floors
        .filter((floor) => floor.width > 550)
        .sort((first, second) => second.top - first.top)
      for (const [index, floor] of floors.entries()) {
        const { top } = floor
        if (level.id === 26 && index === 2) {
          go(0, 12)
          go(0, 12, true)
        }
        const lever = level.pads.find((pad) => pad.top === top && pad.lever)
        const pad = level.pads.find((pad) => pad.top === top && !pad.lever)
        if (pad && lever) {
          go(0, pad.left / 50)
          go(1, lever.left / 50)
        } else if (lever) go(0, lever.left / 50)
        if (pad && !lever) {
          const crate = level.crates.find((item) => item.top === top)
          const dir = Math.sign(crate.limit - crate.left)
          go(0, crate.left / 50 - dir * 1.35)
          go(0, (crate.limit - dir * 38) / 50)
          go(0, pad.left / 50 + dir * 1.1, true)
          go(1, pad.left / 50 - dir * 1.25)
          go(1, pad.left / 50 + dir * 1.25, true)
        }
        if (level.id === 31 && index === 3) {
          go(0, 14)
          go(1, 14)
        }
        if (!floors[index + 1]) {
          exits()
          break
        }
        const elevator = level.lifts.find((lift) => lift.top === top)
        const step = elevator || level.floors.find((rock) => rock.top === top - 79)
        const dir = step.left > 600 ? 1 : -1
        const edge = dir > 0 ? step.left : step.left + step.width
        const entry = edge / 50
        for (const role of [0, 1]) {
          rise(
            role,
            top,
            entry - dir * 0.4,
            entry + dir * (elevator ? 0.45 : 1.25),
            entry - dir * (elevator ? 1.1 : 1.55),
            elevator,
          )
          const landing = state.players[role]
          const riseOnPlate = level.pads.reduce(
            (height, pad, i) =>
              pad.lever || pad.top !== top - 158
                ? height
                : Math.max(height, plateRise(landing.left - pad.left, state.switches[i])),
            0,
          )
          assert.equal(landing.top, top - 158 - riseOnPlate, 'missed step ' + position(landing))
        }
      }
    }
    function parallel() {
      const same = level.spawns[1].left === 50
      const far = (point) => (same ? point : 24 - point)
      if (level.id === 6) {
        go(0, 7.35)
        go(1, far(7.35))
      }
      if (level.id === 25) {
        go(0, 7.2)
        go(1, far(6.5))
        go(0, 12.1)
        go(1, far(12.2))
        go(0, 17.4)
        go(1, far(17.4))
      }
      if (level.id === 8) {
        go(0, 8)
        go(1, far(8))
      }
      if (level.id === 13) {
        go(0, 6.24)
        go(1, far(5.75))
        go(1, far(9.24))
      }
      if (level.id === 18) {
        go(0, 10)
        go(1, 14)
      }
      if (level.id === 27) {
        go(1, far(6.24))
        go(1, far(8.3), true)
        go(0, 12)
      }
      exits()
    }
    function pair(action) {
      for (const role of [0, 1]) action(role, (point) => (role ? 24 - point : point))
    }
    function outside(role, side) {
      go(role, side(3.42))
      go(role, side(1.9), true)
      go(role, side(4.5), true)
    }
    function inside(role, side) {
      go(role, side(9.1))
      go(role, side(10.45), true)
      go(role, side(8), true)
    }
    switch (level.id) {
      case 7:
        pair((role, side) => {
          outside(role, side)
          go(role, side(6))
        })
        go(0, 8)
        go(0, 12, true)
        exits()
        break
      case 11:
        go(0, 5)
        go(1, 15)
        pair((role, side) => {
          outside(role, side)
          inside(role, side)
          outside(role, side)
        })
        go(0, 6)
        go(1, 18)
        exits()
        break
      case 16:
        // Land in front of the tip of the handle, push it over and climb on across it.
        pair((role, side) => {
          rise(role, rowY(0), side(3.5), side(2), side(3.25), true)
          go(role, side(4))
        })
        pair(inside)
        exits()
        break
      case 22:
        go(0, 12)
        go(0, 8, true)
        pair((role, side) => {
          outside(role, side)
          // Come down between the poison and the handle. A longer jump would clear the lever as well.
          go(role, side(7.1))
          go(role, side(8.9))
        })
        pair((role, side) => rise(role, rowY(2), side(10), 12, side(9.4), true))
        exits()
        break
      case 29:
      case 32:
        if (level.id === 32) {
          go(0, 5.24)
          go(1, 18.76)
          // The boxes can now be pushed past the plates. Leave both on their switches.
          go(0, 7.2, true)
          go(1, 16.8, true)
        } else {
          go(0, 3)
          go(1, 21)
        }
        pair((role, side) => {
          rise(role, rowY(0), side(10), 12, side(9.65), true)
          go(role, side(3.44))
        })
        pair(outside)
        if (level.id === 29) {
          pair((role, side) => go(role, side(5.7)))
          pair((role, side) => {
            // Walking off the tip would end in the pool behind it, so jump from the upper end.
            go(role, side(6.1))
            go(role, side(9.1), true)
            inside(role, side)
            go(role, side(5))
          })
        } else {
          pair((role, side) => {
            go(role, side(7.6))
            go(role, side(9), true)
            go(role, side(12), true)
          })
        }
        exits()
        break
      default:
        if (level.spawns[0].top !== level.spawns[1].top) parallel()
        else fold()
    }
    // Both let go of the keys and come to a stand at their doors.
    for (let frame = 0; !state.finishedAt && frame < 30; frame++) tick(0, 0)
    for (let frame = 0; state.finishedAt && !state.rank && frame < finishDuration; frame++) tick(0, 0)
    assert.ok(state.rank, 'unfinished ' + state.players.map(position) + ' gems ' + state.found)
  })

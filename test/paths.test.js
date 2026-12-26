// Full playthroughs. The driver only supplies left, right, jump, and wait.
// Targets are in tile coordinates and apply to ordinary game frames.
import test from 'node:test'
import assert from 'node:assert/strict'
import { levels, rowY } from '../public/levels.js'
import { begin, advance } from '../public/physics.js'

for (const level of levels)
  test('two-player solution ' + level.id + ' · ' + level.name, () => {
    const state = begin(level)
    function tick(role, keys) {
      advance(level, state, role ? [0, keys] : [keys, 0])
      if (state.dead >= 0) throw Error('lost ' + position(state.players[state.dead]))
    }
    const position = (actor) =>
      (actor.left / 50).toFixed(2) + ' at row ' + ((642 - actor.top) / 79).toFixed(2)
    function go(role, point, hop = false) {
      const actor = state.players[role]
      const target = point * 50
      let last = actor.left
      for (let duration = 0; duration < 600; duration++) {
        if (state.rank) return
        const distance = target - actor.left
        const dir = Math.sign(distance)
        const walking = Math.abs(distance) > 2.4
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
          if (!walking && !hop) return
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
              (actor.left - pool.left - pool.width / 2) * dir > (actor.top < 160 ? 48 : 16),
          )
          const stuck =
            last === actor.left && duration > 1 && !level.pools.some((pool) => actor.top === pool.top - 41)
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
        while (state.ticks % 240 !== 220) tick(role, 0)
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
            entry + dir * (elevator ? 0.75 : 1.25),
            entry - dir * 0.25,
            elevator,
          )
          assert.equal(state.players[role].top, top - 158, 'missed step ' + position(state.players[role]))
        }
      }
    }
    function parallel() {
      const same = level.spawns[1].left === 50
      const far = (point) => (same ? point : 24 - point)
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
    switch (level.id) {
      case 7:
        go(0, 2, true)
        go(0, 6, true)
        go(1, 22, true)
        go(1, 18, true)
        go(0, 8.5)
        go(0, 12, true)
        go(0, 6)
        exits()
        break
      case 11:
        go(0, 5)
        go(1, 15)
        go(1, 22)
        go(0, 1)
        for (const role of [0, 1]) {
          const side = (point) => (role ? 24 - point : point)
          go(role, side(2), true)
          go(role, side(4), true)
          go(role, side(8.5))
          go(role, side(10), true)
          go(role, side(6), true)
          go(role, side(6), true)
          go(role, side(8), true)
        }
        exits()
        break
      case 16:
        for (const role of [0, 1]) {
          const side = (point) => (role ? 24 - point : point)
          rise(role, rowY(0), side(3.5), side(2), side(2), true)
          go(role, side(8.5))
          go(role, side(9), true)
          go(role, side(12), true)
        }
        exits()
        break
      case 22:
        go(0, 12)
        go(0, 7.8, true)
        go(0, 2)
        go(0, 2, true)
        if (state.players[0].top === rowY(1)) go(0, 2, true)
        go(0, 8)
        go(1, 21)
        go(1, 22, true)
        go(1, 22, true)
        go(1, 16)
        for (const role of [0, 1]) rise(role, rowY(2), role ? 14 : 10, 12, role ? 14 : 10, true)
        exits()
        break
      case 29:
      case 32:
        if (level.id === 32) {
          go(0, 5.24)
          go(1, 18.76)
        } else {
          go(0, 3)
          go(1, 21)
        }
        for (const role of [0, 1]) {
          const side = (point) => (role ? 24 - point : point)
          rise(role, rowY(0), side(10), side(12), side(10), true)
          go(role, side(2))
        }
        for (const role of [0, 1]) {
          const side = (point) => (role ? 24 - point : point)
          go(role, side(2), true)
          go(role, side(2), true)
          if (level.id === 29) go(role, side(4))
        }
        for (const role of [0, 1]) {
          const side = (point) => (role ? 24 - point : point)
          go(role, side(9.25))
          if (state.players[role].top === rowY(4)) go(role, side(9.3), true)
          go(role, side(12), true)
        }
        exits()
        break
      default:
        if (level.spawns[0].top !== level.spawns[1].top) parallel()
        else fold()
    }
    assert.ok(state.rank, 'unfinished ' + state.players.map(position) + ' gems ' + state.found)
  })

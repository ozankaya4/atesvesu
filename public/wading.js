// Where crates, and whoever is on top of them, are drawn. For the game a pool is as flat as the stone around it, so
// that nothing gets stuck there. In the picture a crate tips over the rim, sinks to the bottom and climbs out again,
// as the players do, and it takes along whatever it carries.
import { poolDepth } from './physics.js'
import { actorHeight, actorRadius, ballRadius, basketTop, deckAt, poolsAt } from './machines.js'

export const crateHalf = 23
const crateHeight = 46
const sceneWidth = 1200
const between = (value, low, high) => Math.max(low, Math.min(high, value))
const smooth = (value) => between(value, 0, 1) ** 2 * (3 - 2 * between(value, 0, 1))

// A crate whose middle is `inside` a pool by this much, seen from the rim it has come over. It hangs on the rim with
// its front corner on the bottom, until its rear corner slips off.
const tipping = 10
function overRim(inside) {
  if (inside <= 0) return { fall: 0, tilt: 0 }
  let angle = poolDepth / (inside + crateHalf)
  for (let round = 0; round < 4; round++) {
    const miss = inside * Math.tan(angle) + crateHalf * Math.sin(angle) - poolDepth
    angle -= miss / (inside / Math.cos(angle) ** 2 + crateHalf * Math.cos(angle))
  }
  angle *= smooth(inside / tipping)
  const off = smooth((inside - 22) / 6)
  const hanging = Math.min(poolDepth, inside * Math.tan(angle))
  return { fall: hanging + (poolDepth - hanging) * off, tilt: angle * (1 - off) }
}
const flat = { fall: poolDepth, tilt: 0 }
// Where stone goes up at the end of a pool, or the next pool begins, there is no rim to climb.
function hasRim(level, pools, pool, side) {
  const edge = side < 0 ? pool.left : pool.left + pool.width
  if (edge <= 0 || edge >= sceneWidth) return false
  const beyond = edge + 6 * side
  const holds = ({ left, width }) => beyond > left && beyond < left + width
  return !(
    level.floors.some(
      (floor) => holds(floor) && floor.top < pool.top - 6 && floor.top + floor.depth > pool.top - 6,
    ) || pools.some((other) => other !== pool && Math.abs(other.top - pool.top) < 1 && holds(other))
  )
}
export function inPool(level, pools, pool, left) {
  const inside = [left - pool.left, pool.left + pool.width - left]
  if (Math.min(...inside) <= 0) return { fall: 0, tilt: 0 }
  const [one, other] = [-1, 1].map((side, index) =>
    hasRim(level, pools, pool, side) ? overRim(inside[index]) : flat,
  )
  // A crate finds no room between the ends of a very narrow pool.
  const room = smooth((pool.width - 2 * crateHalf) / 12)
  return { fall: Math.min(one.fall, other.fall) * room, tilt: (one.tilt - other.tilt) * room }
}
// The pool that a crate has gone into, or -1.
export const crateIn = (pools, { left, top, rise, grounded }) =>
  grounded
    ? pools.findIndex(
        (pool) =>
          Math.abs(top - rise - pool.top) < 2 && left > pool.left + 5 && left < pool.left + pool.width - 5,
      )
    : -1

// Online a crate and its rider are corrected one by one, so they may be a little apart.
const slack = 5
// Whatever flies this high above a pool or a crate is drawn where it is. On the way down it comes closer bit by bit.
const plunge = 40
const approachTo = 60
// A basket or a platform that comes down to a pool keeps what it carries out of it.
function onDeck(level, state, { left, feet }) {
  const holds = (deck) =>
    Math.abs(deck.top - feet) < slack && left >= deck.left && left <= deck.left + deck.width
  return (
    (level.pulleys || []).some((pulley, index) =>
      pulley.centers.some((middle, side) => {
        const top = basketTop(pulley, side, state.pulleys[index].travel)
        return holds({ left: middle - pulley.width / 2, top, width: pulley.width })
      }),
    ) ||
    (level.platforms || []).some(
      (shaft, index) =>
        shaft.pool === undefined &&
        holds({ ...deckAt(shaft, state.platforms[index].offset), width: shaft.width }),
    )
  )
}
function sinking(level, state, pools, body) {
  let most = { fall: 0, tilt: 0 }
  if (body.grounded && onDeck(level, state, body)) return most
  for (const pool of pools) {
    const above = pool.top - body.feet
    if (body.grounded ? Math.abs(above) > slack : above < -slack || above > plunge) continue
    const share = body.grounded ? 1 : 1 - Math.max(0, above) / plunge
    const { fall, tilt } = inPool(level, pools, pool, body.left)
    if (fall * share > most.fall) most = { fall: fall * share, tilt: tilt * share }
  }
  // On the slope that leads into a pool a crate is tilted already.
  const same = Math.max(0, body.angle * Math.sign(most.tilt))
  return { fall: most.fall, tilt: Math.sign(most.tilt) * Math.max(0, Math.abs(most.tilt) - same) }
}
// How far the top of a sunken crate lies below its place, `across` from its middle, and how far a leaning crate moves
// its top to one side.
export const topOf = ({ fall, tilt }, across) =>
  fall + crateHeight * (1 - Math.cos(tilt)) + between(across, -crateHalf, crateHalf) * Math.sin(tilt)
export const topAside = ({ tilt }) => crateHeight * Math.sin(tilt)

function carried(level, state, bodies, body) {
  const beneath = bodies.filter(
    (other) => other !== body && other.drawn && (other.kind === 'crates' || body.kind === 'crates'),
  )
  const across = (other) => body.left - other.left
  const above = (other) => other.feet - other.tall - body.feet
  const drop = (other) => other.depth + topOf(other.drawn, across(other))
  const aside = ({ kind, drawn }) => drawn.shift + (kind === 'crates' ? topAside(drawn) : 0)
  if (body.grounded) {
    const stone = (reach) =>
      level.floors.some(
        ({ left, top, width }) =>
          Math.abs(top - body.feet) < 0.5 && body.left + reach >= left && body.left - reach <= left + width,
      )
    if (stone(0)) return null
    const near = beneath.filter(
      (other) =>
        Math.abs(above(other)) < slack &&
        Math.abs(across(other)) < body.reach + slack &&
        !(Math.abs(across(other)) > crateHalf && stone(actorRadius)),
    )
    // Whoever only stands beside it is a little lower. Of two that carry it the higher one counts.
    const highest = Math.min(...near.map((other) => Math.abs(above(other))))
    const [support] = near
      .filter((other) => Math.abs(above(other)) < highest + 0.5)
      .sort((one, other) => drop(one) - drop(other))
    if (support)
      return { on: support.name, fall: drop(support), tilt: support.drawn.tilt, shift: aside(support) }
    // On a slow line someone who has just landed may still be farther above the crate than that.
    if (stone(actorRadius) || onDeck(level, state, body)) return null
  }
  let most = null
  for (const other of beneath) {
    if (other.kind !== 'crates') continue
    const height = above(other)
    const near = height < 0 ? 1 + height / 12 : 1 - height / approachTo
    const over = 1 - Math.max(0, Math.abs(across(other)) - body.reach + actorRadius) / 20
    const share = Math.max(0, near) * Math.max(0, over)
    const fall = drop(other) * share
    // Nobody leans or moves aside before he touches it.
    if (share && Math.abs(fall) > Math.abs(most?.fall || 0)) most = { on: 'air', fall, tilt: 0, shift: 0 }
  }
  return most
}

// Returns the function that tells for every crate, player and ball how far below its place and to the right of it it is
// drawn, and how much it leans. It remembers the last picture: who steps from a sunken crate to the stone does not leap.
const settling = 14
export function waders() {
  let before = new Map()
  let last = 0
  return (level, state, time) => {
    const passed = time - last
    // The editor paints everything at the time 0.
    const goesOn = time > 0 && passed >= 0 && passed < 0.25
    last = time
    const pools = poolsAt(level, state)
    const bodies = [
      ...state.crates.map((box) => ({ box, tall: crateHeight, reach: 2 * crateHalf, depth: 0 })),
      ...state.players.map((box) => ({ box, tall: actorHeight, reach: 34, depth: box.depth || 0 })),
      ...(state.balls || []).map((box) => ({ box, tall: 2 * ballRadius, reach: crateHalf, depth: 0 })),
    ].map(({ box, ...body }, index) => {
      const order = index - state.crates.length
      const kind = order < 0 ? 'crates' : order < state.players.length ? 'players' : 'balls'
      const feet = box.top - (box.rise || 0)
      return {
        ...body,
        kind,
        name: index,
        left: box.left,
        feet,
        angle: box.angle || 0,
        grounded: box.grounded,
      }
    })
    const now = new Map()
    // From the bottom upwards, so that everyone finds his support in its place.
    for (const body of bodies.toSorted((one, other) => other.feet - one.feet)) {
      const alone = body.kind === 'crates' ? sinking(level, state, pools, body) : { fall: 0, tilt: 0 }
      const ride = carried(level, state, bodies, body)
      const goal =
        ride && (body.grounded || Math.abs(ride.fall) > alone.fall)
          ? ride
          : { on: 'stone', shift: 0, ...alone }
      const old = goesOn && before.get(body.name)
      const slip = { fall: 0, tilt: 0, shift: 0 }
      if (old && Math.hypot(old.left - body.left, old.feet - body.feet) < 60) {
        const fade = Math.exp(-passed * settling)
        for (const key in slip)
          slip[key] = (old.slip[key] + (old.on === goal.on ? 0 : old.goal[key] - goal[key])) * fade
        // In the air nobody comes to rest or turns back because of this.
        if (!body.grounded) {
          const fell = old.goal.fall + old.slip.fall
          const moved = body.feet - old.feet
          const [low, high] = [fell - moved / 2, fell + 2 * moved].sort((one, other) => one - other)
          slip.fall = between(goal.fall + slip.fall, low, high) - goal.fall
        }
      }
      body.drawn = {
        fall: goal.fall + slip.fall,
        tilt: goal.tilt + slip.tilt,
        shift: goal.shift + slip.shift,
      }
      now.set(body.name, { left: body.left, feet: body.feet, on: goal.on, goal, slip })
    }
    before = now
    const of = (kind) => bodies.filter((body) => body.kind === kind).map(({ drawn }) => drawn)
    return { crates: of('crates'), players: of('players'), balls: of('balls') }
  }
}

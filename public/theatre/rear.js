import { limb } from '../puppet/puppet.js'
import * as fire from '../puppet/fire.js'
import * as water from '../puppet/water.js'

// The two dragons on their hind legs, like the beasts of a coat of arms, with both paws under something
// that they hold up. All of it is measured in the units of a puppet, from the ground below the hips.
const { cos, sin, max, min } = Math
// How high they hold it.
export const reach = 59
// How far each hide is turned back from the rest pose: the rump around the hip, the chest around the waist,
// the head around the neck, and the pieces of the tail one after the other. Then how far the head is moved,
// and the paws: how far ahead of the hips, and how far ahead of the near shoulder their arm begins.
const cast = [
  {
    ...fire,
    trunk: [-1.02, -0.3],
    neck: 1.06,
    head: [-3, -0.4],
    tail: { tail: 0.95, flame: 0.1 },
    follows: [],
    paws: { near: [9.6, 0], far: [14.8, 3] },
  },
  {
    ...water,
    trunk: [-0.92, -0.02],
    neck: 0.72,
    head: [-0.6, 3.4],
    tail: { tail: 0.86, bend: -0.12, rise: -0.1, fin: 0 },
    follows: ['mane'],
    paws: { near: [9.6, 0], far: [14.8, 2.4] },
  },
]
const carry = ({ pin, left, top, turn }, [across, down]) => {
  const [aside, along] = [across - pin[0], down - pin[1]]
  return [left + aside * cos(turn) - along * sin(turn), top + aside * sin(turn) + along * cos(turn)]
}

// Hangs the pieces of a standing puppet anew. `edge` tells how much lower than usual the lower edge of the
// thing is that they hold: below 0 it flies, and their paws are open for it.
export function rear(at, role, edge) {
  const { pins, bones, trunk, neck, head, tail, follows, paws } = cast[role]
  const { rump, chest, legs, ...others } = at
  const back = Object.keys(tail)
  const face = Object.keys(others).filter((name) => !back.includes(name) && !follows.includes(name))
  const move = (names, across, down) => {
    for (const name of names)
      at[name] = { ...at[name], left: at[name].left + across, top: at[name].top + down }
  }
  const swing = (names, [across, down], angle) => {
    for (const name of names) {
      const { left, top, turn } = at[name]
      const [aside, along] = [left - across, top - down]
      at[name] = {
        ...at[name],
        left: across + aside * cos(angle) - along * sin(angle),
        top: down + aside * sin(angle) + along * cos(angle),
        turn: turn + angle,
      }
    }
  }
  const sink = edge > 0 ? edge * 0.9 : max(-2, edge * 0.3)
  move(['rump', 'chest', ...back, ...follows, ...face], 0, sink)
  const hip = carry(at.rump, pins.hip)
  swing(['rump', 'chest', ...back, ...follows, ...face], hip, trunk[0])
  swing(['chest', ...follows, ...face], carry(at.rump, pins.waist), trunk[1])
  swing(face, carry(at.head, at.head.pin), neck + edge * (edge > 0 ? 0.012 : 0.006))
  move(face, ...head)
  back.forEach((name, index) => swing(back.slice(index), carry(at[name], pins[name]), tail[name]))
  const [across, down] = carry(at.chest, pins.shoulder)
  const top = edge - reach + 7
  for (const [side, [foot, ahead]] of Object.entries(paws)) {
    const open = min(1, max(0, -edge / 12)) * (side === 'near' ? -2 : 3)
    legs[side + 'Front'] = limb(
      [across + ahead, down],
      [foot + open, top],
      bones.front,
      -1,
      -1.5 + open * 0.08,
    )
    const [thigh, , paw] = legs[side + 'Rear']
    const hold = [hip[0] + thigh.left - pins.hip[0], hip[1]]
    legs[side + 'Rear'] = limb(hold, [paw.left, paw.top], bones.rear, 1, 0)
  }
  return { across: [-54, 24], down: [-73, 6] }
}

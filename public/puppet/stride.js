import { speed, jumpSpeed } from '../physics.js'

// How the paws of the two characters move, apart from how the puppets look.
export const stride = 64
const stance = 0.38
const unit = (value) => Math.min(1, Math.max(0, value))
const smooth = (value) => value * value * (3 - 2 * value)

// In the contact phase the paw travels backwards exactly as far as the
// body moves forwards. The return swing lifts it clear of the stone.
export function footPose(actor, front, near) {
  const direction = front ? 1 : -1
  if (!actor.grounded) {
    const rising = unit(-actor.velocity / (jumpSpeed * 0.84))
    const falling = unit(actor.velocity / (jumpSpeed * 0.84))
    const tuck = 1 - Math.max(rising, falling)
    return {
      x: direction * (6 + 5 * falling) - rising * 10 + (near ? 2 : -2),
      lift: 2 + tuck * 6 + rising * (front ? 7 : -3) + falling * (front ? -2 : 2),
      tilt: rising * 0.45 + direction * tuck * 0.24 - falling * 0.22,
    }
  }
  const phase = (actor.distance / stride + (front === near ? 0.08 : 0.58)) % 1
  const swing = unit((phase - stance) / (1 - stance))
  const moving = actor.sliding ? 0 : unit(Math.abs(actor.horizontal) / (speed * 0.29))
  const lift = Math.sin(Math.PI * swing) * moving
  return {
    x: (phase < stance ? stance / 2 - phase : stance * (smooth(swing) - 0.5)) * stride * moving,
    lift: lift * (5.5 + (3 * Math.abs(actor.horizontal)) / speed),
    tilt: lift * (0.8 - 1.25 * swing),
  }
}

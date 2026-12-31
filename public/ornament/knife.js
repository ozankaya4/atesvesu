// One knife cuts every opening. A cut is two strokes from point to point along a bent line, so it swells in
// the middle and is sharp at both ends. `place` tells where a point of the drawing lies in the scene, `open`
// collects the openings and `stay` the hide that is left standing inside of them. A drawing that is bent on
// its way into the scene brings `depth` along, which tells how far the edge is from a point of the scene.
const quarter = Math.PI / 2
const middle = (one, other) => [(one[0] + other[0]) / 2, (one[1] + other[1]) / 2]
const beside = (point, normal, reach) => [point[0] + normal[0] * reach, point[1] + normal[1] * reach]
function normal(from, to) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1
  return [(from[1] - to[1]) / length, (to[0] - from[0]) / length]
}
// Takes `amount` off a polygon, all around.
function shrink(points, amount) {
  const count = points.length
  const area = points.reduce((sum, [left, top], index) => {
    const [right, foot] = points[(index + 1) % count]
    return sum + left * foot - right * top
  }, 0)
  const edges = points.map((point, index) => normal(point, points[(index + 1) % count]))
  return points.map((point, index) => {
    const [one, other] = [edges[(index + count - 1) % count], edges[index]]
    const share = (Math.sign(area) * amount) / (1 + one[0] * other[0] + one[1] * other[1])
    return beside(point, [one[0] + other[0], one[1] + other[1]], share)
  })
}

export function knife(open, stay, place, depth) {
  const start = (point) => open.moveTo(...place(...point))
  // Around a bend in two halves, so that a long cut follows its band. They meet half-way between the two
  // points beside the seam, wherever those have gone: so there is no kink.
  function curve(from, leave, arrive, to) {
    if (!depth) return open.bezierCurveTo(...place(...leave), ...place(...arrive), ...place(...to))
    const second = middle(leave, arrive)
    const first = middle(from, leave)
    const third = middle(arrive, to)
    const before = place(...middle(first, second))
    const after = place(...middle(second, third))
    open.bezierCurveTo(...place(...first), ...before, ...middle(before, after))
    open.bezierCurveTo(...after, ...place(...third), ...place(...to))
  }
  // Part of a circle, a quarter at a time.
  function arc(left, top, radius, from, to) {
    const steps = Math.max(1, Math.ceil(Math.abs(to - from) / quarter - 0.01))
    const step = (to - from) / steps
    const reach = (4 / 3) * Math.tan(step / 4)
    const point = (angle, aside) => [
      left + (Math.cos(angle) - Math.sin(angle) * aside) * radius,
      top + (Math.sin(angle) + Math.cos(angle) * aside) * radius,
    ]
    for (let index = 0; index < steps; index++) {
      const [one, other] = [from + index * step, from + (index + 1) * step]
      const way = [point(one, reach), point(other, -reach), point(other, 0)]
      open.bezierCurveTo(...way.flatMap((corner) => place(...corner)))
    }
  }
  return {
    // Along the cubic curve of `way`, four points in a row. `one` and `other` are the reach to the left at a
    // third and at two thirds of the way, `back` and `end` the same to the right.
    blade(way, one, other = one, back = one, end = other) {
      const [from, leave, arrive, to] = [0, 2, 4, 6].map((index) => [way[index], way[index + 1]])
      const [first, second] = [normal(from, arrive), normal(leave, to)]
      start(from)
      curve(from, beside(leave, first, one), beside(arrive, second, other), to)
      curve(to, beside(arrive, second, -end), beside(leave, first, -back), from)
      open.closePath()
    },
    // From here to there, bent to one side.
    slit(left, top, right, foot, bend, one, other = one) {
      const [across, down] = [right - left, foot - top]
      const near = [left + across * 0.3 - down * bend, top + down * 0.3 + across * bend]
      const far = [left + across * 0.7 - down * bend, top + down * 0.7 + across * bend]
      this.blade([left, top, ...near, ...far, right, foot], one, other)
    },
    hole(left, top, radius) {
      start([left + radius, top])
      arc(left, top, radius, 0, 4 * quarter)
      open.closePath()
    },
    // A disc without the smaller one that lies `bite` away from its middle to the right.
    crescent(left, top, radius, bite, inner) {
      const across = (1 - inner * inner + bite * bite) / (2 * bite)
      const down = Math.sqrt(1 - across * across)
      const [outside, inside] = [Math.atan2(down, across), Math.atan2(down, across - bite)]
      start([left + across * radius, top + down * radius])
      arc(left, top, radius, outside, 4 * quarter - outside)
      arc(left + bite * radius, top, inner * radius, 4 * quarter - inside, inside)
      open.closePath()
    },
    // A polygon. Between two that share an edge a strap of hide stays, `strap` wide.
    facet(points, strap = 0) {
      const corners = strap ? shrink(points, strap / 2) : points
      corners.forEach((corner, index) => (index ? open.lineTo(...place(...corner)) : start(corner)))
      open.closePath()
    },
    // The same knife on a drawing that is moved, turned, scaled or mirrored.
    at(left, top, angle = 0, size = 1, flip = 1) {
      const [across, down] = [Math.cos(angle) * size, Math.sin(angle) * size]
      return knife(
        open,
        stay,
        (along, aside) =>
          place(left + along * across - aside * flip * down, top + along * down + aside * flip * across),
        depth,
      )
    },
    // The same knife on a ring around the origin. It begins at the top and goes on clockwise, and the inner
    // side of the ring is the right-hand side.
    bow(radius) {
      const bend = (along, aside) => {
        const [across, down] = [Math.sin(along / radius), -Math.cos(along / radius)]
        return place(across * (radius - aside), down * (radius - aside))
      }
      return knife(open, stay, bend, depth)
    },
    // The same knife at one place of a bent drawing, for a figure that must not be bent itself. It becomes
    // smaller where the hide has no room for `reach` to every side.
    still(along, reach) {
      const [left, top] = place(along, 0)
      const [ahead, foot] = place(along + 1, 0)
      const [right, down] = place(along, 1)
      const flip = Math.sign((ahead - left) * (down - top) - (foot - top) * (right - left))
      const size = Math.min(1, (depth(left, top) - 1.6) / reach)
      const straight = knife(open, stay, (across, down) => [across, down])
      return straight.at(left, top, Math.atan2(foot - top, ahead - left), size, flip)
    },
    // What this one draws is left standing in an opening. It has to reach the edge, or it would fall out.
    leave: () => knife(stay, stay, place, depth),
  }
}

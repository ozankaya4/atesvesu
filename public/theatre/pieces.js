import { dressBoth, sizeFor, wornFor } from '../puppet/puppet.js'

// A dragon at rest, for the pages on which nobody moves him.
export const standing = {
  left: 0,
  top: 0,
  velocity: 0,
  horizontal: 0,
  distance: 0,
  slope: 0,
  grounded: true,
  sliding: false,
  strain: 0,
  landing: 0,
  bump: 0,
  load: 0,
}
// The pieces of the dragons of a page, in the size that it needs or a little larger. When they have to be
// painted it takes a moment, and the page does not wait for it: until they are there those of the last size
// have to do, and on the first visit the two come to the cloth a little later than the rest. `size` is 0 as
// long as there are none.
export class Pieces {
  size = 0
  end = () => {}
  constructor(group) {
    this.group = group
  }
  fit(wanted, show, come) {
    this.end()
    const good = sizeFor(wanted)
    if (good) this.size = good
    else if (!wornFor(0, this.size) || !wornFor(1, this.size)) this.size = 0
    show()
    if (good) return
    this.end = dressBoth(wanted, () => {
      const late = !this.size
      this.size = wanted
      if (this.group.hidden) return
      show()
      if (late) come()
    })
  }
}

import { dressBoth, puppet, sizeFor } from '../puppet/puppet.js'
import { paintOnReturn } from '../scene/renew.js'
import { standing } from './pieces.js'

// One of the two in an arched window, alive like on the title and turned to the other one. The window lies in the
// page as a drawing, and the figure is painted over it on a canvas of the same size.
export const pane =
  'M16 222V108C16 88 26 78 40 75C40 58 53 48 71 48C76 32 94 26 110 10C126 26 144 32 149 48C167 48 180 58 180 75C194 78 204 88 204 108V222Z'
// The tulip over your own dragon in a level, see marker() of the scene. Here it stands over the window.
export const tulip =
  'M0 8 C-4 4 -8 1 -7.4 -6 C-5.6 -4.8 -4.4 -4 -3.4 -3.6 C-3 -5.6 -1.6 -7.4 0 -8.6 C1.6 -7.4 3 -5.6 3.4 -3.6 C4.4 -4 5.6 -4.8 7.4 -6 C8 1 4 4 0 8Z'
const view = { left: -4, top: -8, width: 228, height: 262 }
const zoom = 3.4
const calm = matchMedia('(prefers-reduced-motion: reduce)')
class Portrait extends HTMLElement {
  connectedCallback() {
    this.canvas ||= document.createElement('canvas')
    this.append(this.canvas)
    this.stopRenewing = paintOnReturn(() => (this.drawn = this.wanted = 0))
    this.draw(performance.now())
  }
  disconnectedCallback() {
    this.stopRenewing()
  }
  draw(now) {
    if (!this.isConnected) return
    requestAnimationFrame((time) => this.draw(time))
    const { canvas, clientWidth } = this
    const role = Number(this.getAttribute('role-of'))
    const scale = (clientWidth * Math.min(2, devicePixelRatio)) / view.width
    // Without motion one picture is enough for as long as its size stays.
    if (!scale || (calm.matches && this.drawn === scale)) return
    const wanted = scale * zoom
    if (this.wanted === wanted) return
    const size = sizeFor(wanted)
    if (!size) {
      this.wanted = wanted
      dressBoth(wanted, () => {
        this.wanted = 0
        this.ready = performance.now()
      })
      return
    }
    this.drawn = scale
    const brush = canvas.getContext('2d')
    canvas.width = Math.round(view.width * scale)
    canvas.height = Math.round(view.height * scale)
    brush.setTransform(scale, 0, 0, scale, -view.left * scale, -view.top * scale)
    brush.clip(new Path2D(pane))
    brush.translate(role ? 220 - 80 : 80, 256)
    // Whoever had to be painted first comes from the lamp to the window, like everybody else in this theatre.
    const share = calm.matches || !this.ready ? 1 : Math.min(1, (now - this.ready) / 420)
    const far = (1 - share) ** 2
    brush.globalAlpha = (1 - far) ** 2
    brush.scale(zoom * (1 + 0.6 * far), zoom * (1 + 0.6 * far))
    puppet(brush, { ...standing, face: role ? -1 : 1 }, role, calm.matches ? 1 : now / 1000, { size })
  }
}
customElements.define('puppet-portrait', Portrait)

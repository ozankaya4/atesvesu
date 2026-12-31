import { puppet } from '../puppet/puppet.js'
import { standing } from './title.js'

// One of the two in an arched window, alive like on the title and turned to the other one. The window lies in the
// page as a drawing, and the figure is painted over it on a canvas of the same size.
export const pane =
  'M16 222V108C16 88 26 78 40 75C40 58 53 48 71 48C76 32 94 26 110 10C126 26 144 32 149 48C167 48 180 58 180 75C194 78 204 88 204 108V222Z'
const view = { left: -4, top: -8, width: 228, height: 262 }
const calm = matchMedia('(prefers-reduced-motion: reduce)')
class Portrait extends HTMLElement {
  connectedCallback() {
    this.canvas ||= document.createElement('canvas')
    this.append(this.canvas)
    this.draw(performance.now())
  }
  draw(now) {
    if (!this.isConnected) return
    requestAnimationFrame((time) => this.draw(time))
    const { canvas, clientWidth } = this
    const role = Number(this.getAttribute('role-of'))
    const scale = (clientWidth * Math.min(2, devicePixelRatio)) / view.width
    // Without motion one picture is enough for as long as its size stays.
    if (!scale || (calm.matches && canvas.width === Math.round(view.width * scale))) return
    const brush = canvas.getContext('2d')
    canvas.width = Math.round(view.width * scale)
    canvas.height = Math.round(view.height * scale)
    brush.setTransform(scale, 0, 0, scale, -view.left * scale, -view.top * scale)
    brush.clip(new Path2D(pane))
    const zoom = 3.4
    brush.translate(role ? 220 - 80 : 80, 256)
    brush.scale(zoom, zoom)
    puppet(brush, { ...standing, face: role ? -1 : 1 }, role, calm.matches ? 1 : now / 1000)
  }
}
customElements.define('puppet-portrait', Portrait)

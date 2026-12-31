// The touch buttons. Every touch event names all the fingers that are still down, and the keys are read from
// that list each time. So a finger whose end was never reported cannot hold a button for longer than that.
export class Pad {
  constructor(root, changed) {
    this.root = root
    this.changed = changed
    this.buttons = [...root.querySelectorAll('button')]
    this.touched = 0
    this.pointers = new Map()
    const touches = 'ontouchstart' in window
    for (const name of touches ? ['touchstart', 'touchmove', 'touchend', 'touchcancel'] : [])
      document.addEventListener(name, (event) => this.read(event), { capture: true, passive: false })
    root.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch' && touches) return
      event.preventDefault()
      try {
        event.target.setPointerCapture(event.pointerId)
      } catch {}
      this.pointers.set(event.pointerId, {
        key: this.keyOf(event.target, event.clientX),
        pen: event.pointerType === 'pen',
      })
      this.update()
    })
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      window.addEventListener(name, (event) => this.pointers.delete(event.pointerId) && this.update(), true)
    root.addEventListener('contextmenu', (event) => event.preventDefault())
  }
  // A thumb may slide from one direction to the other without letting go, but never onto the jump.
  keyOf(target, left) {
    const button = target.closest?.('#pad button')
    if (!button || !this.root.contains(button)) return 0
    const key = Number(button.dataset.key)
    if (key === 4) return key
    const [back, forth] = this.buttons.map((control) => control.getBoundingClientRect())
    return left < (back.right + forth.left) / 2 ? 1 : 2
  }
  read(event) {
    // Without this a long press selects text and brings up the magnifier.
    if (event.cancelable && this.root.parentElement.contains(event.target)) event.preventDefault()
    // Some pens report touches as well. Those follow the pen from one button to the other.
    for (const [id, { pen }] of this.pointers) if (pen) this.pointers.delete(id)
    this.touched = 0
    for (const touch of event.touches) this.touched |= this.keyOf(touch.target, touch.clientX)
    this.update()
  }
  get keys() {
    let keys = this.touched
    for (const { key } of this.pointers.values()) keys |= key
    return keys
  }
  update() {
    for (const button of this.buttons)
      button.classList.toggle('pressed', !!(this.keys & Number(button.dataset.key)))
    this.changed()
  }
  // A button lets more light through while a puppet is behind it. The places are points of the window.
  reveal(places, room) {
    for (const button of this.buttons) {
      const { left, top, right, bottom } = button.getBoundingClientRect()
      const behind = ([across, down]) =>
        across > left - room && across < right + room && down > top - room && down < bottom + room
      button.classList.toggle('thin', right > left && places.some(behind))
    }
  }
  clear() {
    this.touched = 0
    this.pointers.clear()
    this.update()
  }
}

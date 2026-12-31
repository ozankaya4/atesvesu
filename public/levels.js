import { designs } from './designs.js'

export const width = 1200
export const height = 680
export const levels = [...designs]

export const course = (id) => levels[id - 1]

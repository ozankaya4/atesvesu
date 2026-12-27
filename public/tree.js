// Centre positions and branches adapted from the supplied map. Coordinates in a 1200×850 view.
const branches = [
  [0, [600, 790], [657, 700], [600, 610, 'race'], [600, 468]],
  [4, [440, 610], [330, 560, 'race'], [220, 665, 'gem']],
  [4, [760, 610], [870, 560], [980, 665, 'gem']],
  [4, [440, 420], [330, 420], [220, 468], [100, 520, 'gem']],
  [12, [240, 310, 'race'], [95, 255, 'gem']],
  [4, [705, 420], [815, 468], [980, 468], [1090, 520, 'gem']],
  [18, [925, 335, 'race'], [1040, 280, 'gem']],
  [4, [600, 325, 'race'], [440, 280], [330, 195, 'race'], [160, 145, 'gem']],
  [23, [705, 280], [815, 195], [980, 145, 'gem']],
  [23, [545, 195], [655, 145], [545, 55, 'gem']],
]
export const nodes = []
for (const [root, ...branch] of branches) {
  let parent = root
  for (const [left, top, kind = 'duo'] of branch) {
    const id = nodes.length + 1
    nodes.push({ id, parent, left, top, kind })
    parent = id
  }
}

export function unlocked(id, scores) {
  const node = nodes[id - 1]
  return !!node && (!node.parent || !!scores[node.parent])
}

// A level whose layout was replaced after it was finished. It keeps the way open but has no result yet.
const passed = { ticks: 0, rank: '' }
export const finished = (record) => !!record?.rank

// Levels between the two counts were redrawn since the last visit, so their old results mean nothing now.
export function renew(scores, seen, drawn) {
  const result = { ...scores }
  for (let id = seen + 1; id <= drawn; id++) if (result[id]) result[id] = { ...passed }
  return result
}

export function cleanScores(input) {
  const scores = {}
  for (const { id } of nodes) {
    const record = input?.[id]
    if (unlocked(id, scores) && record?.ticks === 0 && record.rank === '') scores[id] = { ...passed }
    else if (
      unlocked(id, scores) &&
      Number.isInteger(record?.ticks) &&
      record.ticks > 0 &&
      record.ticks < 8640000 &&
      ['A', 'B', 'C'].includes(record.rank)
    ) {
      scores[id] = { ticks: record.ticks, rank: record.rank }
    }
  }
  return scores
}

export function combine(scores, extra) {
  const result = { ...scores }
  for (const [id, record] of Object.entries(extra)) {
    const best = result[id]
    if (!finished(best)) result[id] = { ...record }
    else if (finished(record))
      result[id] = {
        ticks: Math.min(best.ticks, record.ticks),
        rank: best.rank < record.rank ? best.rank : record.rank,
      }
  }
  return result
}

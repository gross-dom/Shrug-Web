// How far the ink of some words stands from the frame they are set in: the name on a member's card, in the
// card's window (Dom, 1 Dec: "please fix the spacing on this card!"; the name sat on the line under it).
//
// It is the ink that is measured, not the words' box: a line of capitals has room over and under it in its box
// that is not seen, an outlined letter is drawn half outside its own shape, and a letter starts a little way in
// from where its box does. So each line's letters are measured as they are drawn (at eight times their size,
// since a glyph's bounds are given in whole pixels), and laid against the baseline the line really stands on.
//
// `room` is for page.evaluate, with [the frame's selector, the words' selector, and how thick the frame's line is
// where it is drawn inside the frame's edge and is not a border]. What it answers is in the card's own pixels,
// whatever size the card is drawn at: how far the ink is from the inside of the frame's line at its left, at its
// right and under it; how far its first line is from the line over it; and how far one line's ink is from the
// next's (null where there is one line).

exports.room = ([frameSel, wordsSel, line = 0]) => {
  const frame = document.querySelector(frameSel)
  const words = document.querySelector(wordsSel)
  if (!frame || !words) return null
  const fr = frame.getBoundingClientRect()
  const fcs = getComputedStyle(frame)
  const scale = fr.width / frame.offsetWidth
  const edge = (side) => (parseFloat(fcs[`border${side}Width`]) || line) * scale
  const inside = { left: fr.left + edge('Left'), right: fr.right - edge('Right'), top: fr.top + edge('Top'), bottom: fr.bottom - edge('Bottom') }
  // The lines as they are laid out: each letter's box, gathered by the line it is on
  const lines = []
  const walk = document.createTreeWalker(words, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let last = null
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const cs = getComputedStyle(node.parentElement)
    for (let i = 0; i < node.data.length; i++) {
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const r = range.getClientRects()[0]
      if (!r || !r.width) continue
      let on = lines.find((l) => Math.abs(l.top - r.top) < 2)
      if (!on) lines.push((on = { top: r.top, left: r.left, text: '', cs }))
      on.left = Math.min(on.left, r.left)
      on.text += cs.textTransform === 'uppercase' ? node.data[i].toUpperCase() : node.data[i]
      last = node
    }
  }
  if (!lines.length) return null
  // The baseline the last line stands on: a mark of no size, set down after its last letter, stands on it too
  const mark = document.createElement('span')
  mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
  last.parentElement.insertBefore(mark, last.nextSibling)
  const foot = mark.getBoundingClientRect().bottom
  mark.remove()
  const ctx = document.createElement('canvas').getContext('2d')
  const K = 8
  const ink = lines.map((l, i) => {
    const cs = l.cs
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * K}px ${cs.fontFamily}`
    ctx.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * K}px`
    const text = l.text.replace(/\s+$/, '')
    const m = ctx.measureText(text)
    // (an outline is drawn half inside its letter and half outside)
    const stroke = ((parseFloat(cs.webkitTextStrokeWidth) || 0) / 2) * scale
    // (the lines are set in one size, so each stands as far over the last as its box does)
    const baseline = foot - (lines[lines.length - 1].top - l.top)
    return { text, size: parseFloat(cs.fontSize), left: l.left - (m.actualBoundingBoxLeft / K) * scale - stroke, right: l.left + (m.actualBoundingBoxRight / K) * scale + stroke, top: baseline - (m.actualBoundingBoxAscent / K) * scale - stroke, bottom: baseline + (m.actualBoundingBoxDescent / K) * scale + stroke }
  })
  const own = (n) => Math.round((n / scale) * 10) / 10
  return {
    lines: ink.map((l) => l.text),
    size: ink[0].size,
    scale: Math.round(scale * 100) / 100,
    left: own(Math.min(...ink.map((l) => l.left)) - inside.left),
    right: own(inside.right - Math.max(...ink.map((l) => l.right))),
    under: own(inside.bottom - ink[ink.length - 1].bottom),
    over: own(ink[0].top - inside.top),
    between: ink.length > 1 ? own(Math.min(...ink.slice(1).map((l, i) => l.top - ink[i].bottom))) : null,
    face: document.fonts.check('700 20px Oswald') ? 'Oswald' : 'another',
  }
}

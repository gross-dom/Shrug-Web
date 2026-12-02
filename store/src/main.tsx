import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
// Oswald is the card's face: here it is only on the member's card in My VIP
import '@fontsource/oswald/latin-700.css'
// The design's own stylesheet, as it was drawn (store/design/screens/store.css), and then the little that a
// drawing cannot say: a real window's size, somewhere to type, and how things move
import './styles.css'
import './app.css'
import { App } from './App'
import { onDesk } from './desk'
import { ROOM, SOLO } from './room'
import { windowPage } from './stripe'

// A page of one of the desk's rooms (?k=art, books, chairs, yours) that is in no frame is not where anyone is
// meant to be: it was opened by itself, from a link kept from before or from the frame's own address. It goes
// to ShrugOS itself, with that room's window open on what it names (desk.ts; Dom, 1 Dec: such a page "shows
// an old version of the product"). The store with no room named is its own site still, and is drawn as it was.
// (the window "Pay with card" opens is a page of these too, by its address, and is never a room's: stripe.tsx)
const paying = windowPage()
const lands = paying ? null : ROOM && window.parent === window ? onDesk(ROOM, ROOM === 'yours' ? null : new URLSearchParams(window.location.search).get('p'), ROOM === 'yours' ? null : SOLO) : null
if (lands) window.location.replace(lands)
else
  createRoot(document.getElementById('root')!).render(
    <StrictMode>{paying ?? <App />}</StrictMode>,
  )

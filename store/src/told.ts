// What the card's window tells the page that opened it (stripe.tsx, Pay.tsx): which session it was and whether it
// is paid, by a BroadcastChannel and by `postMessage` to its opener, both of this site alone. Kept by itself, so
// that the pages that wait for it (the phone's among them) take nothing else of the window's pages with it.

/** `session` is null where Stripe's page was left by its own way back, which does not say which session it was. */
export type Told = { kind: 'shrug:pay'; session: string | null; paid: boolean }
export const CHANNEL = 'shrug:pay'

/** Tells the page that opened this window, by both ways, which session it was and whether it is paid. */
export function tell(said: Omit<Told, 'kind'>) {
  const told: Told = { kind: 'shrug:pay', ...said }
  try {
    const channel = new BroadcastChannel(CHANNEL)
    channel.postMessage(told)
    channel.close()
  } catch {
    // (no BroadcastChannel: the opener is told directly, below)
  }
  try {
    window.opener?.postMessage(told, window.location.origin)
  } catch {
    // (the opener is gone, or is not this site's: the channel has said it, or nobody is waiting)
  }
}

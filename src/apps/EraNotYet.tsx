import { Window } from '../kit/window'
import { setEra } from '../os/era'

// In 2002 (Change Era) the desk has what that year had. What it did not have is not on it. But a window can
// be asked for by an address, and one of those, asked for in that year, says so as that system said such
// things: a stop sign, what is wrong in bold, what to do about it small, one button.
export function EraNotYet({ name, from }: { name: string; from?: number }) {
  return (
    <Window className="app notyet" title={name} lightsSize="large" body={{ className: 'notyet__body' }}>
      <div className="notyet__box" data-autofocus tabIndex={-1} role="group" aria-label={`${name} is not available in 2002`}>
        <span className="notyet__sign" aria-hidden>
          <i>!</i>
        </span>
        <p className="notyet__what">{name} is not available in 2002.</p>
        <p className="notyet__small">{from ? `It arrives in ${from}. ` : ''}To use it, go back to today.</p>
        <button type="button" className="v-btn v-btn--pill" onClick={() => setEra('now')}>
          Back to Today
        </button>
      </div>
    </Window>
  )
}

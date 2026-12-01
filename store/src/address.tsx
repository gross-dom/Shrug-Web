import { useId, useState, type Ref } from 'react'
import { COUNTRIES, flawsOf, PARTS, US, type Part } from '../shared/address'
import type { Address } from '../shared/rules'

// Where a thing goes, asked a part at a time (Dom, 1 Dec: "break up title/name/search by postcode… to improve
// shipping delivery accuracy"): whoever it is for, the street, an apartment or suite if there is one, the
// city, the state and the ZIP code, and the country. Each field says what it is to the browser
// (`autocomplete`: "shipping name", "shipping address-line1", …), so that an address the browser has saved
// fills all of them at once, and brings up the keyboard its part is typed on. What cannot be right is said
// over them, beside their name, once its field has been left or the button under them has been pressed
// (shared/address.ts says what is checked, and writes the parts out as the lines that are kept).
//
// Nothing here looks an address up. "Search by postcode" in the full sense is a service of somebody else's,
// with a key of Shrug's: one that gives an address back would hand it to `onChange`, whole, as a browser's
// saved one is filled in.

interface Props {
  value: Address
  onChange: (next: Address) => void
  /** Every part that is wrong is said to be (the button under the fields was pressed); until then, only what has been typed in and left. */
  shown: boolean
  /** The address on file is being changed: the way back to it. */
  onCancel?: () => void
  /** The fields' own box, for whoever would put the keyboard in the first of them that is wrong. */
  box?: Ref<HTMLFormElement>
  /** The keyboard has come to one of the fields: which. */
  onEnter?: (field: HTMLElement) => void
}

export function AddressFields({ value, onChange, shown, onCancel, box, onEnter }: Props) {
  const id = useId()
  /** The fields that have been typed in and left: what is wrong with one is said from then. */
  const [left, setLeft] = useState<Part[]>([])
  const flaws = flawsOf(value)
  const here = value.country === US
  const wrong = (part: Part) => (shown || left.includes(part) ? flaws[part] : undefined)
  /** The one thing said: what is wrong with the first of them that is. */
  const first = PARTS.find((part) => wrong(part))
  const field = (part: Part, says: string, more: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className={`ui-field co-addr__${part}`}>
      <span className="sr">{says}</span>
      <input
        className="ui-in"
        type="text"
        placeholder={says}
        spellCheck={false}
        enterKeyHint="next"
        value={value[part]}
        aria-invalid={wrong(part) ? true : undefined}
        aria-describedby={first === part ? `${id}-said` : undefined}
        onChange={(e) => onChange({ ...value, [part]: e.target.value })}
        onBlur={() => value[part].trim() && !left.includes(part) && setLeft([...left, part])}
        {...more}
      />
    </label>
  )
  return (
    // (a form of its own, which is what a browser fills a saved address into; it sends nothing anywhere)
    <form className="co-addr" ref={box} noValidate autoComplete="on" aria-labelledby={`${id}-head`} onSubmit={(e) => e.preventDefault()} onFocus={(e) => onEnter?.(e.target)}>
      <div className="co-addr__head">
        <span id={`${id}-head`}>Ship to</span>
        {/* What is wrong, said beside the fields' name and not under them: its place is always there, so nothing
            moves when it comes or goes. (Under the fields it came as a field was left, and pushed the button
            that pays down out from under the press that was leaving the field for it.) */}
        <span className="co-addr__said" role="alert" id={`${id}-said`}>
          {first ? flaws[first] : ''}
        </span>
        {onCancel && (
          <button type="button" className="co-text" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      <div className="co-addr__fields">
        {field('name', 'Full name', { name: 'name', autoComplete: 'shipping name', autoCapitalize: 'words', maxLength: 80 })}
        {field('line1', 'Street address', { name: 'address-line1', autoComplete: 'shipping address-line1', autoCapitalize: 'words', maxLength: 120 })}
        {field('line2', 'Apartment, suite (optional)', { name: 'address-line2', autoComplete: 'shipping address-line2', autoCapitalize: 'words', maxLength: 120 })}
        {field('city', 'City', { name: 'city', autoComplete: 'shipping address-level2', autoCapitalize: 'words', maxLength: 80 })}
        {field('region', here ? 'State' : 'State or region', { name: 'state', autoComplete: 'shipping address-level1', autoCapitalize: here ? 'characters' : 'words', maxLength: 40 })}
        {/* (a ZIP code is digits, and is typed on a keypad of them; a postcode anywhere else may have letters) */}
        {field('postcode', here ? 'ZIP code' : 'Postal code', { name: 'postal-code', autoComplete: 'shipping postal-code', inputMode: here ? 'numeric' : 'text', autoCapitalize: 'characters', maxLength: 12 })}
        <label className="ui-field co-addr__country">
          <span className="sr">Country</span>
          <select className="co-select" name="country" autoComplete="shipping country" value={value.country} onChange={(e) => onChange({ ...value, country: e.target.value })}>
            {COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </form>
  )
}

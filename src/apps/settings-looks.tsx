import { useId, useRef, useState } from 'react'
import { APPS, type AppId } from '../os/apps'
import { collectionOf, content, listOf, setList, type Item, type Value } from '../os/content'
import { AppIcon } from '../os/icons'
import { BUILT_NAMES } from '../os/looks'
import { useStore } from '../os/store'
import { uploadPicture } from '../os/upload'

// An app's name and icon, at the head of its pane in Settings (Dom, 9 Dec: "Add the ability to change app names and app
// icons inside Settings"): Name, which shows the name it was built with until another is typed, and Icon, the icon as it
// stands with Choose… beside it, which uploads a picture from the computer, and Reset, which puts the app's own icon back.
// They are one list, Names and Icons (store/shared/lists/apps.ts; os/looks.ts draws it), saved and put back as any is.

const LOOKS = 'apps.looks'
const ICON = collectionOf(LOOKS)?.fields.find((field) => field.id === 'icon')
const NAME_MOST = collectionOf(LOOKS)?.fields.find((field) => field.id === 'name')?.max ?? 30

/** One of an app's two set: its thing in the list given the field, and given its own thing where it has none yet. */
function setLook(app: AppId, field: 'name' | 'icon', value: Value) {
  const list = listOf(LOOKS)
  const has = list.some((one) => one.id === app)
  const item: Item = { id: app, shown: true, app: BUILT_NAMES[app], name: '', icon: '' }
  setList(LOOKS, has ? list.map((one) => (one.id === app ? { ...one, [field]: value } : one)) : [...list, { ...item, [field]: value }])
}

export function LooksBox({ app }: { app: AppId }) {
  const name = useStore(content, (s) => String(listOf(LOOKS, s).find((one) => one.id === app)?.name ?? ''))
  const icon = useStore(content, (s) => String(listOf(LOOKS, s).find((one) => one.id === app)?.icon ?? ''))
  const nameLabel = useId()
  const iconLabel = useId()
  const chooser = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<string | null>(null)
  const [dropping, setDropping] = useState(false)
  const take = async (file: File | undefined) => {
    if (!file || busy) return
    setSaid(null)
    setBusy(true)
    const got = await uploadPicture(file, { longest: ICON?.longest ?? 256, clear: ICON?.clear })
    setBusy(false)
    if (!got.ok) return setSaid(got.said)
    setLook(app, 'icon', got.url)
  }
  return (
    <div className="sets-box" data-sets-looks={app}>
      <div className="sets-row sets-field sets-field--typed">
        <span id={nameLabel} className="sets-field__name">
          Name
        </span>
        <span className="sets-field__control">
          <input className="sets-input" type="text" aria-labelledby={nameLabel} data-sets-look="name" value={name} placeholder={BUILT_NAMES[app]} maxLength={NAME_MOST} spellCheck={false} autoComplete="off" onChange={(e) => setLook(app, 'name', e.target.value)} />
        </span>
      </div>
      <div
        className="sets-row sets-field"
        data-dropping={dropping || undefined}
        onDragOver={(e) => !busy && [...e.dataTransfer.types].includes('Files') && (e.preventDefault(), (e.dataTransfer.dropEffect = 'copy'), setDropping(true))}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
        onDrop={(e) => {
          if (![...e.dataTransfer.types].includes('Files')) return
          e.preventDefault()
          setDropping(false)
          void take(e.dataTransfer.files[0])
        }}
      >
        <span id={iconLabel} className="sets-row__name">
          Icon
          {(busy || said) && (
            <span className="sets-field__under" data-problem={said ? true : undefined} role={said ? 'alert' : 'status'}>
              {busy ? 'Uploading…' : said}
            </span>
          )}
        </span>
        <span className="sets-looks__icon" aria-labelledby={iconLabel}>
          <span className="sets-row__icon" data-sets-look-icon={icon ? 'set' : 'own'}>
            <AppIcon id={app} />
          </span>
          <input ref={chooser} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden tabIndex={-1} aria-hidden data-sets-look-file onChange={(e) => (void take(e.target.files?.[0]), (e.target.value = ''))} />
          <button type="button" className="sets-btn" data-sets-look="choose" disabled={busy} aria-label={`Choose an icon for ${APPS[app].name}`} onClick={() => chooser.current?.click()}>
            {busy ? 'Uploading…' : 'Choose…'}
          </button>
          {icon && (
            <button type="button" className="sets-btn" data-sets-look="reset" disabled={busy} aria-label={`Put back ${BUILT_NAMES[app]}’s own icon`} onClick={() => (setSaid(null), setLook(app, 'icon', ''))}>
              Reset
            </button>
          )}
        </span>
      </div>
    </div>
  )
}

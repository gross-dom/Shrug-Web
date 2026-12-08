import { useEffect, useRef, type KeyboardEvent } from 'react'

// The desk's own menu, as a right click on a Mac's desktop lets it down (Dom, 2 Dec, evening: folders made on the
// desk): on the bare desk, New Folder, and under a rule Get Info (About Shrug) and Change Wallpaper (Wallpapers), which
// Dom asked for on 3 Dec, and under them Organise Desktop (Dom, 8 Dec: os/layout.ts, organiseDesk); on an icon, Open, and on a folder made there, Rename and Delete Folder too. It is
// the Dock's menus' glass, let down where it was asked for, and a menu to assistive tech: the keyboard is on its first
// item, the arrows go along it, Escape and Tab put it away and give the keyboard back to what had it.
// (For Shrug's team, Create App after New Folder and Save at its foot: Dom, 9 Dec. os/made.ts, os/saving.ts)

export interface DeskChoice {
  label: string
  does: () => void
  /** A rule over it. */
  apart?: boolean
  /** It is there and cannot be chosen just now: greyed, as a Mac's menu has it, and passed over by the keys (Save, with
   * nothing to save). */
  off?: boolean
}

export function DeskMenu({ x, y, label, choices, onClose }: { x: number; y: number; label: string; choices: DeskChoice[]; onClose: (refocus: boolean) => void }) {
  const sheet = useRef<HTMLDivElement>(null)
  // (kept on the screen: under the menu bar, clear of its edges, over the Dock)
  const left = Math.max(8, Math.min(window.innerWidth - 200, x))
  const top = Math.max(32, Math.min(window.innerHeight - 110 - choices.length * 26, y))
  useEffect(() => {
    sheet.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled])')?.focus()
    const away = (e: PointerEvent) => !sheet.current?.contains(e.target as Node) && onClose(false)
    const gone = () => onClose(false)
    document.addEventListener('pointerdown', away, true)
    window.addEventListener('blur', gone)
    window.addEventListener('resize', gone)
    return () => {
      document.removeEventListener('pointerdown', away, true)
      window.removeEventListener('blur', gone)
      window.removeEventListener('resize', gone)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation()
    const items = Array.from(sheet.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled])') ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape' || e.key === 'Tab') return (e.preventDefault(), onClose(true))
    const to = e.key === 'ArrowDown' ? (at + 1) % items.length : e.key === 'ArrowUp' ? (at - 1 + items.length) % items.length : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    items[to]?.focus()
  }
  return (
    <div ref={sheet} className="dock-menu desk-menu" role="menu" aria-label={label} style={{ left, top }} onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}>
      {choices.map((choice) => [
        choice.apart ? <span key={`${choice.label}-rule`} className="dock-menu__rule" role="separator" /> : null,
        <button key={choice.label} type="button" role="menuitem" className="dock-menu__item" aria-disabled={choice.off || undefined} tabIndex={choice.off ? -1 : undefined} onClick={() => !choice.off && (onClose(false), choice.does())}>
          {choice.label}
        </button>,
      ])}
    </div>
  )
}

import type { Row } from './airtable.js'
import { json } from './http.js'
import { onTeam } from './members.js'
import { memberAsking } from './who.js'

// Who may use Settings' importers (api/tweet.ts, api/notion.ts): one of Shrug's team (Members → Role has "Team",
// read from Airtable as this is asked), as api/content.ts asks it. Anyone else is refused, and the refusal is the
// same for all of them; so is anyone, where it cannot be found out who is asking.

export async function teamAsking(request: Request, where: string): Promise<{ row: Row } | { refuse: Response }> {
  const refused = () => ({ refuse: json({ error: 'forbidden' }, { status: 403 }) })
  try {
    const who = await memberAsking(request)
    if ('refuse' in who || !onTeam(who.row)) return refused()
    return { row: who.row }
  } catch (error) {
    console.error(where, error)
    return refused()
  }
}

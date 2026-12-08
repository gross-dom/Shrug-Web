// What the server is told from outside: the keys it works with. None is in the repository. They are set on
// the Vercel project (Settings → Environment Variables), and README.md says where each comes from.

const need = (name: string) => {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

export const env = {
  /** A personal access token for the Shrug base: data.records:read and data.records:write. */
  get airtable() {
    return need('AIRTABLE_TOKEN')
  },
  /** Any long random string: sessions are signed with it. Changing it signs everyone out. */
  get secret() {
    return need('SESSION_SECRET')
  },
  /** Resend, for the sign-in code and every other email the store sends. */
  get resend() {
    return need('RESEND_API_KEY')
  },
  /** Who the emails are from: "Shrug <vip@a-domain-verified-in-resend>". */
  get mailFrom() {
    return need('MAIL_FROM')
  },
  /** Whether email is switched on: Resend's key and a sender are both set. Until they are, the store's own
   * news (an order's receipt, a welcome) is simply not sent; the sign-in code, which cannot be done without,
   * still says what is missing. */
  get mailOn() {
    return !!process.env.RESEND_API_KEY && !!process.env.MAIL_FROM
  },
  /** Where the site is, for the links an email carries: "https://shrug.vip" (SITE_URL). Left unset, it is the
   * address Vercel has for the project (VERCEL_PROJECT_PRODUCTION_URL, which Vercel sets itself). */
  get site() {
    const said = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
    if (!/^https?:\/\/[^\s/]+/.test(said)) throw new Error('SITE_URL is not set')
    return said.replace(/\/+$/, '')
  },
  /** The test site alone (Dom, 6 Dec: "This is a private site so don't worry about the verification step"):
   * set to 1, one of Shrug's team is logged in by their address, with no code (api/start.ts). It is for the
   * days before Twilio and the sending domain are set up, and is to be taken out before the site is anyone
   * else's to reach: whoever can reach the site and knows a team address is that person. */
  get teamNoCode() {
    return process.env.TEAM_NO_CODE === '1'
  },
  /** Addresses that are logged in by the address alone, with no six digits, wherever this is set (NO_CODE_FOR:
   * whole addresses, with commas between them). It is for the days the code's email cannot reach someone: the
   * sending domain is not yet verified, and until it is the mail service sends to nobody but its own account
   * (Dom, 8 Dec, of one of the team's addresses: "Just allow [it] so that he can log in using that email (which
   * he owns). He needs to test the product alongside me"). It names its addresses one by one, and api/start.ts
   * lets in by it only someone who is one of Shrug's team: so the dataroom, which never takes TEAM_NO_CODE,
   * can take this for one person. Whoever can reach the site and types a named address is that person, so it
   * is to be taken out, with TEAM_NO_CODE, as soon as the email arrives. */
  noCodeFor(email: string): boolean {
    const given = email.trim().toLowerCase()
    return !!given && (process.env.NO_CODE_FOR ?? '').toLowerCase().split(/[\s,;]+/).includes(given)
  },
  /** The dataroom (Dom, 7 Dec): set to 1 on the deployment that is the dataroom's, and on no other. There,
   * nobody is answered anything until they have logged in, only someone on the dataroom's list (Airtable,
   * Dataroom) or one of Shrug's team may, and always by six digits from their inbox (_lib/dataroom.ts). */
  get dataroom() {
    return process.env.DATAROOM === '1'
  },
  /** Where the dataroom is, for the link an invitation carries: DATAROOM_URL, or, on the dataroom's own
   * deployment, the site itself. '' where neither says: an invitation is then not emailed from here. */
  get dataroomUrl() {
    const said = (process.env.DATAROOM_URL ?? '').replace(/\/+$/, '')
    if (/^https:\/\/[^\s/]+$/.test(said)) return said
    try {
      return process.env.DATAROOM === '1' ? this.site : ''
    } catch {
      return ''
    }
  },
  /** Twilio, which texts the sign-in codes: the account's SID and its auth token. */
  get twilioSid() {
    return need('TWILIO_ACCOUNT_SID')
  },
  get twilioToken() {
    return need('TWILIO_AUTH_TOKEN')
  },
  /** The Verify service the codes are sent through: its SID, which begins VA. */
  get twilioVerify() {
    return need('TWILIO_VERIFY_SID')
  },
  get stripe() {
    return need('STRIPE_SECRET_KEY')
  },
  /** The key the page gives Stripe: not a secret. (The name is the one Vercel's Stripe integration sets.) */
  get stripePublic() {
    return process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? process.env.STRIPE_PUBLISHABLE_KEY ?? ''
  },
  /** Vercel Blob, the file store Settings' uploads go to (api/upload.ts): the read-write token of the store
   * linked to the project, which Vercel sets itself once a store is linked (Storage → the store → Projects). */
  get blob() {
    return need('BLOB_READ_WRITE_TOKEN')
  },
  /** Whether uploads are switched on: a file store is linked. Until it is, Settings says uploads are not set up. */
  get blobOn() {
    return !!process.env.BLOB_READ_WRITE_TOKEN
  },
  /** Stripe signs what it sends to /api/stripe with this. */
  get stripeWebhook() {
    return process.env.STRIPE_WEBHOOK_SECRET ?? ''
  },
}

# Mail's emails, from the Human Studio's (VIP Labs' human.vip page keeps them as one file, mail.js: window.MAIL, a
# list of conversations, each with its topic, its subject and its emails: who from, to whom, the words, and when as
# it is written there). This writes them as the desk's exchanges (src/data/mail.ts, `Exchange`):
#   python3 -I tools/mail-letters.py <mail.js> > src/data/mail-letters.ts
# Nothing is added to what the file says. Where it gives a month and no day, or a span of days, or a time and no
# day, or nothing, that is kept as written (`when`) and shown so; beside it goes a day and time to put the emails
# in order by (`at`), which is not shown where `when` is. One of Niv's own is filed under Niv's Emails and listed
# by who it was to; the rest, which have been made public, under the Hall of Fame, by who wrote them.
import io, json, re, sys

MONTHS = {m: i + 1 for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'])}
MONTHS.update({m[:3]: i for m, i in list(MONTHS.items())})
SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
NIV = 'Niv Dror'

def clock(text):
    """A time as written ("11:06 PM") as hours and minutes; None where there is none."""
    found = re.search(r'(\d{1,2}):(\d{2})\s*([AP]M)', text, re.I)
    if not found: return None
    hour = int(found.group(1)) % 12 + (12 if found.group(3).upper() == 'PM' else 0)
    return hour, int(found.group(2))

def stamp(written, before):
    """What a stamp says: (year, month, day or None, time or None). `before` is the email before it, for a stamp that is a time alone or nothing."""
    text = written.strip()
    day = re.search(r'([A-Za-z]{3,9})\.? (\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?, (\d{4})', text)
    if day and day.group(1).lower() in MONTHS:
        return int(day.group(4)), MONTHS[day.group(1).lower()], int(day.group(3) or day.group(2)), clock(text)
    month = re.fullmatch(r'([A-Za-z]{3,9}) (\d{4})', text)
    if month and month.group(1).lower() in MONTHS:
        return int(month.group(2)), MONTHS[month.group(1).lower()], None, None
    if before is None: raise SystemExit('no day to go by: %r' % written)
    if text and not clock(text): raise SystemExit('a stamp that is not read: %r' % written)
    return before[0], before[1], before[2], clock(text) or before[3]

def names(text):
    """The people a "to" line names: "A, B  ·  cc C" is A, B and C."""
    return [n.strip() for n in re.split(r'\s*·\s*cc\s+|,\s*', text) if n.strip()]

def paragraphs(text):
    return [re.sub(r'[ \t]*\n[ \t]*', '\n', p).strip() for p in re.split(r'\n\s*\n', text.replace('\r\n', '\n')) if p.strip()]

def first_line(text):
    line = re.sub(r'\s+', ' ', paragraphs(text)[0]).strip()
    if len(line) <= 200: return line
    return line[:199].rsplit(' ', 1)[0].rstrip(',;:') + '…'

def ts(value):
    return "'" + value.replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"

source = io.open(sys.argv[1], encoding='utf-8').read()
threads, _ = json.JSONDecoder().raw_decode(source[source.index('['):])
out = []
for thread in threads:
    emails, before, people = [], None, []
    for message in thread['messages']:
        year, month, day, time = stamp(message['email_ts'], before)
        before = (year, month, day, time)
        to = re.sub(r'\s*·\s*', ' · ', ', '.join(message['to'] + message['cc'])).strip()
        if message['bcc']: raise SystemExit('a bcc, which Mail has no place for: ' + message['id'])
        for name in [message['from_']] + names(to):
            if name not in people: people.append(name)
        hour, minute = time or (12, 0)
        emails.append({'from': message['from_'], 'to': to, 'at': '%04d-%02d-%02dT%02d:%02d:00' % (year, month, day or 1, hour, minute), 'when': message['email_ts'].strip(), 'body': paragraphs(message['text'])})
    year, month, day, _ = before
    ours = thread['messages'][0]['from_'] == NIV
    # (one of Niv's is listed by who it was to, as his own mailbox would have it; the people copied are in the email's own line)
    to_first = [n for n in names(re.split(r'\s*·\s*cc\s+', emails[0]['to'])[0]) if n != NIV]
    exchange = {'id': thread['id'], 'shelf': 'niv' if ours else 'fame', 'from': ', '.join(to_first) if ours and to_first else emails[0]['from'], 'subject': thread['subject'], 'first': first_line(thread['messages'][-1]['text']), 'topic': thread['topic'], 'date': '%04d-%02d-%02d' % (year, month, day or 1)}
    if day is None: exchange['when'] = '%s %d' % (SHORT[month - 1], year)
    exchange['people'] = people
    exchange['emails'] = emails
    out.append(exchange)

lines = ['// Written by tools/mail-letters.py from the Human Studio’s emails (VIP Labs, human.vip: the 46 conversations Dom',
         '// pointed Mail at on 23 Dec, "Here are the emails to add into the Superhuman / Mail app"). Not to be edited here:',
         '// change them there and run the tool again, or change them in Settings → Mail. Every word is as that file has it.',
         "import type { Exchange } from './mail'",
         '',
         'export const LETTERS: Exchange[] = [']
for x in out:
    lines.append('  {')
    for key in ['id', 'shelf', 'from', 'subject', 'first', 'topic', 'date', 'when']:
        if key in x: lines.append('    %s: %s,' % (key, ts(x[key])))
    lines.append('    people: [%s],' % ', '.join('{ name: %s, of: %s }' % (ts(n), ts('')) for n in x['people']))
    lines.append('    emails: [')
    for e in x['emails']:
        lines.append('      { from: %s, to: %s, at: %s, when: %s, body: [%s] },' % (ts(e['from']), ts(e['to']), ts(e['at']), ts(e['when']), ', '.join(ts(p) for p in e['body'])))
    lines.append('    ],')
    lines.append('  },')
lines.append(']')
sys.stdout.write('\n'.join(lines) + '\n')

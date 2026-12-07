import { FolderOpen } from 'lucide-react'
import { holds, sizeOf } from '../../../store/shared/dataroom'
import { roomPaper } from '../../os/dataroom'
import { DocumentIcon, PdfIcon } from '../../os/icons'
import { useRoomFolder } from '../../os/room-folder'
import { push } from '../system'
import { BackButton, Cell, Empty, List, NavStack, Screen, Section } from '../ui'
import { Reader } from './Papers'
import '../../styles/phone/papers.css'
import '../../styles/phone/room.css'

// Someone's own folder, on the phone (Dom, 7 Dec: "We may build a folder specific to who they are so that they can
// log in, access the folder. Maybe it's a README, or maybe it contains a PDF that's specific to them"). On the
// desk it is a folder with a window of its own (src/apps/Room.tsx); here it is Files, as an iPhone keeps what is
// someone's: the folder under the name Shrug's team gave it, its README a page to read, and each PDF in the
// reader the one-pager and Updates are read in (apps/Papers.tsx). Its icon is on the Home Screen of whoever has
// a folder, and of nobody else (Springboard.tsx).

const README = 'readme'
const FILE = 'f:'

function Gone({ back }: { back?: string }) {
  return (
    <Screen title="Files" tone="grouped" leading={back ? <BackButton label={back} /> : undefined}>
      <Empty icon={<FolderOpen size={40} strokeWidth={1.6} />} title="Nothing here" />
    </Screen>
  )
}

function Folder() {
  const own = useRoomFolder()
  if (!own) return <Gone />
  const { folder } = own
  const count = holds(folder)
  return (
    <Screen title={folder.name} large tone="grouped" className="upp rmp">
      {count === 0 ? (
        <Empty icon={<FolderOpen size={40} strokeWidth={1.6} />} title="Nothing here yet" />
      ) : (
        <List>
          <Section footer={`${count} ${count === 1 ? 'item' : 'items'}`}>
            {folder.readme && (
              <Cell
                lead={
                  <span className="upp-file" aria-hidden>
                    <DocumentIcon />
                  </span>
                }
                title="README"
                chevron
                onClick={() => push(README)}
                className="upp-row"
              />
            )}
            {folder.files.map((file) => (
              <Cell
                key={file.id}
                lead={
                  <span className="upp-file" aria-hidden>
                    <PdfIcon />
                  </span>
                }
                title={file.name}
                subtitle={sizeOf(file.size) || undefined}
                chevron
                onClick={() => push(FILE + file.id)}
                className="upp-row"
              />
            ))}
          </Section>
        </List>
      )}
    </Screen>
  )
}

/** The README, as a page to read. */
function Readme() {
  const own = useRoomFolder()
  if (!own?.folder.readme) return <Gone back="Files" />
  return (
    <Screen title="README" tone="plain" leading={<BackButton label={own.folder.name} />} readable className="rmp-readme">
      <div className="rmp-words" data-room-readme>
        {own.folder.readme}
      </div>
    </Screen>
  )
}

/** A PDF of the folder, in the reader. */
function File({ id }: { id: string }) {
  const own = useRoomFolder()
  const file = own?.folder.files.find((f) => f.id === id) ?? null
  if (!own || !file) return <Gone back="Files" />
  return <Reader paper={roomPaper(file, own.as)} lead={<BackButton label={own.folder.name} />} />
}

export function RoomApp() {
  return <NavStack>{(view) => (view === README ? <Readme /> : view?.startsWith(FILE) ? <File id={view.slice(FILE.length)} /> : <Folder />)}</NavStack>
}

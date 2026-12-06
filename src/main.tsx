import './os/fresh'
import './os/rebuilt'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// The kit's tokens and looks live in the stage's stylesheet; the desktop is
// the stage here, so it is loaded directly.
import './kit/stage.css'
import './styles/base.css'
import './styles/os.css'
import './styles/apps.css'
import './styles/ios.css'
import './styles/phone.css'
import './styles/access.css'
import './styles/theme.css'
import './styles/era-2002.css'
import './styles/era-2002-windows.css'
import './styles/era-2002-apps.css'
import './styles/era-2002-crash.css'
// (what Shrug's team has set in Settings is drawn over the apps' own data before any of them is drawn)
import './content'
import { Desktop } from './os/Desktop'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Desktop />
  </StrictMode>,
)

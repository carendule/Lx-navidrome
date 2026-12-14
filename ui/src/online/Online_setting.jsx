import React from 'react'
import { Title, useNotify, useTranslate } from 'react-admin'
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Radio,
  TextField,
  Typography,
} from '@material-ui/core'
import { makeStyles, useTheme } from '@material-ui/core/styles'
import {
  MdAdd,
  MdCheckCircle,
  MdDeleteOutline,
  MdDragIndicator,
  MdFolder,
  MdHelpOutline,
  MdLibraryMusic,
  MdLink,
  MdSettings,
  MdTextFields,
  MdVpnKey,
} from 'react-icons/md'
import { httpClient } from '../dataProvider'
import {
  EMBED_MODE_DEFAULT,
  EMBED_MODES,
  NAME_TEMPLATE_DEFAULT,
  NAME_TEMPLATE_TOKENS,
  fetchOnlineEmbedMode,
  fetchOnlineNameTemplate,
  saveOnlineEmbedMode,
} from './Online_source_settings_api'

const ONLINE_SOURCE_STATUS_CHANGED_EVENT = 'nd:online-source-status-changed'
const LYRICA_DEFAULT_BASE_URL = 'https://wilooper-lyrica.hf.space'

const useStyles = makeStyles((theme) => ({
  root: {
    marginTop: theme.spacing(2),
  },
  pageTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    marginBottom: theme.spacing(0.5),
  },
  titleIcon: {
    color: theme.palette.primary.main,
  },
  subtitle: {
    color: theme.palette.text.secondary,
    marginBottom: theme.spacing(2),
  },
  badge: {
    fontSize: '0.72rem',
    height: 22,
    marginLeft: theme.spacing(1),
  },
  card: {
    borderRadius: 14,
    border: `1px solid ${theme.palette.divider}`,
    marginBottom: theme.spacing(2),
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    minWidth: 0,
  },
  left: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: theme.spacing(1),
    minWidth: 0,
    flex: 1,
  },
  dragHandle: {
    color: theme.palette.text.disabled,
    marginTop: 2,
    cursor: 'grab',
    touchAction: 'none',
  },
  dragHandleDisabled: {
    cursor: 'not-allowed',
    opacity: 0.35,
  },
  cardDragging: {
    opacity: 0.6,
  },
  cardDropTarget: {
    borderColor: theme.palette.primary.main,
  },
  sourceTitle: {
    fontWeight: 600,
    lineHeight: 1.2,
  },
  sourceMeta: {
    color: theme.palette.text.secondary,
    marginTop: theme.spacing(0.5),
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1),
  },
  statusEnabled: {
    backgroundColor: theme.palette.success.light,
    color: theme.palette.success.contrastText,
    fontWeight: 600,
  },
  statusHealthy: {
    marginLeft: theme.spacing(1),
    backgroundColor: theme.palette.success.main,
    color: theme.palette.common.white,
    fontWeight: 600,
  },
  tags: {
    marginTop: theme.spacing(1.2),
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(0.8),
  },
  tag: {
    height: 22,
    fontSize: '0.72rem',
    borderRadius: 7,
  },
  deleteBtn: {
    color: theme.palette.text.secondary,
  },
  manageCardTitle: {
    fontWeight: 600,
  },
  manageCardSubtitle: {
    color: theme.palette.text.secondary,
    marginTop: theme.spacing(0.4),
  },
  manageButton: {
    borderRadius: 999,
    textTransform: 'none',
    fontWeight: 600,
  },
  addButtonWrap: {
    marginBottom: theme.spacing(2),
  },
  settingsSection: {
    marginBottom: theme.spacing(3),
  },
  settingsTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    marginBottom: theme.spacing(1),
  },
  settingsField: {
    width: '100%',
    marginBottom: theme.spacing(1.5),
  },
  saveButtonWrap: {
    marginBottom: theme.spacing(2),
  },
  // Embed settings description shown under the section title.
  embedHint: {
    color: theme.palette.text.secondary,
    marginBottom: theme.spacing(1.5),
  },
  // Radio option row with wrapping on small screens.
  embedOptionRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(2),
    marginBottom: theme.spacing(1.5),
  },
  // Single radio option style.
  embedOption: {
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 8,
    padding: theme.spacing(0.6, 1.6),
    backgroundColor: 'transparent',
    transition: 'background-color 0.15s, border-color 0.15s',
  },
  // Saving indicator next to submit action.
  embedSaving: {
    marginLeft: theme.spacing(1),
    color: theme.palette.text.secondary,
    fontSize: '0.8rem',
  },
  templateRow: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    padding: theme.spacing(0.8, 1),
    borderRadius: 10,
    border: `1px dashed ${theme.palette.divider}`,
    backgroundColor: 'transparent',
    marginBottom: theme.spacing(0.8),
    minHeight: 40,
    transition: 'background-color 0.15s, border-color 0.15s',
  },
  templateRowDrop: {
    backgroundColor: theme.palette.action.hover,
    borderColor: theme.palette.primary.main,
  },
  templateHint: {
    color: theme.palette.text.secondary,
    fontWeight: 600,
    minWidth: 48,
    flexShrink: 0,
  },
  templateChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(0.8),
    flex: 1,
    minWidth: 0,
    // Smooth re-flow when a chip is being dragged out of (or back
    // into) the row. The 180ms easing matches the chip height so the
    // flex reflow feels like the floating chip is being lifted out
    // of a slot rather than teleported.
    transition: 'min-height 0.18s ease',
  },
  templateChip: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 28,
    paddingLeft: 4,
    paddingRight: 12,
    borderRadius: 14,
    cursor: 'grab',
    userSelect: 'none',
    backgroundColor: theme.palette.action.selected,
    color: theme.palette.text.primary,
    fontSize: '0.8rem',
    lineHeight: 1,
    // The `transform` transition is what the FLIP animation in the
    // layout effect (see useLayoutEffect below) uses to slide chips
    // smoothly from their old position to the new one. The opacity
    // transition covers the brief moment when a chip is being
    // dragged (the source chip is removed from the list, the
    // floating clone takes over visually).
    transition: 'transform 0.18s ease, opacity 0.18s ease',
    willChange: 'transform',
    '&:active': {
      cursor: 'grabbing',
    },
    '&:focus': {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: 2,
    },
  },
  templateChipIcon: {
    width: 18,
    height: 18,
    color: theme.palette.text.disabled,
    marginRight: 2,
    flexShrink: 0,
  },
  templateChipLabel: {
    fontWeight: 500,
  },
  // Floating chip rendered as a fixed-positioned clone that follows
  // the cursor while a real drag is in progress. The original chip is
  // simply *removed* from the list (not replaced with a ghost) so the
  // flex layout reflows the surrounding chips with the 0.18s easing
  // declared on .templateChip — that reflow is the "make room"
  // animation the user asked for.
  templateChipFloating: {
    position: 'fixed',
    zIndex: 1500,
    pointerEvents: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    height: 28,
    paddingLeft: 4,
    paddingRight: 12,
    borderRadius: 14,
    backgroundColor: theme.palette.action.selected,
    color: theme.palette.text.primary,
    fontSize: '0.8rem',
    lineHeight: 1,
    boxShadow: theme.shadows[4],
    transform: 'translate(-50%, -50%)',
  },
  // Entry animation for chips: they slide in from a slight scale +
  // fade so newly added chips (or chips re-entering after a
  // drop) don't pop. `animation-fill-mode: backwards` keeps the
  // element invisible before its animation starts.
  '@keyframes templateChipEnter': {
    from: { opacity: 0, transform: 'scale(0.85)' },
    to: { opacity: 1, transform: 'scale(1)' },
  },
  templateChipEnter: {
    animation: 'templateChipEnter 0.18s ease',
    animationFillMode: 'backwards',
  },
  templateEmpty: {
    color: theme.palette.text.disabled,
    fontStyle: 'italic',
  },
  templateHintNote: {
    color: theme.palette.text.disabled,
    marginTop: theme.spacing(0.5),
  },
  mcpHeaderRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
  },
  mcpHeaderLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
  },
  mcpHelpBtn: {
    color: theme.palette.text.secondary,
  },
  mcpHint: {
    color: theme.palette.text.secondary,
    marginBottom: theme.spacing(1.5),
  },
  mcpWikiText: {
    marginBottom: theme.spacing(1),
    color: theme.palette.text.primary,
    whiteSpace: 'pre-wrap',
  },
}))

const tagColor = (theme, tag) => {
  const map = {
    wy: { bg: '#fde2e2', color: '#a13030' },
    tx: { bg: '#d7f6e8', color: '#1f7a53' },
    kw: { bg: '#fdeccf', color: '#935b00' },
    kg: { bg: '#dfe8ff', color: '#2c4ca3' },
    mg: { bg: '#ffe1ea', color: '#a3335d' },
    git: {
      bg: theme.palette.action.selected,
      color: theme.palette.text.primary,
    },
    qsvip: {
      bg: theme.palette.action.hover,
      color: theme.palette.text.primary,
    },
  }
  return (
    map[tag] || {
      bg: theme.palette.action.hover,
      color: theme.palette.text.secondary,
    }
  )
}

const sourceCodeToLocaleKey = {
  kg: 'kg',
  tx: 'tx',
  wy: 'wy',
  kw: 'kw',
  mg: 'mg',
}

const tokenLabel = (token, translate) => {
  const key = `online.nameTemplate.tokens.${token}`
  switch (token) {
    case 'song_title':
      return translate(key, { _: 'Song title' })
    case 'artist':
      return translate(key, { _: 'Artist' })
    case 'album':
      return translate(key, { _: 'Album' })
    case 'source':
      return translate(key, { _: 'Source' })
    case 'quality':
      return translate(key, { _: 'Quality' })
    default:
      return token
  }
}

// shallowEqualStringArray is used by the name-template auto-save
// gate to avoid POSTing when the new template is byte-identical
// to the previous one. Pointer-equal (same array reference) is
// treated as equal so moveTemplateChip can early-out cheaply
// before doing the network round-trip.
const shallowEqualStringArray = (a, b) => {
  if (a === b) return true
  if (!a || !b || a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

// NAME_TEMPLATE_TOKENS and NAME_TEMPLATE_DEFAULT are now imported
// from ./Online_source_settings_api so the search page can re-use
// them and stay in sync with this page.

// embedModeDefaultLabel is the *fallback* label for the embed-mode
// radios. We only land here when the i18n catalog doesn't carry a
// `online.embedMode.<mode>` key (e.g. the user is running the
// embedded Chinese-only build with a translation key dropped from
// the active locale). The Chinese labels match the user-requested
const embedModeDefaultLabel = (mode) => {
  switch (mode) {
    case 'none':
      return 'Do not embed'
    case 'metadata':
      return 'Embed metadata only'
    case 'all':
      return 'Embed metadata and lyrics'
    default:
      return mode
  }
}

const OnlineSetting = () => {
  const classes = useStyles()
  const theme = useTheme()
  const notify = useNotify()
  const translate = useTranslate()
  const [sources, setSources] = React.useState([])
  const [downloadPath, setDownloadPath] = React.useState('')
  const [savingDownloadPath, setSavingDownloadPath] = React.useState(false)
  const [lyricaBaseURL, setLyricaBaseURL] = React.useState(
    LYRICA_DEFAULT_BASE_URL,
  )
  const [savingLyricaBaseURL, setSavingLyricaBaseURL] = React.useState(false)
  const [mcpToken, setMcpToken] = React.useState('')
  const [savingMcpToken, setSavingMcpToken] = React.useState(false)
  const [mcpWikiOpen, setMcpWikiOpen] = React.useState(false)
  // nameTemplate: chips the user has selected for the download
  // filename template (saved to settings). Defaults to [song title, artist].
  // The "available" row is derived as NAME_TEMPLATE_TOKENS minus
  // nameTemplate, so there is exactly one source of truth.
  const [nameTemplate, setNameTemplate] = React.useState(
    NAME_TEMPLATE_DEFAULT.slice(),
  )
  // embedMode: 3-state toggle for the post-download embed pipeline.
  //   "none"     — leave the audio file untouched.
  //   "metadata" — write cover + tags (title / artist / album / quality).
  //   "all"      — also write lyrics (the lyric merge ships in a
  //                follow-up; the value is wired through and the
  //                server treats it as "metadata" for now).
  // The default mirrors the backend's defaultOnlineEmbedMode, but we
  // also re-fetch on mount so the radio reflects the persisted
  // choice on next page load.
  const [embedMode, setEmbedMode] = React.useState(EMBED_MODE_DEFAULT)
  const [savingEmbedMode, setSavingEmbedMode] = React.useState(false)
  // Mirror the latest value in a ref so the async save closure
  // (which can fire from a useEffect) doesn't read a stale state.
  const embedModeRef = React.useRef(embedMode)
  React.useEffect(() => {
    embedModeRef.current = embedMode
  }, [embedMode])
  const [draggingID, setDraggingID] = React.useState('')
  const [dragOverID, setDragOverID] = React.useState('')
  const [touchDraggingID, setTouchDraggingID] = React.useState('')
  const touchLongPressTimerRef = React.useRef(null)
  const touchPointRef = React.useRef({ x: 0, y: 0 })
  const draggingIDRef = React.useRef('')
  const dragOverIDRef = React.useRef('')
  const dragPlaceAfterRef = React.useRef(false)
  const dragModeRef = React.useRef('')
  const uploadInputRef = React.useRef(null)
  const [uploadingSources, setUploadingSources] = React.useState(null)
  const [urlImportOpen, setUrlImportOpen] = React.useState(false)
  const [urlImportURL, setUrlImportURL] = React.useState('')
  const [urlImportName, setUrlImportName] = React.useState('')
  const [urlImporting, setUrlImporting] = React.useState(false)
  const [urlImportError, setUrlImportError] = React.useState('')

  const loadSources = React.useCallback(() => {
    httpClient('/api/online/source')
      .then(({ json }) => {
        setSources(Array.isArray(json) ? json : [])
      })
      .catch(() => {
        setSources([])
      })
  }, [])

  const loadSettings = React.useCallback(() => {
    // The two settings fields are fetched in parallel — nameTemplate
    // uses the shared helper so the search page and this page agree
    // on what "valid template" means. Suspend auto-save until BOTH
    // the initial load finishes AND the React state setter has
    // settled, so a chip drop that races with the initial load
    // doesn't clobber the server value.
    suspendAutoSaveRef.current = true
    Promise.all([
      httpClient('/api/online/source/settings')
        .then(({ json }) => (json && typeof json === 'object' ? json : {}))
        .catch(() => ({})),
      fetchOnlineNameTemplate(),
      fetchOnlineEmbedMode(),
    ]).then(([settingsJSON, template, mode]) => {
      setDownloadPath(
        typeof settingsJSON?.downloadPath === 'string'
          ? settingsJSON.downloadPath
          : '',
      )
      setLyricaBaseURL(
        typeof settingsJSON?.lyricaBaseURL === 'string' &&
          settingsJSON.lyricaBaseURL.trim()
          ? settingsJSON.lyricaBaseURL.trim()
          : LYRICA_DEFAULT_BASE_URL,
      )
      setMcpToken(
        typeof settingsJSON?.mcpToken === 'string' ? settingsJSON.mcpToken : '',
      )
      setNameTemplate(template)
      setEmbedMode(mode)
      // Re-enable auto-save on the next tick so the state updates
      // we just queued don't accidentally re-POST during the same
      // tick.
      setTimeout(() => {
        suspendAutoSaveRef.current = false
      }, 0)
    })
  }, [])

  // availableTemplate is the read-only complement of nameTemplate,
  // preserving NAME_TEMPLATE_TOKENS order so the UI is stable.
  const availableTemplate = React.useMemo(
    () => NAME_TEMPLATE_TOKENS.filter((t) => !nameTemplate.includes(t)),
    [nameTemplate],
  )

  // moveTemplateChip moves `clip` from `from` row to `toRow` at
  // `toIndex`. The index is the *slot* in the destination list, i.e.
  // 0 means "at the very start" and array.length means "appended at
  // the end". A `null` index is treated as "append to end".
  //
  // Same-row reorders within the available row are ignored (the
  // available row is rendered in NAME_TEMPLATE_TOKENS order for
  // stability). The selected row IS reorderable because its order is
  // the filename template the user cares about.
  // Auto-save support for the name template. The chip UI persists
  // the user's selected order as soon as they drop a chip (no
  // "Save" button is wired to it). The Download-Path save button
  // only persists `downloadPath` and reads the server-authoritative
  // name template back; it does not write nameTemplate.
  //
  // suspendAutoSaveRef is true during the initial load (so the
  // value we just received from the server doesn't immediately get
  // echoed back), and during the brief window after the Download
  // Path save when the server echoes the new template — both
  // cases would otherwise cause a redundant round-trip.
  const suspendAutoSaveRef = React.useRef(true)

  const persistNameTemplate = React.useCallback(
    (template) => {
      if (suspendAutoSaveRef.current) return
      httpClient('/api/online/source/settings', {
        method: 'POST',
        body: JSON.stringify({ nameTemplate: template }),
        headers: new Headers({ 'Content-Type': 'application/json' }),
      }).catch(() => {
        notify('Failed to save filename template order', 'warning')
      })
    },
    [notify],
  )

  const moveTemplateChip = React.useCallback(
    (clip, from, toRow, toIndex) => {
      if (!NAME_TEMPLATE_TOKENS.includes(clip)) return
      if (from === 'available' && toRow === 'available') return
      if (!toRow) return

      const insertAt = (row, idx) => {
        if (idx == null) return row.length
        return Math.max(0, Math.min(idx, row.length))
      }

      let next = null
      if (from === toRow) {
        // selected → selected: reorder within nameTemplate at toIndex
        const without = nameTemplate.filter((c) => c !== clip)
        const idx = insertAt(without, toIndex)
        without.splice(idx, 0, clip)
        next = without
      } else if (from === 'selected' && toRow === 'available') {
        // available row is read-only; we just need to remove `clip`
        // from the selected row.
        next = nameTemplate.filter((c) => c !== clip)
      } else {
        // from === 'available' && toRow === 'selected'
        const cloned = nameTemplate.slice()
        const idx = insertAt(cloned, toIndex)
        cloned.splice(idx, 0, clip)
        next = cloned
      }
      if (next && !shallowEqualStringArray(next, nameTemplate)) {
        setNameTemplate(next)
        persistNameTemplate(next)
      }
    },
    [nameTemplate, persistNameTemplate],
  )

  React.useEffect(() => {
    loadSources()
    loadSettings()
  }, [loadSources, loadSettings])

  const notifyOnlineSourceStatusChanged = React.useCallback(() => {
    window.dispatchEvent(new Event(ONLINE_SOURCE_STATUS_CHANGED_EVENT))
  }, [])

  const handleToggle = React.useCallback(
    (item) => {
      httpClient(`/api/online/source/${encodeURIComponent(item.id)}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ enabled: !item.enabled }),
        headers: new Headers({ 'Content-Type': 'application/json' }),
      })
        .then(() => {
          loadSources()
          notifyOnlineSourceStatusChanged()
        })
        .catch(() => {
          notify(
            translate('online.sourceToggleFailed', {
              _: 'Failed to change source status',
            }),
            'warning',
          )
        })
    },
    [loadSources, notify, notifyOnlineSourceStatusChanged, translate],
  )

  const handleDelete = React.useCallback(
    (item) => {
      httpClient(`/api/online/source/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      })
        .then(() => {
          loadSources()
          notifyOnlineSourceStatusChanged()
        })
        .catch(() => {
          notify(
            translate('online.sourceDeleteFailed', {
              _: 'Failed to delete source',
            }),
            'warning',
          )
        })
    },
    [loadSources, notify, notifyOnlineSourceStatusChanged, translate],
  )

  const handlePickUpload = React.useCallback(() => {
    if (uploadInputRef.current) {
      uploadInputRef.current.click()
    }
  }, [])

  const handleSaveDownloadPath = React.useCallback(() => {
    setSavingDownloadPath(true)
    // The Download-Path save is intentionally a downloadPath-only
    // write: the chip template is auto-persisted on drop. We
    // suspend auto-save for the duration of the request to avoid a
    // race where a chip drop in the middle of this request would
    // clobber the server's nameTemplate value, then the server
    // response would echo back the (now stale) nameTemplate
    // bundled with downloadPath.
    suspendAutoSaveRef.current = true
    httpClient('/api/online/source/settings', {
      method: 'POST',
      body: JSON.stringify({ downloadPath }),
      headers: new Headers({ 'Content-Type': 'application/json' }),
    })
      .then(({ json }) => {
        setDownloadPath(
          typeof json?.downloadPath === 'string' ? json.downloadPath : '',
        )
        if (Array.isArray(json?.nameTemplate) && json.nameTemplate.length > 0) {
          setNameTemplate(json.nameTemplate)
        }
        notify('Download path saved', 'info')
      })
      .catch(() => {
        notify('Failed to save download path', 'warning')
      })
      .finally(() => {
        setSavingDownloadPath(false)
        setTimeout(() => {
          suspendAutoSaveRef.current = false
        }, 0)
      })
  }, [downloadPath, notify])

  const handleSaveLyricaBaseURL = React.useCallback(() => {
    setSavingLyricaBaseURL(true)
    httpClient('/api/online/source/settings', {
      method: 'POST',
      body: JSON.stringify({
        lyricaBaseURL: lyricaBaseURL || LYRICA_DEFAULT_BASE_URL,
      }),
      headers: new Headers({ 'Content-Type': 'application/json' }),
    })
      .then(({ json }) => {
        const persisted =
          typeof json?.lyricaBaseURL === 'string' && json.lyricaBaseURL.trim()
            ? json.lyricaBaseURL.trim()
            : LYRICA_DEFAULT_BASE_URL
        setLyricaBaseURL(persisted)
        notify(
          translate('online.lyricaBaseURLSaved', {
            _: 'Lyrica address saved',
          }),
          'info',
        )
      })
      .catch(() => {
        notify(
          translate('online.lyricaBaseURLSaveFailed', {
            _: 'Failed to save Lyrica address',
          }),
          'warning',
        )
      })
      .finally(() => {
        setSavingLyricaBaseURL(false)
      })
  }, [lyricaBaseURL, notify, translate])

  const handleSaveMcpToken = React.useCallback(() => {
    setSavingMcpToken(true)
    httpClient('/api/online/source/settings', {
      method: 'POST',
      body: JSON.stringify({ mcpToken }),
      headers: new Headers({ 'Content-Type': 'application/json' }),
    })
      .then(({ json }) => {
        const persisted =
          typeof json?.mcpToken === 'string' ? json.mcpToken : ''
        setMcpToken(persisted)
        notify(
          translate('online.mcpTokenSaved', {
            _: 'MCP token saved',
          }),
          'info',
        )
      })
      .catch(() => {
        notify(
          translate('online.mcpTokenSaveFailed', {
            _: 'Failed to save MCP token',
          }),
          'warning',
        )
      })
      .finally(() => {
        setSavingMcpToken(false)
      })
  }, [mcpToken, notify, translate])

  // handleEmbedModeChange is the radio onChange callback for the
  // "Metadata embedding settings" section. The user-facing flow is:
  //
  //   1. User clicks a radio; we update the local state immediately
  //      so the UI feels instant (the radio flips before the network
  //      round-trip completes).
  //   2. We POST the new mode; the saveOnlineEmbedMode helper
  //      re-fetches the current downloadPath + nameTemplate and
  //      patches only the embedMode in the payload so we never
  //      clobber the user's other choices.
  //   3. The server response carries the sanitized EmbedMode; if
  //      it's different from what we just sent (e.g. a typo, a
  //      server-side default), we snap the radio to the
  //      server-authoritative value so the UI can never disagree
  //      with the persisted state.
  //
  // We do not suspend auto-save here because the embed mode is
  // owned entirely by this section — a concurrent chip drop can
  // safely merge with the embed mode save in either order.
  const handleEmbedModeChange = React.useCallback(
    (event) => {
      const next = event?.target?.value
      if (!next || !EMBED_MODES.includes(next)) return
      setEmbedMode(next)
      embedModeRef.current = next
      setSavingEmbedMode(true)
      saveOnlineEmbedMode(next)
        .then((persisted) => {
          if (persisted && persisted !== next) {
            setEmbedMode(persisted)
            embedModeRef.current = persisted
          }
          notify('Embedding settings saved', 'info')
        })
        .catch(() => {
          notify('Failed to save embedding settings', 'warning')
        })
        .finally(() => {
          setSavingEmbedMode(false)
        })
    },
    [notify],
  )

  // Self-implemented mouse drag for the name-template chips. We don't
  // use the HTML5 drag-and-drop API because MUI v4's Chip wrapper
  // swallows the `draggable` prop, and React 17+ does not consistently
  // expose the live DataTransfer on synthetic drag events. Instead we
  // implement the same behavior natively:
  //
  //   1. mousedown on a chip arms the drag; the original chip stays
  //      in its slot, becoming a transparent "ghost" placeholder so
  //      its slot in the flex layout is preserved.
  //   2. once the cursor moves past a small threshold a floating
  //      clone of the chip is rendered as a fixed-positioned
  //      element that follows the cursor / finger.
  //   3. on every mousemove we resolve both the destination row and
  //      the precise insertion index by comparing the cursor x to
  //      each candidate chip's horizontal center; an insertion
  //      indicator line is rendered at that slot.
  //   4. on mouseup we commit the move at the resolved index and
  //      hide the floating chip + insertion indicator.
  //
  // Touch events are synthesized to mouse by the browser, so this
  // works on mobile without an explicit touch code path.
  const templateDragRef = React.useRef({
    clip: '',
    fromRow: '',
    pending: false,
    started: false,
    startX: 0,
    startY: 0,
    dropTarget: { row: '', index: 0 },
  })
  const [templateFloating, setTemplateFloating] = React.useState({
    clip: '',
    fromRow: '',
    x: 0,
    y: 0,
  })

  const handleTemplateChipMouseDown = React.useCallback(
    (event, clip, fromRow) => {
      if (event.button !== 0) return
      event.preventDefault()
      const ref = templateDragRef.current
      ref.clip = clip
      ref.fromRow = fromRow
      ref.pending = true
      ref.started = false
      ref.startX = event.clientX
      ref.startY = event.clientY
    },
    [],
  )

  // Compute the destination row + index for the current cursor
  // position. We walk up from elementFromPoint until we find a node
  // carrying `data-template-row` (the row container) or
  // `data-template-chip` (a chip slot). For chips we compare the
  // cursor x to the chip's horizontal midpoint to decide whether the
  // insertion should land *before* or *after* it. For empty rows we
  // return index 0 (only slot available).
  const resolveTemplateDropTarget = React.useCallback((clientX, clientY) => {
    let el = document.elementFromPoint(clientX, clientY)
    let rowNode = null
    let chipNode = null
    // Walk up to find the nearest row and chip (if any).
    let node = el
    while (node && node !== document.body) {
      if (
        !rowNode &&
        node.getAttribute &&
        node.getAttribute('data-template-row')
      ) {
        rowNode = node
      }
      if (
        !chipNode &&
        node.getAttribute &&
        node.getAttribute('data-template-chip')
      ) {
        chipNode = node
      }
      if (rowNode && chipNode) break
      node = node.parentElement
    }
    if (!rowNode) return { row: '', index: 0 }

    const row = rowNode.getAttribute('data-template-row')
    if (!chipNode) {
      // Empty row (no chips) — the only valid slot is index 0.
      return { row, index: 0 }
    }

    // Walk into the chip's children to find its inner padding box so
    // we compare against the actual content area, not the outer DOM
    // node which can be slightly larger.
    const rect = chipNode.getBoundingClientRect()
    const midX = rect.left + rect.width / 2
    const indexAttr = Number(chipNode.getAttribute('data-template-index'))
    // If the dragged chip itself is the one under the cursor, the
    // nearest "external" slot is the one *after* it (or before, both
    // produce the same effective position). We bias toward "after"
    // so the floating chip feels like it's been "lifted and dropped
    // back" rather than flickered.
    const draggedClip = templateDragRef.current.clip
    const isSelf =
      chipNode.getAttribute('data-template-chip') === draggedClip &&
      templateDragRef.current.fromRow === row
    if (isSelf) {
      return { row, index: indexAttr + 1 }
    }
    return {
      row,
      index: clientX < midX ? indexAttr : indexAttr + 1,
    }
  }, [])

  React.useEffect(() => {
    const DRAG_THRESHOLD = 4

    const onMouseMove = (event) => {
      const ref = templateDragRef.current
      if (!ref.pending) return
      if (!ref.started) {
        const dx = event.clientX - ref.startX
        const dy = event.clientY - ref.startY
        if (dx * dx + dy * dy < DRAG_THRESHOLD * DRAG_THRESHOLD) return
        ref.started = true
        setTemplateFloating({
          clip: ref.clip,
          fromRow: ref.fromRow,
          x: event.clientX,
          y: event.clientY,
        })
      }
      // Always update the floating chip position; the React state
      // setter is cheap and the floating chip is a single small DOM
      // node, so per-event updates don't cause noticeable jank.
      setTemplateFloating((prev) =>
        prev.x === event.clientX && prev.y === event.clientY
          ? prev
          : { ...prev, x: event.clientX, y: event.clientY },
      )
      const target = resolveTemplateDropTarget(event.clientX, event.clientY)
      templateDragRef.current.dropTarget = target
    }

    const onMouseUp = () => {
      const ref = templateDragRef.current
      if (!ref.pending) return
      const wasStarted = ref.started
      const { clip, fromRow, dropTarget: target } = ref
      ref.clip = ''
      ref.fromRow = ''
      ref.pending = false
      ref.started = false
      ref.dropTarget = { row: '', index: 0 }
      setTemplateFloating({ clip: '', fromRow: '', x: 0, y: 0 })
      if (wasStarted && clip && target.row) {
        // Adjust the target index when the source row is the same as
        // the destination row: removing the source chip first means
        // the slot at the original index is "after" the dragged chip
        // in the final array, not the position the user saw mid-drag.
        let insertAt = target.index
        if (target.row === fromRow) {
          const fromIndex = nameTemplate.indexOf(clip)
          if (fromIndex >= 0 && fromIndex < insertAt) {
            insertAt -= 1
          }
        }
        moveTemplateChip(clip, fromRow, target.row, insertAt)
      }
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
    // We intentionally do not depend on `nameTemplate` or
    // `templateDropTarget` here — the handler reads them via the
    // ref-like state closure, and the effect would otherwise be
    // re-bound on every state change. Instead we read `nameTemplate`
    // directly via the closure (it stays current) and capture the
    // latest `templateDropTarget` in the ref-bound handler scope.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moveTemplateChip, resolveTemplateDropTarget])

  const handleUploadChange = React.useCallback(
    async (event) => {
      const files = Array.from(event.target.files || [])
      event.target.value = ''
      if (files.length === 0) return

      const failures = []
      try {
        for (const [index, file] of files.entries()) {
          setUploadingSources({
            current: index + 1,
            total: files.length,
            filename: file.name,
          })
          try {
            if (!file.name.toLowerCase().endsWith('.js')) {
              throw new Error('Only .js files are supported')
            }

            const content = await file.text()
            const uploadScript = async (allowUnsafeVM = false) => {
              const controller = new AbortController()
              const timer = setTimeout(() => controller.abort(), 30000)
              let json
              try {
                const response = await httpClient('/api/online/source/upload', {
                  method: 'POST',
                  body: JSON.stringify({
                    filename: file.name,
                    content,
                    allowUnsafeVM,
                  }),
                  headers: new Headers({ 'Content-Type': 'application/json' }),
                  signal: controller.signal,
                })
                json = response.json
              } catch (error) {
                if (controller.signal.aborted) {
                  throw new Error(
                    translate('online.sourceUploadTimeout', {
                      _: 'Import request timed out; refresh the list before retrying',
                    }),
                  )
                }
                throw error
              } finally {
                clearTimeout(timer)
              }

              if (json && json.success === false) {
                if (json.requireUnsafe && !json.disabledVM && !allowUnsafeVM) {
                  const confirmed = window.confirm(
                    `${file.name}\n\n${json.message || 'This script requires native VM mode and may introduce security risks. Continue?'}`,
                  )
                  if (!confirmed) return null
                  return uploadScript(true)
                }
                throw new Error(
                  json.message ||
                    (json.disabledVM
                      ? 'Native VM mode is disabled on the server'
                      : 'Script parse failed'),
                )
              }
              if (!json?.id) throw new Error('Invalid upload response')
              return json
            }

            const json = await uploadScript()
            if (!json) continue
            setSources((prev) => [
              ...prev.filter((item) => item.id !== json.id),
              json,
            ])
            notifyOnlineSourceStatusChanged()
          } catch (e) {
            // eslint-disable-next-line no-console
            console.error('Script import failed', {
              filename: file.name,
              error: e,
            })
            failures.push(
              `${file.name}: ${e?.message || 'Script parse failed'}`,
            )
          }
        }
        if (failures.length > 0) {
          notify(
            translate('online.sourceUploadFailed', {
              _: 'Failed to import: %{files}',
              files: failures.join('; '),
            }),
            'warning',
          )
        }
      } finally {
        setUploadingSources(null)
      }
    },
    [notify, notifyOnlineSourceStatusChanged, translate],
  )

  const closeUrlImport = React.useCallback(() => {
    if (urlImporting) return
    setUrlImportOpen(false)
    setUrlImportURL('')
    setUrlImportName('')
    setUrlImportError('')
  }, [urlImporting])

  const describeUrlImportError = React.useCallback(
    (json) => {
      const stage = json?.stage || 'unknown'
      const defaults = {
        invalid_url:
          'Invalid URL: only complete http:// or https:// links are supported',
        redirect: 'Redirect rejected: too many redirects or unsupported target',
        timeout: 'Download timed out',
        network: 'Network error while downloading the script',
        unauthorized:
          'Access denied (HTTP %{status}); the key or token in the link may be invalid or expired',
        http_status: 'Download failed (HTTP %{status})',
        too_large: 'The script is too large',
        not_script:
          'The link did not return a JavaScript file; check the link, key or token',
        validation: 'The script could not be loaded',
        unsafe_vm: 'Native VM mode is disabled on the server',
        save: 'Could not save the imported source',
        unknown: 'Import failed',
      }
      const summary = translate(`online.urlImportStage.${stage}`, {
        _: defaults[stage] || defaults.unknown,
        status: json?.status || '',
      })
      const detail = json?.message
      return detail && stage !== 'unauthorized' && stage !== 'http_status'
        ? `${summary}: ${detail}`
        : summary
    },
    [translate],
  )

  const handleUrlImport = React.useCallback(async () => {
    const url = urlImportURL.trim()
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setUrlImportError(describeUrlImportError({ stage: 'invalid_url' }))
      return
    }
    setUrlImporting(true)
    setUrlImportError('')

    const importScript = async (allowUnsafeVM = false) => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 45000)
      let json
      try {
        const response = await httpClient('/api/online/source/import', {
          method: 'POST',
          body: JSON.stringify({
            url,
            filename: urlImportName.trim(),
            allowUnsafeVM,
          }),
          headers: new Headers({ 'Content-Type': 'application/json' }),
          signal: controller.signal,
        })
        json = response.json
      } catch (error) {
        if (controller.signal.aborted) {
          throw new Error(
            translate('online.sourceUploadTimeout', {
              _: 'Import request timed out; refresh the list before retrying',
            }),
          )
        }
        throw new Error(
          error?.body?.message ||
            (typeof error?.body === 'string' ? error.body : '') ||
            error?.message ||
            describeUrlImportError({ stage: 'unknown' }),
        )
      } finally {
        clearTimeout(timer)
      }

      if (json && json.success === false) {
        if (json.requireUnsafe && !json.disabledVM && !allowUnsafeVM) {
          const confirmed = window.confirm(
            json.message ||
              'This script requires native VM mode and may introduce security risks. Continue?',
          )
          if (!confirmed) return null
          return importScript(true)
        }
        throw new Error(describeUrlImportError(json))
      }
      if (!json?.id)
        throw new Error(describeUrlImportError({ stage: 'unknown' }))
      return json
    }

    try {
      const json = await importScript()
      if (!json) return
      setSources((prev) => [
        ...prev.filter((item) => item.id !== json.id),
        json,
      ])
      notifyOnlineSourceStatusChanged()
      notify(
        translate('online.urlImportSuccess', {
          _: 'Imported source: %{name}',
          name: json.name || json.id,
        }),
        'info',
      )
      setUrlImportOpen(false)
      setUrlImportURL('')
      setUrlImportName('')
    } catch (e) {
      setUrlImportError(
        e?.message || describeUrlImportError({ stage: 'unknown' }),
      )
    } finally {
      setUrlImporting(false)
    }
  }, [
    describeUrlImportError,
    notify,
    notifyOnlineSourceStatusChanged,
    translate,
    urlImportName,
    urlImportURL,
  ])

  const displaySources = React.useMemo(() => {
    const list = Array.isArray(sources) ? [...sources] : []
    const enabled = list.filter((item) => item.enabled)
    const disabled = list.filter((item) => !item.enabled)

    enabled.sort((a, b) => {
      const left = Number(a.enabledOrder) || Number.MAX_SAFE_INTEGER
      const right = Number(b.enabledOrder) || Number.MAX_SAFE_INTEGER
      if (left !== right) return left - right
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
    })

    return [...enabled, ...disabled]
  }, [sources])

  const reorderEnabledSources = React.useCallback(
    (dragID, targetID, placeAfter = false) => {
      if (!dragID || !targetID || dragID === targetID) return

      const enabledIDs = displaySources
        .filter((item) => item.enabled)
        .map((item) => item.id)
      const fromIndex = enabledIDs.indexOf(dragID)
      if (fromIndex < 0) return

      const nextIDs = [...enabledIDs]
      const [moved] = nextIDs.splice(fromIndex, 1)
      const targetIndex = nextIDs.indexOf(targetID)
      if (targetIndex < 0) return
      const insertIndex = placeAfter ? targetIndex + 1 : targetIndex
      nextIDs.splice(
        Math.max(0, Math.min(nextIDs.length, insertIndex)),
        0,
        moved,
      )

      const enabledMap = new Map(
        displaySources
          .filter((item) => item.enabled)
          .map((item) => [item.id, item]),
      )
      const disabled = displaySources.filter((item) => !item.enabled)
      const reorderedEnabled = nextIDs.map((id, idx) => ({
        ...enabledMap.get(id),
        enabledOrder: idx + 1,
      }))
      setSources([...reorderedEnabled, ...disabled])

      httpClient('/api/online/source/reorder', {
        method: 'POST',
        body: JSON.stringify({ sourceIds: nextIDs }),
        headers: new Headers({ 'Content-Type': 'application/json' }),
      })
        .then(() => {
          loadSources()
        })
        .catch(() => {
          loadSources()
          notify('Failed to save source order', 'warning')
        })
    },
    [displaySources, loadSources, notify],
  )

  const clearTouchLongPressTimer = React.useCallback(() => {
    if (touchLongPressTimerRef.current) {
      window.clearTimeout(touchLongPressTimerRef.current)
      touchLongPressTimerRef.current = null
    }
  }, [])

  const handleCardMouseEnter = React.useCallback((event, item) => {
    if (!draggingIDRef.current || !item.enabled) return
    dragOverIDRef.current = item.id
    setDragOverID(item.id)
  }, [])

  const commitPointerDrag = React.useCallback(() => {
    const dragID = draggingIDRef.current
    const targetID = dragOverIDRef.current
    if (dragID && targetID && dragID !== targetID) {
      reorderEnabledSources(dragID, targetID, dragPlaceAfterRef.current)
    }

    draggingIDRef.current = ''
    dragOverIDRef.current = ''
    dragPlaceAfterRef.current = false
    dragModeRef.current = ''
    setDraggingID('')
    setTouchDraggingID('')
    setDragOverID('')
  }, [reorderEnabledSources])

  const handleMouseDragStart = React.useCallback((event, item) => {
    if (!item.enabled) return
    event.preventDefault()
    draggingIDRef.current = item.id
    dragOverIDRef.current = item.id
    dragPlaceAfterRef.current = false
    dragModeRef.current = 'mouse'
    setDraggingID(item.id)
    setDragOverID(item.id)
  }, [])

  const handleMouseMove = React.useCallback((event) => {
    if (dragModeRef.current !== 'mouse' || !draggingIDRef.current) return
    const element = document.elementFromPoint(event.clientX, event.clientY)
    if (!element) return

    let el = element
    while (el && el !== document.body) {
      const sid = el.getAttribute && el.getAttribute('data-source-id')
      if (sid) {
        if (el.getAttribute('data-enabled') === 'true') {
          dragOverIDRef.current = sid
          setDragOverID(sid)
          const rect = el.getBoundingClientRect()
          dragPlaceAfterRef.current = event.clientY > rect.top + rect.height / 2
        }
        break
      }
      el = el.parentElement
    }
  }, [])

  const handleMouseUp = React.useCallback(() => {
    if (dragModeRef.current !== 'mouse') return
    commitPointerDrag()
  }, [commitPointerDrag])

  const handleTouchStart = React.useCallback(
    (event, item) => {
      if (!item.enabled) return
      const touch = event.touches && event.touches[0]
      if (!touch) return

      touchPointRef.current = { x: touch.clientX, y: touch.clientY }
      clearTouchLongPressTimer()
      touchLongPressTimerRef.current = window.setTimeout(() => {
        draggingIDRef.current = item.id
        dragOverIDRef.current = item.id
        dragPlaceAfterRef.current = false
        dragModeRef.current = 'touch'
        setDraggingID(item.id)
        setTouchDraggingID(item.id)
        setDragOverID(item.id)
      }, 280)
    },
    [clearTouchLongPressTimer],
  )

  const handleTouchMove = React.useCallback(
    (event) => {
      const touch = event.touches && event.touches[0]
      if (!touch) return

      touchPointRef.current = { x: touch.clientX, y: touch.clientY }
      if (!touchDraggingID) return
      event.preventDefault()

      const element = document.elementFromPoint(touch.clientX, touch.clientY)
      if (element) {
        let el = element
        while (el && el !== document.body) {
          const sid = el.getAttribute && el.getAttribute('data-source-id')
          if (sid) {
            if (el.getAttribute('data-enabled') === 'true') {
              dragOverIDRef.current = sid
              setDragOverID(sid)
              const rect = el.getBoundingClientRect()
              dragPlaceAfterRef.current =
                touch.clientY > rect.top + rect.height / 2
            }
            break
          }
          el = el.parentElement
        }
      }
    },
    [touchDraggingID],
  )

  const handleTouchEnd = React.useCallback(() => {
    clearTouchLongPressTimer()
    if (dragModeRef.current === 'touch') {
      commitPointerDrag()
      return
    }
    setTouchDraggingID('')
    setDragOverID('')
  }, [clearTouchLongPressTimer, commitPointerDrag])

  React.useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [handleMouseMove, handleMouseUp])

  React.useEffect(
    () => () => clearTouchLongPressTimer(),
    [clearTouchLongPressTimer],
  )

  // FLIP animation for chip list reflow. The technique: right before
  // React commits the next render we snapshot every chip's bounding
  // rect; after the DOM has been updated we read the new rects,
  // compute the per-chip delta, and apply `transform: translate(dx,
  // dy)` synchronously to put each chip back where it was — then on
  // the very next animation frame we remove the transform, and the
  // browser animates the chip from its old visual position to the
  // new one with the existing 0.18s ease transition declared on
  // .templateChip. The net effect is that when the user drops a
  // chip, every other chip glides into its new slot rather than
  // teleporting.
  const chipRectsRef = React.useRef(new Map())
  const flipPendingRef = React.useRef(false)

  // Schedule a flip right before React commits the next DOM update
  // caused by a nameTemplate/availableTemplate change. We use a
  // layout effect that depends on the chip lists, so it runs
  // *synchronously after* React has applied the DOM mutation but
  // *before* the browser paints. The "previous frame" rects are
  // still in chipRectsRef.current, so we set flipPendingRef to true
  // and let the unconditional layout effect below perform the
  // animation on the same tick.
  const previousNameTemplateRef = React.useRef(nameTemplate)
  const previousAvailableRef = React.useRef(availableTemplate)
  React.useLayoutEffect(() => {
    if (
      previousNameTemplateRef.current !== nameTemplate ||
      previousAvailableRef.current !== availableTemplate
    ) {
      flipPendingRef.current = true
      previousNameTemplateRef.current = nameTemplate
      previousAvailableRef.current = availableTemplate
    }
  }, [nameTemplate, availableTemplate])

  // Perform the FLIP animation. Runs after every render; if no flip
  // is pending, just snapshot the current rects for the next round.
  React.useLayoutEffect(() => {
    const nodes = document.querySelectorAll('[data-template-chip]')
    const newRects = new Map()
    nodes.forEach((node) => {
      const key = node.getAttribute('data-template-row')
      const clip = node.getAttribute('data-template-chip')
      if (!key || !clip) return
      newRects.set(`${key}:${clip}`, node.getBoundingClientRect())
    })

    if (flipPendingRef.current) {
      const FLIP_DURATION = 180
      nodes.forEach((node) => {
        const key = node.getAttribute('data-template-row')
        const clip = node.getAttribute('data-template-chip')
        if (!key || !clip) return
        const fullKey = `${key}:${clip}`
        const oldRect = chipRectsRef.current.get(fullKey)
        const newRect = newRects.get(fullKey)
        if (!oldRect || !newRect) return
        const dx = oldRect.left - newRect.left
        const dy = oldRect.top - newRect.top
        if (dx === 0 && dy === 0) return
        // Invert: jump the chip back to its old position, then let
        // the CSS transition carry it to the new (untransformed)
        // position. The transition is declared on .templateChip so
        // we don't need to set it here.
        node.style.transform = `translate(${dx}px, ${dy}px)`
        node.style.transition = 'none'
        // Force layout flush so the next frame starts from the
        // transformed state, then on the next animation frame
        // release the transform.
        // Reading getBoundingClientRect here is intentional — the
        // side effect (forcing layout) is the whole point of the
        // call. The result is discarded.
        void node.getBoundingClientRect()
        requestAnimationFrame(() => {
          node.style.transition = ''
          node.style.transform = ''
        })
        // Best-effort cleanup after the animation in case the inline
        // transition override was preserved.
        setTimeout(() => {
          node.style.transition = ''
        }, FLIP_DURATION + 50)
      })
      flipPendingRef.current = false
    }

    // Snapshot the current rects so the *next* flip can compare
    // against them. This runs every render so the snapshot stays
    // current.
    chipRectsRef.current = newRects
  })

  const toDisplaySize = (size) => {
    const num = Number(size)
    if (!Number.isFinite(num) || num <= 0) return '0 KB'
    if (num < 1024) return `${num} B`
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
    return `${(num / 1024 / 1024).toFixed(1)} MB`
  }

  return (
    <div className={classes.root}>
      <Title
        title={'Navidrome - ' + translate('menu.online', { _: 'Online' })}
      />
      <div className={classes.settingsSection}>
        <div className={classes.settingsTitle}>
          <MdFolder className={classes.titleIcon} size={20} />
          <Typography variant="h6">
            {translate('online.downloadPathTitle', {
              _: 'Download Path Settings',
            })}
          </Typography>
        </div>
        <TextField
          className={classes.settingsField}
          variant="outlined"
          size="small"
          label={translate('online.downloadPathLabel', { _: 'Download Path' })}
          value={downloadPath}
          onChange={(event) => setDownloadPath(event.target.value)}
          placeholder={translate('online.downloadPathPlaceholder', {
            _: 'Enter download path',
          })}
        />
        <div className={classes.saveButtonWrap}>
          <Button
            variant="contained"
            color="primary"
            className={classes.manageButton}
            onClick={handleSaveDownloadPath}
            disabled={savingDownloadPath}
          >
            {translate('online.saveDownloadPath', { _: 'Save' })}
          </Button>
        </div>
      </div>

      <div className={classes.settingsSection}>
        <div className={classes.settingsTitle}>
          <MdLibraryMusic className={classes.titleIcon} size={20} />
          <Typography variant="h6">
            {translate('online.embedModeTitle', {
              _: 'Metadata Embedding Settings',
            })}
          </Typography>
        </div>
        <Typography variant="body2" className={classes.embedHint}>
          {translate('online.embedModeHint', {
            _: 'Choose whether downloaded files should include metadata and lyrics',
          })}
        </Typography>
        <div className={classes.embedOptionRow}>
          {EMBED_MODES.map((mode) => (
            <FormControlLabel
              key={mode}
              className={classes.embedOption}
              value={mode}
              control={<Radio color="primary" size="small" />}
              label={translate(`online.embedMode.${mode}`, {
                _: embedModeDefaultLabel(mode),
              })}
              checked={embedMode === mode}
              onChange={handleEmbedModeChange}
              disabled={savingEmbedMode}
            />
          ))}
        </div>
        {savingEmbedMode && (
          <Typography variant="caption" className={classes.embedSaving}>
            {translate('online.embedModeSaving', { _: 'Saving...' })}
          </Typography>
        )}
      </div>

      <div className={classes.settingsSection}>
        <div className={classes.settingsTitle}>
          <MdTextFields className={classes.titleIcon} size={20} />
          <Typography variant="h6">
            {translate('online.nameTemplateTitle', {
              _: 'Download Name Settings',
            })}
          </Typography>
        </div>
        <div className={classes.templateRow} data-template-row="available">
          <Typography variant="caption" className={classes.templateHint}>
            {translate('online.nameTemplateAvailable', { _: 'Available:' })}
          </Typography>
          <div className={classes.templateChips}>
            {availableTemplate.map((clip, index) => (
              <div
                key={clip}
                role="button"
                tabIndex={0}
                className={classes.templateChip}
                data-template-row="available"
                data-template-chip={clip}
                data-template-index={index}
                onMouseDown={(event) =>
                  handleTemplateChipMouseDown(event, clip, 'available')
                }
              >
                <MdDragIndicator className={classes.templateChipIcon} />
                <span className={classes.templateChipLabel}>
                  {tokenLabel(clip, translate)}
                </span>
              </div>
            ))}
            {availableTemplate.length === 0 && (
              <Typography variant="caption" className={classes.templateEmpty}>
                {translate('online.nameTemplateEmpty', { _: '(All selected)' })}
              </Typography>
            )}
          </div>
        </div>
        <div className={classes.templateRow} data-template-row="selected">
          <Typography variant="caption" className={classes.templateHint}>
            {translate('online.nameTemplateSelected', { _: 'Selected:' })}
          </Typography>
          <div className={classes.templateChips}>
            {nameTemplate.map((clip, index) => (
              <div
                key={clip}
                role="button"
                tabIndex={0}
                className={classes.templateChip}
                data-template-row="selected"
                data-template-chip={clip}
                data-template-index={index}
                onMouseDown={(event) =>
                  handleTemplateChipMouseDown(event, clip, 'selected')
                }
              >
                <MdDragIndicator className={classes.templateChipIcon} />
                <span className={classes.templateChipLabel}>
                  {tokenLabel(clip, translate)}
                </span>
              </div>
            ))}
            {nameTemplate.length === 0 && (
              <Typography variant="caption" className={classes.templateEmpty}>
                {translate('online.nameTemplateNoneSelected', {
                  _: '(Drag at least one token from available row)',
                })}
              </Typography>
            )}
          </div>
        </div>
        <Typography variant="caption" className={classes.templateHintNote}>
          {translate('online.nameTemplateHint', {
            _: 'Tip: drag tokens between rows. Selected-row order is used as filename template and saved automatically.',
          })}
        </Typography>
      </div>

      <div className={classes.settingsSection}>
        <div className={classes.settingsTitle}>
          <MdLibraryMusic className={classes.titleIcon} size={20} />
          <Typography variant="h6">
            {translate('online.lyricaSettingsTitle', {
              _: 'Lyrica Settings',
            })}
          </Typography>
        </div>
        <TextField
          className={classes.settingsField}
          variant="outlined"
          size="small"
          label={translate('online.lyricaBaseURLLabel', {
            _: 'Lyrica Base URL',
          })}
          value={lyricaBaseURL}
          onChange={(event) => setLyricaBaseURL(event.target.value)}
          placeholder={LYRICA_DEFAULT_BASE_URL}
        />
        <Typography variant="caption" className={classes.templateHintNote}>
          {translate('online.lyricaBaseURLHint', {
            _: 'Default: official Lyrica service. You can set your self-hosted Lyrica address here.',
          })}
        </Typography>
        <div className={classes.saveButtonWrap}>
          <Button
            variant="contained"
            color="primary"
            className={classes.manageButton}
            onClick={handleSaveLyricaBaseURL}
            disabled={savingLyricaBaseURL}
          >
            {translate('online.saveLyricaBaseURL', { _: 'Save' })}
          </Button>
        </div>
      </div>

      <div className={classes.settingsSection}>
        <div className={classes.mcpHeaderRow}>
          <div className={classes.mcpHeaderLeft}>
            <MdVpnKey className={classes.titleIcon} size={20} />
            <Typography variant="h6">
              {translate('online.mcpTokenTitle', {
                _: 'MCP Token Settings',
              })}
            </Typography>
          </div>
          <IconButton
            size="small"
            className={classes.mcpHelpBtn}
            onClick={() => setMcpWikiOpen(true)}
            aria-label={translate('online.mcpHelp', { _: 'MCP help' })}
            title={translate('online.mcpHelp', { _: 'MCP help' })}
          >
            <MdHelpOutline size={18} />
          </IconButton>
        </div>
        <Typography variant="body2" className={classes.mcpHint}>
          {translate('online.mcpTokenHint', {
            _: 'Configure a token for external MCP clients such as Moviepilot. The client can use it as Authorization: Bearer <token> or X-ND-MCP-Token.',
          })}
        </Typography>
        <TextField
          className={classes.settingsField}
          variant="outlined"
          size="small"
          label={translate('online.mcpTokenLabel', { _: 'MCP Token' })}
          value={mcpToken}
          onChange={(event) => setMcpToken(event.target.value)}
          placeholder={translate('online.mcpTokenPlaceholder', {
            _: 'Enter a custom MCP token',
          })}
        />
        <div className={classes.saveButtonWrap}>
          <Button
            variant="contained"
            color="primary"
            className={classes.manageButton}
            onClick={handleSaveMcpToken}
            disabled={savingMcpToken}
          >
            {translate('online.saveMcpToken', { _: 'Save' })}
          </Button>
        </div>
      </div>

      {templateFloating.clip && (
        <div
          className={classes.templateChipFloating}
          style={{ left: templateFloating.x, top: templateFloating.y }}
        >
          <MdDragIndicator className={classes.templateChipIcon} />
          <span className={classes.templateChipLabel}>
            {tokenLabel(templateFloating.clip, translate)}
          </span>
        </div>
      )}

      <Dialog
        open={mcpWikiOpen}
        onClose={() => setMcpWikiOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {translate('online.mcpWikiTitle', {
            _: 'MCP Usage Guide',
          })}
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" className={classes.mcpWikiText}>
            {translate('online.mcpWikiIntro', {
              _: 'Endpoint: /api/mcp (HTTP POST, JSON-RPC 2.0).',
            })}
          </Typography>
          <Typography variant="body2" className={classes.mcpWikiText}>
            {translate('online.mcpWikiAuth', {
              _: 'Authentication: use the token above via Authorization: Bearer <token> or X-ND-MCP-Token header.',
            })}
          </Typography>
          <Typography variant="body2" className={classes.mcpWikiText}>
            {translate('online.mcpWikiFlow', {
              _: 'Basic flow: initialize -> tools/list -> tools/call(searchSongs) -> tools/call(startDownload) -> tools/call(getDownloadStatus or waitDownload).',
            })}
          </Typography>
          <Typography variant="body2" className={classes.mcpWikiText}>
            {translate('online.mcpWikiTools', {
              _: 'Tools: ping, searchSongs, startDownload, getDownloadStatus, waitDownload.',
            })}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMcpWikiOpen(false)} color="primary">
            {translate('online.close', { _: 'Close' })}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={urlImportOpen}
        onClose={closeUrlImport}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {translate('online.addFromUrlTitle', { _: 'Add source from URL' })}
        </DialogTitle>
        <DialogContent dividers>
          <TextField
            autoFocus
            fullWidth
            margin="dense"
            label={translate('online.sourceUrl', { _: 'Script URL' })}
            placeholder="https://example.com/source.js?key=..."
            value={urlImportURL}
            onChange={(event) => setUrlImportURL(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !urlImporting) handleUrlImport()
            }}
            disabled={urlImporting}
            inputProps={{
              autoComplete: 'off',
              spellCheck: 'false',
            }}
          />
          <TextField
            fullWidth
            margin="dense"
            label={translate('online.sourceUrlFilename', {
              _: 'File name (optional)',
            })}
            placeholder="source.js"
            value={urlImportName}
            onChange={(event) => setUrlImportName(event.target.value)}
            disabled={urlImporting}
            inputProps={{ autoComplete: 'off' }}
          />
          <Typography variant="body2" color="textSecondary">
            {translate('online.sourceUrlHint', {
              _: 'The full link, including key or token parameters, is used only to download the script and is never shown again. Keys embedded in the script are kept as-is.',
            })}
          </Typography>
          {urlImportError && (
            <Typography variant="body2" color="error" style={{ marginTop: 8 }}>
              {urlImportError}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeUrlImport} disabled={urlImporting}>
            {translate('online.cancel', { _: 'Cancel' })}
          </Button>
          <Button
            onClick={handleUrlImport}
            color="primary"
            variant="contained"
            disabled={urlImporting || !urlImportURL.trim()}
          >
            {urlImporting
              ? translate('online.urlImporting', { _: 'Importing...' })
              : translate('online.import', { _: 'Import' })}
          </Button>
        </DialogActions>
      </Dialog>

      <div className={classes.pageTitle}>
        <MdSettings className={classes.titleIcon} size={20} />
        <Typography variant="h6">
          {translate('online.title', {
            _: 'Custom Online Sources (Lx Source)',
          })}
        </Typography>
      </div>
      <Typography variant="body2" className={classes.subtitle}>
        {translate('online.subtitle', {
          _: 'Manage and configure third-party music scripts (lxmusic supported)',
        })}
      </Typography>

      <div className={classes.addButtonWrap}>
        <input
          ref={uploadInputRef}
          type="file"
          accept=".js,application/javascript,text/javascript"
          multiple
          disabled={!!uploadingSources}
          style={{ display: 'none' }}
          onChange={handleUploadChange}
        />
        <Button
          variant="contained"
          color="primary"
          className={classes.manageButton}
          startIcon={<MdAdd />}
          onClick={handlePickUpload}
          disabled={!!uploadingSources}
        >
          {uploadingSources
            ? translate('online.importingSources', {
                _: 'Importing %{current}/%{total}: %{filename}',
                ...uploadingSources,
              })
            : translate('online.manageOrAdd', { _: 'Add' })}
        </Button>
        <Button
          variant="outlined"
          color="primary"
          className={classes.manageButton}
          startIcon={<MdLink />}
          onClick={() => setUrlImportOpen(true)}
          disabled={!!uploadingSources || urlImporting}
          style={{ marginLeft: 8 }}
        >
          {translate('online.addFromUrl', { _: 'Add from URL' })}
        </Button>
        <Typography variant="body2" color="textSecondary">
          {translate('online.addSourcesHint', {
            _: 'Select multiple files with Ctrl (Cmd on Mac) or Shift.',
          })}
        </Typography>
      </div>

      {displaySources.map((item) => (
        <Card
          key={item.id}
          className={`${classes.card} ${draggingID === item.id || touchDraggingID === item.id ? classes.cardDragging : ''} ${dragOverID === item.id && (draggingID || touchDraggingID) ? classes.cardDropTarget : ''}`}
          data-source-id={item.id}
          data-enabled={item.enabled ? 'true' : 'false'}
          onMouseEnter={(event) => handleCardMouseEnter(event, item)}
          onTouchStart={(event) => handleTouchStart(event, item)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          <CardContent>
            <div className={classes.row}>
              <div className={classes.left}>
                <span
                  onMouseDown={(event) => handleMouseDragStart(event, item)}
                >
                  <MdDragIndicator
                    className={`${classes.dragHandle} ${!item.enabled ? classes.dragHandleDisabled : ''}`}
                    size={18}
                  />
                </span>
                <Box minWidth={0}>
                  <div className={classes.titleRow}>
                    <Typography
                      variant="subtitle1"
                      className={classes.sourceTitle}
                    >
                      {item.name}
                    </Typography>
                    {item.enabled && (
                      <Chip
                        size="small"
                        label={translate('online.enabled', { _: 'Enabled' })}
                        className={classes.statusEnabled}
                      />
                    )}
                  </div>

                  <div className={classes.sourceMeta}>
                    <span>{item.author}</span>
                    <span>{toDisplaySize(item.size)}</span>
                    {item.version && (
                      <Chip
                        size="small"
                        label={item.version}
                        className={classes.tag}
                      />
                    )}
                    <Chip
                      size="small"
                      icon={<MdCheckCircle size={14} />}
                      label={
                        item.status ||
                        translate('online.healthy', { _: 'Healthy' })
                      }
                      className={classes.statusHealthy}
                    />
                  </div>

                  <div className={classes.tags}>
                    {(item.supportedSources || []).map((tag) => {
                      const localeKey = sourceCodeToLocaleKey[tag]
                      const displayTag = localeKey
                        ? translate(`online.sources.${localeKey}`, { _: tag })
                        : tag
                      return (
                        <Chip
                          key={tag}
                          size="small"
                          label={displayTag}
                          className={classes.tag}
                          style={tagColor(theme, tag)}
                        />
                      )
                    })}
                  </div>
                </Box>
              </div>

              <Box>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => handleToggle(item)}
                >
                  {item.enabled
                    ? translate('online.disable', { _: 'Disable' })
                    : translate('online.enable', { _: 'Enable' })}
                </Button>
                <IconButton
                  className={classes.deleteBtn}
                  onClick={() => handleDelete(item)}
                >
                  <MdDeleteOutline />
                </IconButton>
              </Box>
            </div>
          </CardContent>
        </Card>
      ))}

      <Divider />
    </div>
  )
}

export default OnlineSetting

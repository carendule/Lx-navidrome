import React, { useCallback, useEffect, useState } from 'react'
import { Title, useNotify, useTranslate } from 'react-admin'
import {
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Typography,
} from '@material-ui/core'
import { makeStyles } from '@material-ui/core/styles'
import { clientUniqueId, clientUniqueIdHeader, httpClient } from '../dataProvider'
import { baseUrl } from '../utils'
import { fetchOnlineNameTemplate } from './Online_source_settings_api'
import OnlineSongSearch from './Online_song_search'
import OnlinePlaylistSearch from './Online_playlist_search'
import subsonic from '../subsonic'

const ONLINE_DOWNLOAD_TASK_CHANGED_EVENT = 'nd:online-download-task-changed'
const ONLINE_PLAYLIST_SYNC_TASKS_CLEARED_EVENT = 'nd:playlist-sync-tasks-cleared'

const VIEW_MODES = {
  song: 'song',
  playlist: 'playlist',
}

const QUALITY_META = {
  master: { label: 'Master', bg: '#f0e4ff', color: '#6d35b2' },
  flac24bit: { label: 'Hi-Res', bg: '#fff2cc', color: '#8d5f00' },
  ape: { label: 'APE', bg: '#ffe4cc', color: '#9a4d00' },
  flac: { label: 'FLAC', bg: '#dff6e7', color: '#1f7a53' },
  '320k': { label: '320k', bg: '#dce8ff', color: '#2c4ca3' },
  '128k': { label: '128k', bg: '#ececec', color: '#555' },
}

const useStyles = makeStyles((theme) => ({
  root: {
    padding: theme.spacing(2),
    display: 'flex',
    flexDirection: 'column',
  },
  modeSwitchWrap: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: theme.spacing(2),
    paddingRight: theme.spacing(2),
    marginBottom: theme.spacing(2),
    flexShrink: 0,
  },
  '@keyframes modeTitleFadeIn': {
    from: {
      opacity: 0,
      transform: 'translateY(8px) scale(0.985)',
      filter: 'blur(2px)',
    },
    to: {
      opacity: 1,
      transform: 'translateY(0) scale(1)',
      filter: 'blur(0)',
    },
  },
  modeTitle: {
    fontSize: '1.25rem',
    fontWeight: 700,
    color: theme.palette.text.primary,
    height: 36,
    display: 'flex',
    alignItems: 'center',
    willChange: 'opacity, transform, filter',
    animation: '$modeTitleFadeIn 420ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  modeSwitch: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 136,
    height: 36,
    padding: 0,
    borderRadius: 18,
    border: '1px solid rgba(25, 118, 210, 0.22)',
    backgroundColor: 'rgba(25, 118, 210, 0.08)',
    color: theme.palette.text.secondary,
    textTransform: 'none',
    boxShadow: 'none',
    cursor: 'pointer',
    overflow: 'hidden',
    transition:
      'background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease',
    '&:hover': {
      backgroundColor: 'rgba(25, 118, 210, 0.12)',
      borderColor: 'rgba(25, 118, 210, 0.32)',
      boxShadow: 'none',
    },
    '&:active': {
      transform: 'scale(0.99)',
    },
  },
  modeSwitchThumb: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 66,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.palette.primary.main,
    boxShadow: 'none',
    transition: 'transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  modeSwitchThumbPlaylist: {
    transform: 'translateX(66px)',
  },
  modeSwitchText: {
    position: 'relative',
    zIndex: 1,
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    fontSize: '0.82rem',
    fontWeight: 700,
    lineHeight: '1',
    pointerEvents: 'none',
    transition: 'color 0.2s ease',
  },
  modeSwitchTextActive: {
    color: '#111',
  },
  downloadDialogPaper: {
    borderRadius: 18,
    minWidth: 360,
  },
  downloadDialogTitle: {
    paddingBottom: 0,
  },
  downloadDialogSubtitle: {
    color: theme.palette.text.secondary,
    marginTop: theme.spacing(0.5),
  },
  downloadOptionList: {
    display: 'grid',
    gap: theme.spacing(1.2),
    paddingTop: theme.spacing(1),
    paddingBottom: theme.spacing(1),
  },
  downloadOptionBtn: {
    justifyContent: 'flex-start',
    borderRadius: 14,
    textTransform: 'none',
    padding: theme.spacing(1.4, 1.8),
    fontWeight: 600,
  },
}))

const getQualityKeys = (item) => {
  const QUALITY_ORDER = ['master', 'flac24bit', 'ape', 'flac', '320k', '128k']
  const raw =
    item?.qualitys || item?._qualitys || item?.types || item?._types || {}
  const explicit = item?.quality || item?.type
  const has = (key) => {
    if (Array.isArray(raw)) return raw.some((v) => v?.type === key)
    return Boolean(raw?.[key])
  }

  const keys = QUALITY_ORDER.filter((key) => has(key))
  if (explicit && QUALITY_META[explicit] && !keys.includes(explicit)) {
    keys.unshift(explicit)
  }
  return keys
}

const getQualitySizeMap = (item) => {
  const getRawQualitySizeMap = (item) => {
    const rawTypes =
      item?.types ||
      item?._types ||
      item?.qualitys ||
      item?._qualitys ||
      (item?.meta &&
        (item.meta.types ||
          item.meta._types ||
          item.meta.qualitys ||
          item.meta._qualitys)) ||
      {}
    const result = {}

    if (Array.isArray(rawTypes)) {
      rawTypes.forEach((entry) => {
        const type = entry?.type
        if (!type) return
        if (entry?.size != null && entry.size !== '') result[type] = entry.size
      })
      return result
    }

    if (rawTypes && typeof rawTypes === 'object') {
      Object.entries(rawTypes).forEach(([key, value]) => {
        if (value && typeof value === 'object') {
          if (value.size != null && value.size !== '') result[key] = value.size
          return
        }
        if (typeof value === 'number' && value > 0) result[key] = value
        if (typeof value === 'string' && value.trim()) result[key] = value.trim()
      })
    }

    return result
  }

  const formatFileSize = (input) => {
    if (typeof input === 'string') {
      const text = input.trim()
      if (!text) return 'Unknown size'
      if (/^\d+(\.\d+)?\s*(B|KB|MB|GB|TB)$/i.test(text)) return text.toUpperCase()
      if (/^(\d+\.?\d*)([KMGT])$/i.test(text)) {
        const m = text.match(/^(\d+\.?\d*)([KMGT])$/i)
        const num = parseFloat(m[1])
        const unit = m[2].toUpperCase()
        const map = { K: 'KB', M: 'MB', G: 'GB', T: 'TB' }
        return `${num.toFixed(2)} ${map[unit] || unit}`
      }
      const asNumber = Number(text)
      if (Number.isFinite(asNumber) && asNumber > 0) {
        input = asNumber
      } else {
        return text
      }
    }

    const num = Number(input)
    if (!Number.isFinite(num) || num <= 0) return 'Unknown size'
    if (num < 1024) return `${num} B`
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
    if (num < 1024 * 1024 * 1024) return `${(num / 1024 / 1024).toFixed(1)} MB`
    return `${(num / 1024 / 1024 / 1024).toFixed(2)} GB`
  }

  const meta = item?.meta || {}
  const source = item?.source || ''
  const result = getRawQualitySizeMap(item)

  const assignIfMissing = (key, value) => {
    if (result[key] != null && result[key] !== '' && Number(result[key]) > 0)
      return
    if (value == null || value === '') return
    const num = Number(value)
    if (Number.isFinite(num) && num > 0) result[key] = num
  }

  if (source === 'wy') {
    assignIfMissing('flac24bit', meta.hr?.size)
    assignIfMissing('flac', meta.sq?.size)
    assignIfMissing('320k', meta.h?.size)
    assignIfMissing('128k', meta.l?.size || meta.m?.size || meta.h?.size)
    return result
  }

  if (source === 'tx') {
    const file = meta.file || {}
    assignIfMissing('flac24bit', file.size_hires)
    assignIfMissing('flac', file.size_flac)
    assignIfMissing('320k', file.size_320mp3)
    assignIfMissing('128k', file.size_128mp3)
    return result
  }

  if (source === 'kg') {
    assignIfMissing('flac24bit', meta.ResFileSize)
    assignIfMissing('ape', meta.filesize_ape || meta.APEFileSize)
    assignIfMissing('flac', meta.sqfilesize || meta.SQFileSize)
    assignIfMissing('320k', meta['320filesize'] || meta.HQFileSize)
    assignIfMissing('128k', meta.FileSize || meta.filesize)
    return result
  }

  if (source === 'mg') {
    const rates =
      meta.audioFormats || meta.newRateFormats || meta.rateFormats || []
    rates.forEach((rate) => {
      const t = String(
        (rate && (rate.formatType || rate.qualityType || rate.type)) || '',
      ).toUpperCase()
      const rawSize =
        rate?.asize ??
        rate?.isize ??
        rate?.size ??
        rate?.fileSize ??
        rate?.androidSize ??
        rate?.pcSize ??
        0
      const size = Number(rawSize)
      if (!size) return
      if (t === 'ZQ24' || t.includes('HIRES'))
        assignIfMissing('flac24bit', size)
      else if (t === 'SQ' || t.includes('FLAC')) assignIfMissing('flac', size)
      else if (t === 'HQ' || t.includes('320')) assignIfMissing('320k', size)
      else if (t === 'PQ' || t.includes('128')) assignIfMissing('128k', size)
      else if (t.includes('MASTER')) assignIfMissing('master', size)
    })
    return result
  }

  if (source === 'kw') {
    const nminfo = String(meta.N_MINFO || meta.n_minfo || '')
    if (nminfo) {
      const setKWSize = (key, size) => {
        if (result[key] == null || result[key] === '') result[key] = size
      }
      const re = /level:(\w+),bitrate:(\d+),format:(\w+),size:([\w.]+)/gi
      let m
      while ((m = re.exec(nminfo)) !== null) {
        const bitrate = Number(m[2])
        const fmt = m[3].toLowerCase()
        const size = m[4]
        if (!size || size === '0') continue
        if (bitrate === 4000 || /24bit|hi.?res/.test(fmt))
          setKWSize('flac24bit', size)
        else if (bitrate === 2000 || fmt === 'flac') setKWSize('flac', size)
        else if (fmt === 'ape') setKWSize('ape', size)
        else if (bitrate >= 320) setKWSize('320k', size)
        else setKWSize('128k', size)
      }
    }
    return result
  }

  return result
}

const getQualityOptions = (item) => {
  const keys = getQualityKeys(item)
  const sizeMap = getQualitySizeMap(item)
  const formatFileSize = (input) => {
    if (typeof input === 'string') {
      const text = input.trim()
      if (!text) return 'Unknown size'
      if (/^\d+(\.\d+)?\s*(B|KB|MB|GB|TB)$/i.test(text)) return text.toUpperCase()
      if (/^(\d+\.?\d*)([KMGT])$/i.test(text)) {
        const m = text.match(/^(\d+\.?\d*)([KMGT])$/i)
        const num = parseFloat(m[1])
        const unit = m[2].toUpperCase()
        const map = { K: 'KB', M: 'MB', G: 'GB', T: 'TB' }
        return `${num.toFixed(2)} ${map[unit] || unit}`
      }
      const asNumber = Number(text)
      if (Number.isFinite(asNumber) && asNumber > 0) {
        input = asNumber
      } else {
        return text
      }
    }

    const num = Number(input)
    if (!Number.isFinite(num) || num <= 0) return 'Unknown size'
    if (num < 1024) return `${num} B`
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
    if (num < 1024 * 1024 * 1024) return `${(num / 1024 / 1024).toFixed(1)} MB`
    return `${(num / 1024 / 1024 / 1024).toFixed(2)} GB`
  }
  return keys.map((key) => {
    const label = QUALITY_META[key]?.label || key
    const size = sizeMap[key]
    return {
      key,
      label,
      size,
      sizeText: formatFileSize(size),
    }
  })
}

const truncateSourceName = (name, max = 5) => {
  if (!name) return ''
  if (name.length <= max) return name
  return `${name.slice(0, max)}…`
}

const parseDownloadFileName = (contentDisposition) => {
  if (!contentDisposition) return 'download'
  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1])
    } catch (e) {
      return utf8Match[1]
    }
  }
  const basicMatch = contentDisposition.match(/filename="?([^";]+)"?/i)
  return basicMatch?.[1] || 'download'
}

const OnlineSearch = () => {
  const classes = useStyles()
  const notify = useNotify()
  const translate = useTranslate()

  const [viewMode, setViewMode] = useState(VIEW_MODES.song)
  const [hasOpenedPlaylistView, setHasOpenedPlaylistView] = useState(false)
  const [qualityDialogOpen, setQualityDialogOpen] = useState(false)
  const [downloadDialogOpen, setDownloadDialogOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState(null)
  const [selectedQuality, setSelectedQuality] = useState('')
  const [downloadErrorOpen, setDownloadErrorOpen] = useState(false)
  const [browserDownloadLoading, setBrowserDownloadLoading] = useState(false)
  const [browserDownloadProgress, setBrowserDownloadProgress] = useState(0)
  const [browserDownloadStatus, setBrowserDownloadStatus] = useState('idle')
  const [browserDownloadSourceName, setBrowserDownloadSourceName] = useState('')
  const [serverDownloadLoading, setServerDownloadLoading] = useState(false)
  const [serverDownloadStatus, setServerDownloadStatus] = useState('idle')
  const [playlistSyncTasks, setPlaylistSyncTasks] = useState([])
  const [onlinePermissions, setOnlinePermissions] = useState(null)

  useEffect(() => {
    let active = true
    const refreshPermissions = () => {
      httpClient('/api/online/source/status')
        .then(({ json }) => {
          if (active) setOnlinePermissions(json.permissions || {})
        })
        .catch(() => {
          if (active) setOnlinePermissions({})
        })
    }
    refreshPermissions()
    window.addEventListener('focus', refreshPermissions)
    return () => {
      active = false
      window.removeEventListener('focus', refreshPermissions)
    }
  }, [])

  useEffect(() => {
    if (viewMode === VIEW_MODES.playlist) {
      setHasOpenedPlaylistView(true)
    }
  }, [viewMode])

  const handleToggleMode = useCallback(() => {
    setViewMode((current) =>
      current === VIEW_MODES.song ? VIEW_MODES.playlist : VIEW_MODES.song,
    )
  }, [])

  const handleOpenDownloadDialog = useCallback((item) => {
    setSelectedItem(item)
    setSelectedQuality('')
    setQualityDialogOpen(true)
  }, [])

  const handleCloseQualityDialog = useCallback(() => {
    setQualityDialogOpen(false)
    setSelectedItem(null)
    setSelectedQuality('')
  }, [])

  const handlePickQuality = useCallback((qualityKey) => {
    setSelectedQuality(qualityKey)
    setQualityDialogOpen(false)
    setDownloadDialogOpen(true)
  }, [])

  const handleCloseDownloadDialog = useCallback(() => {
    setDownloadDialogOpen(false)
    setSelectedItem(null)
    setSelectedQuality('')
    setBrowserDownloadProgress(0)
    setBrowserDownloadStatus('idle')
    setBrowserDownloadSourceName('')
    setServerDownloadStatus('idle')
  }, [])

  const handleCloseDownloadErrorDialog = useCallback(() => {
    setDownloadErrorOpen(false)
  }, [])

  const handleCreatePlaylistSyncTask = useCallback(
    async (syncTask, detailSongs) => {
      if (!syncTask) return

      const taskId = syncTask.id

      console.log('[playlist-sync] receive sync task', {
        taskId,
        syncTask,
        detailSongsCount: Array.isArray(detailSongs) ? detailSongs.length : 0,
      })

      // Add sync task to local state
      setPlaylistSyncTasks((prev) => [...prev, syncTask])
      console.log('[playlist-sync] task appended to local state', {
        taskId,
        totalTasks: playlistSyncTasks.length + 1,
        status: syncTask.status,
      })

      let navidromPlaylistId = syncTask.navidromPlaylistId

      // Ensure playlist exists before starting sync. This keeps task visible
      // in the UI even if playlist creation fails.
      if (!navidromPlaylistId) {
        try {
          console.log('[playlist-sync] creating navidrome playlist', {
            name: syncTask.title || 'Untitled playlist',
            comment: syncTask.playlistComment || '',
            playlistId: syncTask.playlistId,
            source: syncTask.source,
            selectedQuality: syncTask.selectedQuality,
            songsCount: Array.isArray(detailSongs) ? detailSongs.length : 0,
          })

          const createPlaylistUrl = subsonic.url('createPlaylist', null, {
            name: syncTask.title || 'Untitled playlist',
          })
          console.log('[playlist-sync] create playlist request url', {
            createPlaylistUrl,
          })

          const createPlaylistRes = await httpClient(createPlaylistUrl, {
            method: 'GET',
          })
          console.log('[playlist-sync] create playlist response', {
            status: createPlaylistRes?.status,
            ok: createPlaylistRes?.status >= 200 && createPlaylistRes?.status < 300,
            response: createPlaylistRes,
          })

          navidromPlaylistId =
            createPlaylistRes?.json?.id ||
            createPlaylistRes?.json?.playlist?.id ||
            createPlaylistRes?.json?.['subsonic-response']?.playlist?.id
          console.log('[playlist-sync] create playlist response json', {
            json: createPlaylistRes?.json,
            navidromPlaylistId,
          })
          if (!navidromPlaylistId) {
            console.error('[playlist-sync] playlist id missing', {
              responseJson: createPlaylistRes?.json,
              responseStatus: createPlaylistRes?.status,
              syncTask,
            })
            throw new Error('playlist_id_missing')
          }

          const playlistComment = (syncTask.playlistComment || '').trim()
          if (playlistComment) {
            try {
              const updatePlaylistUrl = subsonic.url('updatePlaylist', null, {
                playlistId: navidromPlaylistId,
                comment: playlistComment,
              })
              console.log('[playlist-sync] update playlist comment request url', {
                updatePlaylistUrl,
                navidromPlaylistId,
                commentLength: playlistComment.length,
              })

              const updatePlaylistRes = await httpClient(updatePlaylistUrl, {
                method: 'GET',
              })
              console.log('[playlist-sync] update playlist comment response', {
                status: updatePlaylistRes?.status,
                ok: updatePlaylistRes?.status >= 200 && updatePlaylistRes?.status < 300,
                navidromPlaylistId,
              })
            } catch (commentError) {
              console.warn('[playlist-sync] failed to update playlist comment', {
                error: commentError,
                message: commentError?.message,
                navidromPlaylistId,
              })
            }
          }

          const playlistCover = (syncTask.cover || '').trim()
          if (playlistCover) {
            try {
              const fetchCoverRes = await httpClient(`/api/playlist/${navidromPlaylistId}/image/fetch`, {
                method: 'POST',
                body: JSON.stringify({ imageUrl: playlistCover }),
              })
              console.log('[playlist-sync] fetch playlist cover response', {
                status: fetchCoverRes?.status,
                ok: fetchCoverRes?.status >= 200 && fetchCoverRes?.status < 300,
                navidromPlaylistId,
                playlistCover,
              })
            } catch (coverError) {
              console.warn('[playlist-sync] failed to fetch playlist cover', {
                error: coverError,
                message: coverError?.message,
                navidromPlaylistId,
                playlistCover,
              })
            }
          }

          setPlaylistSyncTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? {
                  ...t,
                  navidromPlaylistId,
                  currentSongTitle: 'Preparing',
                }
                : t,
            ),
          )
          console.log('[playlist-sync] local sync task updated with playlist id', {
            taskId,
            navidromPlaylistId,
          })
        } catch (error) {
          console.error('[playlist-sync] failed to create navidrome playlist', {
            error,
            message: error?.message,
            stack: error?.stack,
            syncTask,
            taskId,
            songsCount: Array.isArray(detailSongs) ? detailSongs.length : 0,
          })
          setPlaylistSyncTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? {
                  ...t,
                  status: 'sync-error',
                  currentSongTitle: 'Failed to create playlist',
                }
                : t,
            ),
          )
          console.error('Failed to create Navidrome playlist for sync:', error)
          return
        }
      }

      // Notify backend to start the sync
      try {
        console.log('[playlist-sync] starting sync', {
          taskId,
          navidromPlaylistId,
          preferredQuality: syncTask.selectedQuality || '',
          songsCount: Array.isArray(detailSongs) ? detailSongs.length : 0,
          firstSong: detailSongs?.[0] || null,
        })

        const startRes = await httpClient('/api/online/playlist/sync/start', {
          method: 'POST',
          body: JSON.stringify({
            taskId,
            navidromPlaylistId,
            playlistName: syncTask.title || '',
            playlistCover: syncTask.cover || '',
            songs: detailSongs,
            preferredQuality: syncTask.selectedQuality || '',
          }),
        })
        console.log('[playlist-sync] sync start response', {
          status: startRes?.status,
          ok: startRes?.status >= 200 && startRes?.status < 300,
          response: startRes,
        })
      } catch (error) {
        console.error('[playlist-sync] failed to start sync', {
          error,
          message: error?.message,
          stack: error?.stack,
          taskId,
          navidromPlaylistId,
          selectedQuality: syncTask.selectedQuality,
          songsCount: Array.isArray(detailSongs) ? detailSongs.length : 0,
        })
        setPlaylistSyncTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                ...t,
                status: 'sync-error',
                currentSongTitle: 'Failed to start sync',
              }
              : t,
          ),
        )
        console.error('Failed to start playlist sync:', error)
      }
    },
    []
  )

  // Remove local polling; AppBar now handles centralized polling to avoid duplicate efforts

  // No need to emit; AppBar polls and broadcasts for both download and sync tasks

  useEffect(() => {
    if (!onlinePermissions?.sync) return undefined
    let mounted = true
    // Fetch sync tasks once on mount to restore any in-progress tasks
    httpClient('/api/online/playlist/sync/tasks')
      .then((response) => {
        if (!mounted) return
        const tasks = Array.isArray(response?.json?.tasks)
          ? response.json.tasks
          : []
        if (tasks.length > 0) {
          setPlaylistSyncTasks(tasks)
        }
      })
      .catch(() => { })

    return () => {
      mounted = false
    }
  }, [onlinePermissions?.sync])

  // Listen for AppBar's sync task updates to avoid duplicate polling
  useEffect(() => {
    const handleTaskChanged = (e) => {
      if (e.detail?.playlistSyncTasks) {
        setPlaylistSyncTasks(e.detail.playlistSyncTasks)
      }
    }
    window.addEventListener(
      ONLINE_DOWNLOAD_TASK_CHANGED_EVENT,
      handleTaskChanged,
    )

    return () => {
      window.removeEventListener(
        ONLINE_DOWNLOAD_TASK_CHANGED_EVENT,
        handleTaskChanged,
      )
    }
  }, [])

  useEffect(() => {
    const handlePlaylistSyncTasksCleared = (event) => {
      const clearedIds = Array.isArray(event?.detail?.ids)
        ? event.detail.ids
        : []
      if (clearedIds.length === 0) return

      setPlaylistSyncTasks((prev) =>
        prev.filter((task) => !clearedIds.includes(task?.id)),
      )
    }

    window.addEventListener(
      ONLINE_PLAYLIST_SYNC_TASKS_CLEARED_EVENT,
      handlePlaylistSyncTasksCleared,
    )

    return () => {
      window.removeEventListener(
        ONLINE_PLAYLIST_SYNC_TASKS_CLEARED_EVENT,
        handlePlaylistSyncTasksCleared,
      )
    }
  }, [])

  const qualityOptions = selectedItem ? getQualityOptions(selectedItem) : []

  const handleBrowserDownload = useCallback(async () => {
    if (!selectedItem || !selectedQuality) return

    const token = localStorage.getItem('token')
    const headers = new Headers({
      'Content-Type': 'application/json',
      Accept: 'application/octet-stream',
    })
    headers.set(clientUniqueIdHeader, clientUniqueId)
    if (token) headers.set('X-ND-Authorization', `Bearer ${token}`)

    setBrowserDownloadLoading(true)
    setBrowserDownloadProgress(0)
    setBrowserDownloadStatus('resolving')
    setBrowserDownloadSourceName('')
    try {
      const nameTemplate = await fetchOnlineNameTemplate()
      const startResponse = await fetch(
        baseUrl('/api/online/download/browser/start'),
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            songInfo: selectedItem,
            quality: selectedQuality,
            nameTemplate,
          }),
        },
      )

      if (!startResponse.ok) {
        throw new Error('resolve_failed')
      }

      const startData = await startResponse.json()
      const taskId = startData?.taskId
      if (!taskId) {
        throw new Error('task_start_failed')
      }

      let statusData = null
      const maxPoll = (13 * 60 * 1000) / 800
      for (let i = 0; i < maxPoll; i += 1) {
        const progressResponse = await fetch(
          baseUrl(
            `/api/online/download/browser/progress/${encodeURIComponent(taskId)}`,
          ),
          {
            method: 'GET',
            headers,
          },
        )
        if (!progressResponse.ok) {
          throw new Error('task_progress_failed')
        }
        statusData = await progressResponse.json()
        const p = Number(statusData?.progress)
        const status = String(statusData?.status || '')
        setBrowserDownloadStatus(status || 'resolving')
        if (Number.isFinite(p)) {
          setBrowserDownloadProgress(Math.max(0, Math.min(100, p)))
        }
        if (typeof statusData?.sourceName === 'string') {
          setBrowserDownloadSourceName(statusData.sourceName)
        }
        if (statusData?.status === 'failed') {
          throw new Error(statusData?.error || 'task_failed')
        }
        if (statusData?.status === 'completed' && statusData?.fileReady) {
          setBrowserDownloadStatus('completed')
          setBrowserDownloadProgress(100)
          break
        }
        await new Promise((resolve) => setTimeout(resolve, 800))
      }

      if (!statusData || statusData?.status !== 'completed') {
        throw new Error('task_timeout')
      }

      const response = await fetch(
        baseUrl(
          `/api/online/download/browser/file/${encodeURIComponent(taskId)}`,
        ),
        {
          method: 'GET',
          headers,
        },
      )
      if (!response.ok) {
        throw new Error('file_fetch_failed')
      }

      const blob = await response.blob()
      const objectUrl = window.URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = parseDownloadFileName(
        response.headers.get('content-disposition'),
      )
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.URL.revokeObjectURL(objectUrl)
      handleCloseDownloadDialog()
    } catch (error) {
      handleCloseDownloadDialog()
      setDownloadErrorOpen(true)
    } finally {
      setBrowserDownloadLoading(false)
      setBrowserDownloadProgress(0)
      setBrowserDownloadStatus('idle')
      setBrowserDownloadSourceName('')
    }
  }, [handleCloseDownloadDialog, selectedItem, selectedQuality])

  const handleServerDownload = useCallback(async () => {
    if (!selectedItem || !selectedQuality) return

    const token = localStorage.getItem('token')
    const headers = new Headers({
      'Content-Type': 'application/json',
      Accept: 'application/json',
    })
    headers.set(clientUniqueIdHeader, clientUniqueId)
    if (token) headers.set('X-ND-Authorization', `Bearer ${token}`)

    setServerDownloadLoading(true)
    setServerDownloadStatus('resolving')
    try {
      const nameTemplate = await fetchOnlineNameTemplate()
      const response = await fetch(
        baseUrl('/api/online/download/server/start'),
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            songInfo: selectedItem,
            quality: selectedQuality,
            nameTemplate,
          }),
        },
      )
      if (!response.ok) {
        throw new Error('resolve_failed')
      }

      const data = await response.json()
      if (!data?.taskId) {
        throw new Error('task_start_failed')
      }

      window.dispatchEvent(new Event(ONLINE_DOWNLOAD_TASK_CHANGED_EVENT))
      notify(translate('online.download.addedToServerQueue', { _: 'Added to server download queue' }), 'info')
      handleCloseDownloadDialog()
    } catch (error) {
      setDownloadErrorOpen(true)
    } finally {
      setServerDownloadLoading(false)
      setServerDownloadStatus('idle')
    }
  }, [handleCloseDownloadDialog, notify, selectedItem, selectedQuality])

  if (!onlinePermissions) return <CircularProgress />
  if (!onlinePermissions.search) {
    return <Typography color="error">{translate('online.error.permission_denied', { _: 'You do not have permission to use online search.' })}</Typography>
  }

  return (
    <div className={classes.root}>
      <Title
        title={
          `Navidrome - ${translate('online.search.pageTitle', { _: 'Online Search' })}`
        }
      />

      {/* ── Mode switch bar with title ── */}
      <div className={classes.modeSwitchWrap}>
        <Typography key={viewMode} className={classes.modeTitle}>
          {viewMode === VIEW_MODES.song
            ? translate('online.mode.song', { _: 'Online Songs' })
            : translate('online.mode.playlist', { _: 'Online Playlists' })}
        </Typography>
        <Button
          className={classes.modeSwitch}
          onClick={handleToggleMode}
          role="switch"
          aria-checked={viewMode === VIEW_MODES.playlist}
        >
          <span
            className={`${classes.modeSwitchThumb} ${viewMode === VIEW_MODES.playlist
              ? classes.modeSwitchThumbPlaylist
              : ''
              }`}
          />
          <span
            className={`${classes.modeSwitchText} ${viewMode === VIEW_MODES.song ? classes.modeSwitchTextActive : ''
              }`}
          >
            {translate('online.mode.songShort', { _: 'Songs' })}
          </span>
          <span
            className={`${classes.modeSwitchText} ${viewMode === VIEW_MODES.playlist
              ? classes.modeSwitchTextActive
              : ''
              }`}
          >
            {translate('online.mode.playlistShort', { _: 'Playlists' })}
          </span>
        </Button>
      </div>

      {/* ── Song Search Component ── */}
      <div style={{ display: viewMode === VIEW_MODES.song ? 'block' : 'none' }}>
        <OnlineSongSearch
          limit={20}
          onOpenDownloadDialog={onlinePermissions?.browser || onlinePermissions?.server ? handleOpenDownloadDialog : undefined}
        />
      </div>

      {/* ── Playlist Search Component ── */}
      {hasOpenedPlaylistView && (
        <div style={{ display: viewMode === VIEW_MODES.playlist ? 'block' : 'none' }}>
          <OnlinePlaylistSearch
            active={viewMode === VIEW_MODES.playlist}
            onOpenDownloadDialog={onlinePermissions?.browser || onlinePermissions?.server ? handleOpenDownloadDialog : undefined}
            onCreatePlaylistSyncTask={onlinePermissions?.sync ? handleCreatePlaylistSyncTask : undefined}
          />
        </div>
      )}

      {/* ── Download Dialogs ── */}
      <Dialog
        open={qualityDialogOpen}
        onClose={handleCloseQualityDialog}
        PaperProps={{ className: classes.downloadDialogPaper }}
      >
        <DialogTitle className={classes.downloadDialogTitle}>
          {translate('online.download.pickQuality', { _: 'Select download quality' })}
          <Typography
            variant="body2"
            className={classes.downloadDialogSubtitle}
          >
            {selectedItem?.name || translate('online.download.currentSong', { _: 'Current song' })}
          </Typography>
        </DialogTitle>
        <DialogContent>
          <div className={classes.downloadOptionList}>
            {qualityOptions.length === 0 ? (
              <Typography variant="body2" color="textSecondary">
                {translate('online.download.noQualityAvailable', { _: 'No quality information available for the current song' })}
              </Typography>
            ) : (
              qualityOptions.map((option) => (
                <Button
                  key={option.key}
                  fullWidth
                  variant="outlined"
                  className={classes.downloadOptionBtn}
                  onClick={() => handlePickQuality(option.key)}
                >
                  {`${option.label} · ${option.sizeText}`}
                </Button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={downloadDialogOpen}
        onClose={handleCloseDownloadDialog}
        PaperProps={{ className: classes.downloadDialogPaper }}
      >
        <DialogTitle className={classes.downloadDialogTitle}>
          {translate('online.download.pickMethod', { _: 'Select download method' })}
          <Typography
            variant="body2"
            className={classes.downloadDialogSubtitle}
          >
            {selectedItem?.name || translate('online.download.currentSong', { _: 'Current song' })}
            {selectedQuality
              ? ` · ${QUALITY_META[selectedQuality]?.label || selectedQuality}`
              : ''}
          </Typography>
        </DialogTitle>
        <DialogContent>
          <div className={classes.downloadOptionList}>
            <Button
              fullWidth
              variant="outlined"
              className={classes.downloadOptionBtn}
              onClick={handleBrowserDownload}
              disabled={browserDownloadLoading || !onlinePermissions?.browser}
              endIcon={
                browserDownloadLoading ? <CircularProgress size={16} /> : null
              }
            >
              {(() => {
                const displayName =
                  browserDownloadSourceName || selectedItem?.source || ''
                const srcName = truncateSourceName(displayName)
                if (!browserDownloadLoading) return translate('online.download.browser', { _: 'Browser download' })
                if (browserDownloadStatus === 'resolving')
                  return srcName ? `${srcName} ${translate('online.download.status.resolving', { _: 'Resolving' })}...` : `${translate('online.download.status.resolving', { _: 'Resolving' })}...`
                if (browserDownloadStatus === 'downloading')
                  return browserDownloadProgress > 0
                    ? `${srcName} ${translate('online.download.status.downloading', { _: 'Downloading' })} ${browserDownloadProgress}%`
                    : `${srcName} ${translate('online.download.status.downloading', { _: 'Downloading' })}...`
                if (browserDownloadStatus === 'completed')
                  return `${srcName} ${translate('online.download.status.completed', { _: 'Completed' })}`
                return `${srcName} ${translate('online.download.status.processing', { _: 'Processing' })}...`
              })()}
            </Button>
            <Button
              fullWidth
              variant="outlined"
              className={classes.downloadOptionBtn}
              onClick={handleServerDownload}
              disabled={serverDownloadLoading || !onlinePermissions?.server}
              endIcon={
                serverDownloadLoading ? <CircularProgress size={16} /> : null
              }
            >
              {(() => {
                const srcName = truncateSourceName(selectedItem?.source || '')
                if (!serverDownloadLoading) return translate('online.download.server', { _: 'Server download' })
                if (serverDownloadStatus === 'resolving')
                  return srcName ? `${srcName} ${translate('online.download.status.resolving', { _: 'Resolving' })}...` : `${translate('online.download.status.resolving', { _: 'Resolving' })}...`
                return `${srcName} ${translate('online.download.status.processing', { _: 'Processing' })}...`
              })()}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={downloadErrorOpen}
        onClose={handleCloseDownloadErrorDialog}
        PaperProps={{ className: classes.downloadDialogPaper }}
      >
        <DialogTitle className={classes.downloadDialogTitle}>
          {translate('online.download.resolveFailed', { _: 'Resolution failed' })}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            {translate('online.download.resolveFailedHint', { _: 'The currently enabled source could not resolve a playable URL.' })}
          </Typography>
          <div className={classes.downloadOptionList}>
            <Button
              fullWidth
              variant="outlined"
              className={classes.downloadOptionBtn}
              onClick={handleCloseDownloadErrorDialog}
            >
              {translate('ra.action.confirm', { _: 'OK' })}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default OnlineSearch

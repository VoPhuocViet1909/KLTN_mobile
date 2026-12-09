import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Alert, AppState, Linking, Platform } from 'react-native'
import { tokenStore } from '@/api/tokenStore'
import { useAuth } from '@/auth/context'
import { connectivity } from '@/lib/connectivity'
import { loadPrefs, saveAsked, saveEnabled } from './prefs'
import { foregroundPush, prepareRegistration, syncRegistration } from './registration'

const CHANNEL_ID = 'posture-alerts'
const PROJECT_ID = process.env.EXPO_PUBLIC_EXPO_PROJECT_ID
  || Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId

Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const show = foregroundPush.accept(request.content.data ?? {}, Date.now())
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false }
  },
})

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Cảnh báo tư thế',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    })
  }
}

type Permission = 'granted' | 'undetermined' | 'blocked'
type PushState = 'idle' | 'syncing' | 'active' | 'unavailable' | 'unconfigured'

async function readPermission(): Promise<Permission> {
  const permission = await Notifications.getPermissionsAsync()
  if (!permission.granted) return permission.canAskAgain ? 'undetermined' : 'blocked'
  if (Platform.OS === 'android') {
    const channel = await Notifications.getNotificationChannelAsync(CHANNEL_ID)
    if (channel?.importance === AndroidImportance.NONE) return 'blocked'
  }
  return 'granted'
}

async function promptPermission() {
  await ensureChannel()
  const permission = await readPermission()
  if (permission === 'granted') return permission
  if (permission === 'blocked') {
    Alert.alert('Thông báo đang bị tắt',
      'Hãy bật thông báo cho KLTN Tư thế trong Cài đặt của điện thoại.', [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Mở Cài đặt', onPress: () => void Linking.openSettings() },
      ])
    return permission
  }
  const allow = await new Promise<boolean>((resolve) => {
    Alert.alert('Bật thông báo khi ngồi sai?',
      'KLTN Tư thế có thể nhắc bạn kiểm tra tư thế kể cả khi đã đóng ứng dụng. Bạn có thể tắt trên điện thoại này bất cứ lúc nào.', [
        { text: 'Để sau', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Cho phép', onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) })
  })
  if (!allow) return permission
  await Notifications.requestPermissionsAsync()
  return readPermission()
}

interface NotificationSettings {
  enabled: boolean
  permission: Permission
  ready: boolean
  push: PushState
  setEnabled: (on: boolean) => Promise<void>
}

const NotificationContext = createContext<NotificationSettings | null>(null)

export function useNotificationSettings() {
  const context = useContext(NotificationContext)
  if (!context) throw new Error('useNotificationSettings phải nằm trong NotificationProvider')
  return context
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth()
  const userId = status === 'authenticated' ? user?.id : undefined
  const [enabled, setEnabledState] = useState(false)
  const [permission, setPermission] = useState<Permission>('undetermined')
  const [ready, setReady] = useState(false)
  const [push, setPush] = useState<PushState>('idle')
  const nativeToken = useRef<Notifications.DevicePushToken | undefined>(undefined)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void (async () => {
      const prefs = await loadPrefs()
      if (cancelled) return
      setEnabledState(prefs.enabled)
      let next = await readPermission()
      if (!prefs.asked && PROJECT_ID && next === 'undetermined' && !cancelled) {
        await saveAsked()
        next = await promptPermission()
        if (cancelled) return
        const granted = next === 'granted'
        await saveEnabled(granted)
        setEnabledState(granted)
      }
      if (cancelled) return
      setPermission(next)
      setReady(true)
    })().catch(() => {
      if (!cancelled) setReady(true)
    })
    return () => { cancelled = true }
  }, [userId])

  const setEnabled = useCallback(async (on: boolean) => {
    if (!on) {
      foregroundPush.bind(null)
      setEnabledState(false)
      await saveEnabled(false)
      return
    }
    try {
      const next = await promptPermission()
      setPermission(next)
      const granted = next === 'granted'
      setEnabledState(granted)
      await saveEnabled(granted)
      await saveAsked()
    } catch {
      setPush('unavailable')
    }
  }, [])

  useEffect(() => {
    if (!userId || !ready) return
    const owner = userId
    const generation = tokenStore.getSessionGeneration()
    let cancelled = false
    let sequence = 0
    let retry: ReturnType<typeof setTimeout> | undefined

    async function sync() {
      if (cancelled) return
      clearTimeout(retry)
      const order = ++sequence
      const current = () => !cancelled && order === sequence
        && tokenStore.getSessionGeneration() === generation
      try {
        const grant = await readPermission()
        if (!current()) return
        setPermission(grant)
        const wantsPush = enabled && grant === 'granted'
        if (!wantsPush) foregroundPush.bind(null)
        setPush('syncing')
        if (!(await prepareRegistration(generation, owner, current))) return
        if (wantsPush && PROJECT_ID) await ensureChannel()
        if (!current()) return

        let token: string | null = null
        if (wantsPush && PROJECT_ID) {
          const devicePushToken = nativeToken.current
          token = (await Notifications.getExpoPushTokenAsync({ projectId: PROJECT_ID, devicePushToken })).data
        }
        if (!current()) return
        const binding = await syncRegistration(generation, token, current)
        if (!current() || !binding) return
        setPush(binding.enabled ? 'active' : wantsPush ? 'unconfigured' : 'idle')
      } catch {
        if (!current()) return
        setPush('unavailable')
        retry = setTimeout(() => {
          if (AppState.currentState === 'active') void sync()
        }, 30_000)
      }
    }

    void sync()
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync()
    })
    const network = connectivity.subscribe(() => {
      if (!connectivity.isOffline() && AppState.currentState === 'active') void sync()
    })
    const tokenListener = PROJECT_ID && enabled ? Notifications.addPushTokenListener((token) => {
      nativeToken.current = token
      void sync()
    }) : null
    return () => {
      cancelled = true
      clearTimeout(retry)
      app.remove()
      network()
      tokenListener?.remove()
    }
  }, [enabled, ready, userId])

  useEffect(() => () => foregroundPush.bind(null), [userId])

  const value = useMemo(() => ({ enabled, permission, ready, push, setEnabled }),
    [enabled, permission, ready, push, setEnabled])
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

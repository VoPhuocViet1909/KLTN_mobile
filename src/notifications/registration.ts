import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import { request } from '@/api/client'
import { tokenStore } from '@/api/tokenStore'
import { createForegroundGuard } from './rules'

const INSTALLATION_KEY = 'kltn.notify.installation'
const timeout = 4000
let installation: Promise<string> | undefined
let writes: Promise<unknown> = Promise.resolve()
let signingOutGeneration: number | undefined

export const foregroundPush = createForegroundGuard()

function installationPath() {
  installation ??= (async () => {
    const existing = await SecureStore.getItemAsync(INSTALLATION_KEY)
    if (existing) return existing
    const id = Crypto.randomUUID()
    await SecureStore.setItemAsync(INSTALLATION_KEY, id)
    return id
  })().catch((error) => {
    installation = undefined
    throw error
  })
  return installation.then((id) => `/notifications/installations/${id}`)
}

function serialize<T>(action: () => Promise<T>) {
  const next = writes.then(action)
  writes = next.catch(() => undefined)
  return next
}

export function syncRegistration(generation: number, token: string | null, current: () => boolean) {
  return serialize(async () => {
    const isCurrent = () => current() && tokenStore.getSessionGeneration() === generation
      && signingOutGeneration !== generation
    if (!isCurrent()) return
    const url = await installationPath()
    if (!isCurrent()) return
    const binding = await request<{ enabled: boolean; bindingId: string }>({
      method: 'PUT',
      url,
      timeout,
      data: { enabled: token !== null, expoPushToken: token },
    })
    if (!isCurrent()) return
    foregroundPush.bind(binding.enabled ? binding.bindingId : null)
    return binding
  })
}

export function unregisterBeforeLogout() {
  const generation = tokenStore.getSessionGeneration()
  signingOutGeneration = generation
  foregroundPush.bind(null)
  return serialize(async () => {
    const url = await installationPath()
    if (tokenStore.getSessionGeneration() !== generation) return
    await request<void>({ method: 'DELETE', url, timeout })
  })
}

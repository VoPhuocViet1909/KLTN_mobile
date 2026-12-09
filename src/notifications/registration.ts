import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import { request } from '@/api/client'
import { tokenStore } from '@/api/tokenStore'
import { createForegroundGuard } from './rules'

const INSTALLATION_KEY = 'kltn.notify.installation'
const OWNER_KEY = 'kltn.notify.owner'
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

function canSync(generation: number, current: () => boolean) {
  return current() && tokenStore.getSessionGeneration() === generation && signingOutGeneration !== generation
}

function putRegistration(url: string, token: string | null) {
  return request<{ enabled: boolean; bindingId: string }>({
    method: 'PUT',
    url,
    timeout,
    data: { enabled: token !== null, expoPushToken: token },
  })
}

/** Clear the previous owner even if this user cannot obtain an Expo token yet. */
export function prepareRegistration(generation: number, owner: string, current: () => boolean) {
  return serialize(async () => {
    if (!canSync(generation, current)) return false
    const previous = await SecureStore.getItemAsync(OWNER_KEY)
    if (previous === owner) return canSync(generation, current)
    const url = await installationPath()
    if (!canSync(generation, current)) return false
    foregroundPush.bind(null)
    await putRegistration(url, null)
    if (!canSync(generation, current)) return false
    await SecureStore.setItemAsync(OWNER_KEY, owner)
    return canSync(generation, current)
  })
}

export function syncRegistration(generation: number, token: string | null, current: () => boolean) {
  return serialize(async () => {
    if (!canSync(generation, current)) return
    const url = await installationPath()
    if (!canSync(generation, current)) return
    const binding = await putRegistration(url, token)
    if (!canSync(generation, current)) return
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

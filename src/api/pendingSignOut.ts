import axios, { isAxiosError } from 'axios'
import * as SecureStore from 'expo-secure-store'
import type { TokenPair } from '@/lib/types'
import { API_BASE } from './env'

const KEY = 'kltn.pendingSignOut'
const TIMEOUT = 4000
const LIFETIME = 30 * 24 * 60 * 60 * 1000

interface PendingSignOut {
  refreshToken: string
  expiresAt: number
}

let queue: Promise<void> = Promise.resolve()
let retrying = false

function serialize(work: () => Promise<void>) {
  const next = queue.then(work)
  queue = next.catch(() => undefined)
  return next
}

async function load(): Promise<PendingSignOut[]> {
  const raw = await SecureStore.getItemAsync(KEY)
  return raw ? JSON.parse(raw) as PendingSignOut[] : []
}

async function save(entries: PendingSignOut[]) {
  if (entries.length) await SecureStore.setItemAsync(KEY, JSON.stringify(entries))
  else await SecureStore.deleteItemAsync(KEY)
}

/** Keep failed remote revocations separate from the active account and use them only for logout. */
export function rememberSignOut(refreshToken: string) {
  return serialize(async () => {
    const entries = (await load()).filter((entry) => entry.expiresAt > Date.now() && entry.refreshToken !== refreshToken)
    entries.push({ refreshToken, expiresAt: Date.now() + LIFETIME })
    await save(entries)
  })
}

function sessionGone(error: unknown) {
  if (!isAxiosError(error)) return false
  const status = error.response?.status
  return status === 400 || status === 401 || status === 403
}

export function retryPendingSignOut() {
  if (retrying) return
  retrying = true
  void serialize(async () => {
    const entries = (await load()).filter(({ expiresAt }) => expiresAt > Date.now())
    await save(entries)
    for (let i = 0; i < entries.length;) {
      const entry = entries[i]
      try {
        const { data } = await axios.post<TokenPair>(
          `${API_BASE}/auth/refresh`, { refreshToken: entry.refreshToken }, { timeout: TIMEOUT },
        )
        // Rotation is single-use. Persist the replacement before trying to revoke it.
        entry.refreshToken = data.refreshToken
        await save(entries)
        await axios.post(`${API_BASE}/auth/logout`, { refreshToken: data.refreshToken }, {
          headers: { Authorization: `Bearer ${data.accessToken}` },
          timeout: TIMEOUT,
        })
      } catch (error) {
        if (!sessionGone(error)) {
          i++
          continue
        }
      }
      entries.splice(i, 1)
      await save(entries)
    }
  }).catch(() => undefined).finally(() => {
    retrying = false
  })
}

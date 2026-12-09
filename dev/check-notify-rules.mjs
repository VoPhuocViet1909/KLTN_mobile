// Run with node --experimental-strip-types dev/check-notify-rules.mjs.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { createForegroundGuard } from '../src/notifications/rules.ts'

const guard = createForegroundGuard()
const now = 1_800_000_000_000
const a = { bindingId: 'binding-a', eventId: 'event-1', expiresAt: now / 1000 + 30 }
assert.equal(guard.accept(a, now), false, 'no logged-in binding')
guard.bind('binding-a')
assert.equal(guard.accept({}, now), false, 'socket snapshots and unrelated pushes have no matching metadata')
assert.equal(guard.accept({ ...a, expiresAt: NaN }, now), false, 'invalid expiration')
assert.equal(guard.accept(a, now + 30_000), false, 'at expiration')
assert.equal(guard.accept(a, now), true, 'fresh push')
guard.bind('binding-a')
assert.equal(guard.accept(a, now + 100), false, 'duplicate after idempotent registration refresh')
guard.bind('binding-b')
assert.equal(guard.accept(a, now + 100), false, 'old account push')
assert.equal(guard.accept({ ...a, bindingId: 'binding-b' }, now + 100), true)
guard.bind(null)
assert.equal(guard.accept({ ...a, bindingId: 'binding-b', eventId: 'event-2' }, now + 100), false, 'signed out')
console.log('Foreground push checks passed')


const prefs = new Map()
const updates = []
let generation = 0
const installation = '6c01f340-e644-4769-8e38-c21fb1be5ffc'
const fakes = {
  'expo-crypto': { randomUUID: () => installation },
  'expo-secure-store': {
    getItemAsync: async (key) => prefs.get(key) ?? null,
    setItemAsync: async (key, value) => { prefs.set(key, value) },
  },
  '@/api/client': {
    request: async (request) => {
      updates.push(request)
      return { enabled: request.data?.enabled, bindingId: 'test-binding' }
    },
  },
  '@/api/tokenStore': { tokenStore: { getSessionGeneration: () => generation } },
  './rules': { createForegroundGuard },
}
const source = readFileSync(new URL('../src/notifications/registration.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } })
const registration = {}
new Function('require', 'exports', outputText)((name) => fakes[name], registration)

const current = () => true
assert.equal(await registration.prepareRegistration(0, 'a', current), true)
await registration.syncRegistration(0, 'ExpoPushToken[token]', current)
generation++
assert.equal(await registration.prepareRegistration(1, 'b', current), true)
assert.deepEqual(updates.map(({ method, url, data }) => [method, url, data?.enabled]), [
  ['PUT', `/notifications/installations/${installation}`, false],
  ['PUT', `/notifications/installations/${installation}`, true],
  ['PUT', `/notifications/installations/${installation}`, false],
], 'account B clears the same installation before obtaining its Expo token')
assert.equal(await registration.syncRegistration(0, 'ExpoPushToken[old]', current), undefined)
await registration.unregisterBeforeLogout()
assert.equal(updates.at(-1).method, 'DELETE')
assert.equal(await registration.syncRegistration(1, 'ExpoPushToken[late]', current), undefined)
assert.equal(updates.length, 4)
console.log('Installation account-switch and logout checks passed')

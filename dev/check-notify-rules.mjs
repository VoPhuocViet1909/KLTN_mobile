// Run with node --experimental-strip-types dev/check-notify-rules.mjs.
import assert from 'node:assert/strict'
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

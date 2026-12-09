/** Decide foreground presentation for the current installation binding. The OS handles background push. */
export function createForegroundGuard() {
  let binding: string | null = null
  const seen = new Map<string, number>()
  return {
    bind(next: string | null) {
      if (next === binding) return
      seen.clear()
      binding = next
    },
    accept(data: Record<string, unknown>, now: number) {
      const { bindingId, eventId, expiresAt } = data
      if (!binding || bindingId !== binding || typeof eventId !== 'string' || !eventId
        || typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) return false
      const deadline = expiresAt * 1000
      if (deadline <= now) return false
      for (const [key, expiry] of seen) {
        if (expiry <= now) seen.delete(key)
      }
      if (seen.has(eventId)) return false
      seen.set(eventId, deadline)
      return true
    },
  }
}

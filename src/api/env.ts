// Địa chỉ Gateway lấy từ .env (EXPO_PUBLIC_API_URL), xem .env.example.
const raw = process.env.EXPO_PUBLIC_API_URL?.trim() ?? ''

export const API_URL = raw.replace(/\/+$/, '')
export const API_BASE = `${API_URL}/api/v1`
export const API_URL_MISSING = API_URL === ''

function dashboardOrigin(rawUrl?: string) {
  if (!rawUrl?.trim()) return ''
  try {
    const url = new URL(rawUrl.trim())
    if (url.username || url.password) return ''
    if (url.protocol === 'https:' || (__DEV__ && url.protocol === 'http:' && url.hostname === 'localhost')) {
      return url.origin
    }
  } catch {
    // An invalid configured URL must never be passed to Linking.
  }
  return ''
}

export const DASHBOARD_ORIGIN = dashboardOrigin(process.env.EXPO_PUBLIC_DASHBOARD_URL)

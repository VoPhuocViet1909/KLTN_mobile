import type { ConfigContext } from 'expo/config'

export default ({ config }: ConfigContext) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
  if (!googleServicesFile) return config
  return { ...config, android: { ...config.android, googleServicesFile } }
}

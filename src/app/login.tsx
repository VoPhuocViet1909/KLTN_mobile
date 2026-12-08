import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import { ArrowLeft, Eye, EyeOff, TriangleAlert } from 'lucide-react-native'
import { useRef, useState, type ComponentRef } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { API_URL_MISSING, DASHBOARD_ORIGIN } from '@/api/env'
import { useAuth } from '@/auth/context'
import { Button } from '@/components/ui'
import { MSG_NETWORK, toApiError } from '@/lib/errors'
import { colors, fonts, radius, space, text } from '@/theme/tokens'

/** Câu lỗi tiếng Việt cho màn đăng nhập. Rẽ nhánh theo `code`, không theo `message`. */
function loginMessage(err: unknown) {
  const e = toApiError(err)
  if (e.status === 0) return `${MSG_NETWORK}. Kiểm tra Wi-Fi và địa chỉ máy chủ trong file .env.`
  if (e.code === 'AUTH_MFA_REQUIRED') return 'Nhập mã từ ứng dụng xác thực hoặc mã dự phòng.'
  if (e.code === 'AUTH_MFA_INVALID') return 'Mã xác thực sai, hết hạn hoặc đã được dùng.'
  if (e.code === 'AUTH_MFA_RATE_LIMITED') return 'Bạn đã thử nhiều lần. Hãy đợi 5 phút.'
  if (e.code === 'AUTH_INVALID_CREDENTIALS') return 'Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị khóa.'
  if (e.code === 'VALIDATION_FAILED') return 'Hãy nhập email và mật khẩu hợp lệ.'
  if (e.status >= 500) return 'Máy chủ đang gặp sự cố. Hãy thử lại sau ít phút.'
  return e.message
}

export default function LoginScreen() {
  const { login, notice } = useAuth()
  const insets = useSafeAreaInsets()
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null)
  const [email, setEmail] = useState('')
  const codeRef = useRef<ComponentRef<typeof TextInput>>(null)
  const [code, setCode] = useState('')
  const [factor, setFactor] = useState(false)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSubmit = email.trim() !== '' && password !== '' && (!factor || code.trim() !== '')

  async function submit() {
    if (!canSubmit || loading) return
    setLoading(true)
    setError(null)
    try {
      await login(email.trim(), password, factor ? code.trim() : undefined)
    } catch (e) {
      const failure = toApiError(e)
      setFactor(['AUTH_MFA_REQUIRED', 'AUTH_MFA_INVALID', 'AUTH_MFA_RATE_LIMITED'].includes(failure.code))
      setCode('')
      setError(loginMessage(failure))
      setLoading(false)
    }
    // Đăng nhập xong: route bảo vệ tự chuyển sang tab, màn này bị gỡ nên không cần setLoading(false).
  }

  async function openAccountPage(path: '/auth/register' | '/auth/forgot') {
    try {
      await Linking.openURL(DASHBOARD_ORIGIN + path)
    } catch {
      setError('Không mở được Dashboard. Vui lòng thử lại.')
    }
  }

  const message = error ?? notice

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xxl }]}
        keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
          style={styles.back}>
          <ArrowLeft size={18} color={colors.primary} />
          <Text style={styles.backLabel}>Trang giới thiệu</Text>
        </Pressable>
        <View style={styles.brand}>
          <Text style={styles.brandName}>KLTN Tư thế</Text>
          <Text style={text.body}>Theo dõi tư thế ngồi và nhận nhắc nhở ngay trên điện thoại.</Text>
        </View>

        <View style={styles.form}>
          {API_URL_MISSING ? (
            <Banner text="Chưa cấu hình EXPO_PUBLIC_API_URL. Sao chép .env.example thành .env rồi chạy lại ứng dụng." />
          ) : null}
          {message ? <Banner text={message} /> : null}

          <View style={styles.field}>
            <Text style={text.bodyStrong}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={value => { setEmail(value); setFactor(false); setCode('') }}
              placeholder="ten@congty.vn"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              editable={!loading}
              accessibilityLabel="Email"
            />
          </View>

          <View style={styles.field}>
            <Text style={text.bodyStrong}>Mật khẩu</Text>
            <View style={styles.passwordRow}>
              <TextInput
                ref={passwordRef}
                style={[styles.input, styles.passwordInput]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={factor ? () => codeRef.current?.focus() : submit}
                editable={!loading}
                accessibilityLabel="Mật khẩu"
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                style={styles.eye}>
                {showPassword ? (
                  <EyeOff size={20} color={colors.mutedForeground} />
                ) : (
                  <Eye size={20} color={colors.mutedForeground} />
                )}
              </Pressable>
            </View>
          </View>

          {factor && (
            <View style={styles.field}>
              <Text style={text.bodyStrong}>Mã xác thực hoặc mã dự phòng</Text>
              <TextInput
                ref={codeRef}
                style={styles.input}
                value={code}
                onChangeText={setCode}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                accessibilityLabel="Mã xác thực hoặc mã dự phòng"
                editable={!loading}
                returnKeyType="go"
                onSubmitEditing={submit}
                maxLength={43}
              />
            </View>
          )}
          <Button label="Đăng nhập" onPress={submit} loading={loading} disabled={!canSubmit} />
          {DASHBOARD_ORIGIN ? (
            <View style={styles.accountLinks}>
              <Pressable accessibilityRole="link" onPress={() => void openAccountPage('/auth/register')} style={styles.back}>
                <Text style={styles.backLabel}>Tạo tài khoản</Text>
              </Pressable>
              <Pressable accessibilityRole="link" onPress={() => void openAccountPage('/auth/forgot')} style={styles.back}>
                <Text style={styles.backLabel}>Quên mật khẩu?</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Banner({ text: message }: { text: string }) {
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <TriangleAlert size={18} color={colors.destructive} />
      <Text style={[text.body, styles.bannerText]}>{message}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: space.xl, paddingBottom: space.xxl, gap: space.xxl },
  back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: space.sm },
  backLabel: { ...text.bodyStrong, color: colors.primary },
  brand: { gap: space.sm },
  brandName: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 40, color: colors.primary },
  form: { gap: space.lg },
  accountLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  field: { gap: space.sm - 2 },
  input: {
    minHeight: 48,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.background,
    paddingHorizontal: space.md,
    fontFamily: fonts.regular,
    fontSize: 16, // >= 16 để iOS không tự phóng to khi focus
    color: colors.foreground,
  },
  passwordRow: { justifyContent: 'center' },
  passwordInput: { paddingRight: 52 },
  eye: { position: 'absolute', right: 0, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  banner: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'flex-start',
    padding: space.md,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.destructive,
    backgroundColor: colors.background,
  },
  bannerText: { flex: 1 },
})

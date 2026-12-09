import { useState } from 'react'
import { StyleSheet, Switch, Text, View } from 'react-native'
import { useNotificationSettings } from '@/notifications/NotificationProvider'
import { colors, space, text } from '@/theme/tokens'
import { Card, SectionTitle } from './ui'

/** Công tắc nhận lời nhắc tư thế theo từng điện thoại. */
export function NotificationSettings() {
  const { enabled, permission, ready, setEnabled, push } = useNotificationSettings()
  const [busy, setBusy] = useState(false)

  async function toggle(on: boolean) {
    setBusy(true)
    try {
      await setEnabled(on)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <SectionTitle>Thông báo trên điện thoại</SectionTitle>
      <View style={styles.row}>
        <View style={styles.texts}>
          <Text style={text.bodyStrong} nativeID="notify-label">
            Thông báo khi ngồi sai
          </Text>
          <Text style={text.caption}>
            {permission === 'blocked'
              ? 'Thông báo đang bị tắt trong Cài đặt của điện thoại.'
              : 'Hiện thông báo khi bạn bắt đầu ngồi sai (tối đa 1 lần mỗi loại cảnh báo trong 5 phút).'}
          </Text>
        </View>
        <Switch
          value={enabled}
          onValueChange={toggle}
          disabled={!ready || busy}
          accessibilityLabel="Thông báo khi ngồi sai"
          accessibilityLabelledBy="notify-label"
          trackColor={{ false: colors.input, true: colors.primary }}
        />
      </View>
      {push === 'syncing' || push === 'unavailable' ? (
        <Text style={text.caption} accessibilityLiveRegion="polite">
          {push === 'syncing'
            ? 'Đang đồng bộ cài đặt thông báo…'
            : 'Chưa đồng bộ được cài đặt. Ứng dụng sẽ thử lại khi kết nối được.'}
        </Text>
      ) : null}
      {push === 'unconfigured' ? <Text style={text.caption}>Bản cài này chưa được cấu hình nhận push.</Text> : null}
      {push === 'active' ? <Text style={text.caption}>Điện thoại này đã đăng ký nhận thông báo kể cả khi đóng ứng dụng.</Text> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  texts: { flex: 1, gap: 2 },
})

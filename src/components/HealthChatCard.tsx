import { useRouter } from 'expo-router'
import { MessageCircle } from 'lucide-react-native'
import { StyleSheet, Text, View } from 'react-native'
import { Button, Card, SectionTitle } from '@/components/ui'
import { colors, space, text } from '@/theme/tokens'

/** Lối vào màn Trợ lý sức khỏe từ tab Hôm nay. Không gọi API ở đây. */
export function HealthChatCard() {
  const router = useRouter()
  return (
    <Card>
      <View style={styles.head}>
        <MessageCircle size={18} color={colors.primary} />
        <SectionTitle>Trợ lý sức khỏe</SectionTitle>
      </View>
      <Text style={text.caption}>Hỏi về tư thế ngồi, mỏi mắt, ngồi lâu hoặc số liệu của chính bạn.</Text>
      <Button label="Mở trợ lý" variant="outline" onPress={() => router.push('/health-chat')} />
    </Card>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
})

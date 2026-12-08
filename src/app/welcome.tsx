import { Link } from 'expo-router'
import { ArrowRight, BellRing, Building2, ChartNoAxesCombined, ShieldCheck } from 'lucide-react-native'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@/auth/context'
import { colors, fonts, space, text } from '@/theme/tokens'

const features = [
  {
    Icon: BellRing,
    title: 'Nhận lời nhắc chỉnh tư thế',
    description: 'Ứng dụng máy tính theo dõi tư thế qua camera. Bạn có thể bật thông báo trên điện thoại để nhận lời nhắc khi app đang chạy.',
  },
  {
    Icon: ChartNoAxesCombined,
    title: 'Xem lại từng phiên làm việc',
    description: 'Theo dõi lịch sử cảnh báo, điểm tư thế và thời gian ngồi sai theo ngày ngay trên điện thoại.',
  },
  {
    Icon: Building2,
    title: 'Theo dõi theo phòng ban',
    description: 'Quản trị viên tổ chức có thể xem thống kê tổng hợp và báo cáo theo phòng ban.',
  },
]

export default function WelcomeScreen() {
  const { notice } = useAuth()

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Image source={require('../../assets/welcome/posture-mark.png')} style={styles.mark} />
          <Text style={styles.brand}>Giám sát tư thế</Text>
        </View>

        <View style={styles.hero}>
          <Text accessibilityRole="header" style={styles.title}>Hiểu thói quen ngồi của bạn.</Text>
          <Text style={styles.lead}>
            Nhận lời nhắc chỉnh tư thế khi làm việc và xem lại từng phiên ngay trên điện thoại.
          </Text>
          {notice ? <Text accessibilityRole="alert" style={text.bodyStrong}>{notice}</Text> : null}
          <Link href="/login" style={styles.action} asChild>
            <Pressable>
              <Text style={styles.actionLabel}>Đăng nhập</Text>
              <ArrowRight size={18} color={colors.primaryForeground} />
            </Pressable>
          </Link>
          <View style={styles.heroFrame}>
            <Image
              accessible
              accessibilityLabel="Camera đặt bên hông bàn, hướng về người đang ngồi làm việc."
              source={require('../../assets/welcome/goc-lam-viec.jpg')}
              style={styles.heroImage}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Từ lời nhắc đến lịch sử.</Text>
          {features.map(({ Icon, title, description }) => (
            <View key={title} style={styles.feature}>
              <View style={styles.featureIcon}>
                <Icon size={22} color={colors.primary} />
              </View>
              <View style={styles.featureCopy}>
                <Text style={styles.featureTitle}>{title}</Text>
                <Text style={styles.description}>{description}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.privacy}>
          <ShieldCheck size={24} color={colors.primary} />
          <Text accessibilityRole="header" style={styles.sectionTitle}>Camera và quyền riêng tư.</Text>
          <Text style={styles.description}>
            Điện thoại không dùng camera để đo tư thế. Hình ảnh được phân tích trên máy tính và
            lịch sử chỉ lưu số đo, phiên làm việc và cảnh báo.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#faf8f4' },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: space.xl, paddingBottom: space.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  mark: { width: 36, height: 36 },
  brand: { ...text.bodyStrong, fontFamily: fonts.bold, flex: 1 },
  hero: { gap: space.lg, paddingTop: space.xl },
  title: { ...text.hero, fontSize: 36, lineHeight: 44, letterSpacing: -1.4 },
  lead: { ...text.body, fontSize: 16, lineHeight: 25, color: colors.mutedForeground },
  action: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  actionLabel: { ...text.bodyStrong, fontFamily: fonts.semibold, color: colors.primaryForeground, flexShrink: 1 },
  heroFrame: { aspectRatio: 1.44, borderRadius: 18, overflow: 'hidden', backgroundColor: '#e4d6c3' },
  heroImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  section: { gap: space.lg, paddingVertical: space.xxl },
  sectionTitle: { ...text.title, letterSpacing: -0.6 },
  feature: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    padding: space.lg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  featureIcon: { padding: space.sm, borderRadius: 10, backgroundColor: colors.accent },
  featureCopy: { flex: 1, gap: space.xs },
  featureTitle: { ...text.bodyStrong, fontFamily: fonts.semibold },
  description: { ...text.body, color: colors.mutedForeground },
  privacy: { gap: space.sm, padding: space.xl, borderRadius: 18, backgroundColor: '#edf1f4' },
})

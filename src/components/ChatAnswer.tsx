// Câu trả lời của trợ lý theo `kind` (bản mobile của GIT_frontend/src/pages/ChatPage.tsx).
import { ExternalLink, Info, Phone, TriangleAlert } from 'lucide-react-native'
import { useState } from 'react'
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { useApplyProposal } from '@/api/config'
import { Button, Card } from '@/components/ui'
import { isValidProposal, numberCitations, proposalText } from '@/lib/chat'
import type { ChatProposal, ChatResponse } from '@/lib/chatTypes'
import { toApiError } from '@/lib/errors'
import { colors, fonts, radius, space, text } from '@/theme/tokens'

function open(url: string, failure: string) {
  Linking.openURL(url).catch(() => Alert.alert('Không mở được', failure))
}

export function ChatAnswer({ response }: { response: ChatResponse }) {
  if (response.kind === 'red_flag') {
    return (
      <View accessibilityRole="alert" style={styles.redFlag}>
        <View style={styles.row}>
          <TriangleAlert size={22} color={colors.destructive} />
          <Text style={[text.section, styles.flex]}>Cần được bác sĩ kiểm tra ngay</Text>
        </View>
        <Text style={text.body}>{response.answer}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Gọi cấp cứu 115"
          onPress={() => open('tel:115', 'Máy này không gọi được từ ứng dụng. Hãy bấm số 115 trên điện thoại.')}
          style={({ pressed }) => [styles.call, pressed && styles.pressed]}>
          <Phone size={18} color={colors.primaryForeground} />
          <Text style={styles.callLabel}>Gọi 115</Text>
        </Pressable>
      </View>
    )
  }

  const { segments, sources } = numberCitations(response.answer, response.citations)
  const neutral = response.kind === 'fallback' || response.kind === 'refusal_out_of_scope'

  return (
    <Card style={neutral && styles.neutral}>
      {response.kind === 'fallback' ? (
        <View style={styles.row}>
          <Info size={18} color={colors.mutedForeground} />
          <Text style={[text.bodyStrong, styles.flex]}>
            Trợ lý tạm thời không trả lời được, đây là các thông tin liên quan nhất
          </Text>
        </View>
      ) : null}
      {response.cardsStatus === 'draft' ? <Text style={[text.caption, styles.badge]}>Thẻ chưa duyệt</Text> : null}
      <Text selectable style={text.body}>
        {segments.map((segment, i) =>
          typeof segment === 'string' ? (
            segment
          ) : (
            <Text key={i} accessibilityLabel={`Nguồn ${segment.join(', ')}`} style={styles.mark}>
              {segment.map((n) => `[${n}]`).join('')}
            </Text>
          ),
        )}
      </Text>
      {sources.length > 0 ? (
        <View style={styles.sources}>
          <Text accessibilityRole="header" style={text.bodyStrong}>Nguồn</Text>
          {sources.map((source) => (
            <View key={source.cardId} style={styles.source}>
              <Text style={[text.caption, styles.number]}>[{source.number}]</Text>
              <View style={[styles.flex, styles.items]}>
                {source.items.map((item, i) => {
                  const href = item.href
                  return href ? (
                    <Pressable
                      key={i}
                      accessibilityRole="link"
                      accessibilityLabel={`Nguồn ${source.number}: ${item.citation} (mở trình duyệt)`}
                      onPress={() => open(href, 'Không mở được trình duyệt cho nguồn này.')}
                      style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                      <Text style={text.caption}>{item.citation}</Text>
                      <View style={styles.openRow}>
                        <Text style={[text.caption, styles.openLabel]}>Mở nguồn</Text>
                        <ExternalLink size={12} color={colors.primary} />
                      </View>
                    </Pressable>
                  ) : (
                    <View key={i} style={styles.link}>
                      <Text style={text.caption}>{item.citation}</Text>
                      <Text style={[text.caption, styles.badge]}>Tài liệu của nhóm</Text>
                    </View>
                  )
                })}
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {response.proposal && isValidProposal(response.proposal) ? <ProposalCard proposal={response.proposal} /> : null}
    </Card>
  )
}

/** Chỉ ghi cấu hình khi người dùng bấm "Đồng ý" (docs/health-insight-chat.md mục 6.3). */
function ProposalCard({ proposal }: { proposal: ChatProposal }) {
  const apply = useApplyProposal()
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return <Text style={text.caption}>Đã bỏ qua đề xuất. Cài đặt giữ nguyên.</Text>

  return (
    <View style={styles.proposal}>
      <Text style={text.body}>
        <Text style={text.bodyStrong}>Đề xuất đổi cài đặt: </Text>
        {proposalText(proposal)}
      </Text>
      {apply.isSuccess ? (
        <Text accessibilityLiveRegion="polite" style={text.caption}>Đã lưu cấu hình theo đề xuất này.</Text>
      ) : (
        <>
          {apply.error ? (
            <Text accessibilityRole="alert" style={[text.caption, { color: colors.destructive }]}>
              Chưa lưu được cấu hình: {toApiError(apply.error).message}. Bạn có thể thử lại.
            </Text>
          ) : null}
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button label={apply.isPending ? 'Đang lưu…' : 'Đồng ý'} loading={apply.isPending} onPress={() => apply.mutate(proposal)} />
            </View>
            <View style={styles.flex}>
              <Button label="Bỏ qua" variant="outline" disabled={apply.isPending} onPress={() => setDismissed(true)} />
            </View>
          </View>
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  pressed: { opacity: 0.7 },
  neutral: { backgroundColor: colors.muted },
  redFlag: {
    backgroundColor: colors.background, borderColor: colors.destructive, borderWidth: 2, borderRadius: radius.panel,
    padding: space.lg, gap: space.md,
  },
  call: {
    minHeight: 52, borderRadius: radius.control, backgroundColor: colors.destructive, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: space.sm,
  },
  callLabel: { fontFamily: fonts.semibold, fontSize: 16, color: colors.primaryForeground },
  badge: {
    alignSelf: 'flex-start', paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: 12, borderWidth: 1,
    borderColor: colors.input,
  },
  mark: { fontFamily: fonts.medium, fontSize: 12, color: colors.primary },
  sources: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md, gap: space.sm },
  source: { flexDirection: 'row', gap: space.sm },
  number: { fontVariant: ['tabular-nums'] },
  items: { gap: space.sm },
  link: { minHeight: 44, gap: space.xs },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  openLabel: { color: colors.primary, fontFamily: fonts.medium },
  proposal: { backgroundColor: colors.accent, borderColor: colors.border, borderWidth: 1, borderRadius: radius.control, padding: space.md, gap: space.md },
  actions: { flexDirection: 'row', gap: space.sm },
})

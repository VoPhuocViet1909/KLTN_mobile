// Màn "Trợ lý sức khỏe" (bản mobile của GIT_frontend/src/pages/ChatPage.tsx).
import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { ChevronLeft, Send, ShieldAlert } from 'lucide-react-native'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CHAT_MOCK, sendChat } from '@/api/insights'
import { ChatAnswer } from '@/components/ChatAnswer'
import { useTopInset } from '@/components/topInset'
import { Button, Card, SectionTitle } from '@/components/ui'
import { chatErrorMessage, historyOf, MAX_MESSAGE, type Exchange } from '@/lib/chat'
import type { ChatRequest } from '@/lib/chatTypes'
import { toApiError } from '@/lib/errors'
import { colors, fonts, radius, space, text } from '@/theme/tokens'

const SUGGESTIONS = [
  'Nhìn màn hình lâu bị mỏi mắt, tôi nên làm gì?',
  'Cúi cổ khi làm việc có liên quan gì tới đau cổ?',
  'Bao lâu thì nên đứng dậy khi phải ngồi lâu?',
  'Tóm tắt số liệu tư thế của tôi trong tuần này',
]

export default function HealthChatScreen() {
  const router = useRouter()
  const topInset = useTopInset()
  const [conversation, setConversation] = useState(0)
  const [started, setStarted] = useState(false)
  const root = useRef<ComponentRef<typeof View>>(null)
  const [offset, setOffset] = useState(0)

  return (
    // KeyboardAvoidingView cần biết màn hình bắt đầu ở đâu trong cửa sổ (banner mất kết nối đẩy màn xuống).
    <View ref={root} style={styles.screen} onLayout={() => root.current?.measureInWindow((_x, y) => setOffset(y))}>
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={offset} style={styles.flex}>
        <View style={[styles.header, { paddingTop: topInset + space.sm }]}>
          <View style={styles.bar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={styles.back}>
              <ChevronLeft size={20} color={colors.primary} />
              <Text style={[text.body, styles.primaryText]}>Hôm nay</Text>
            </Pressable>
            {started ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setStarted(false)
                  setConversation((n) => n + 1)
                }}
                style={styles.back}>
                <Text style={[text.bodyStrong, styles.primaryText]}>Cuộc trò chuyện mới</Text>
              </Pressable>
            ) : null}
          </View>
          <Text accessibilityRole="header" style={text.title}>Trợ lý sức khỏe</Text>
          <View accessibilityRole="summary" style={styles.disclaimer}>
            <ShieldAlert size={18} color={colors.primary} />
            <Text style={[text.caption, styles.flex]}>
              <Text style={styles.strong}>Thông tin tham khảo dựa trên nghiên cứu, không chẩn đoán, không thay bác sĩ.</Text>{' '}
              Cuộc trò chuyện không được lưu: rời màn hình là mất.
            </Text>
          </View>
          {CHAT_MOCK ? (
            <Text style={[text.caption, styles.strong]}>Đang dùng dữ liệu giả (EXPO_PUBLIC_CHAT_MOCK).</Text>
          ) : null}
        </View>
        {/* Đổi key là bỏ toàn bộ hội thoại, kể cả câu đang chờ trả lời. */}
        <Conversation key={conversation} onStart={() => setStarted(true)} />
      </KeyboardAvoidingView>
    </View>
  )
}

/** Lịch sử chỉ nằm trong state: là dữ liệu sức khỏe nên không ghi xuống máy. */
function Conversation({ onStart }: { onStart: () => void }) {
  const insets = useSafeAreaInsets()
  const keyboardOpen = useKeyboardOpen()
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [draft, setDraft] = useState('')
  const list = useRef<ComponentRef<typeof ScrollView>>(null)
  // gcTime 0: rời màn là bỏ luôn câu hỏi/câu trả lời khỏi bộ nhớ đệm của TanStack Query.
  const chat = useMutation({ mutationFn: (body: ChatRequest) => sendChat(body), gcTime: 0 })

  const empty = !exchanges.length && !chat.isPending
  const scrollToNewest = () => {
    if (!empty) list.current?.scrollToEnd({ animated: true })
  }

  const send = (value: string) => {
    const message = value.trim()
    if (!message || chat.isPending) return
    setDraft('')
    onStart()
    chat.mutate(
      { message, history: historyOf(exchanges) },
      {
        onSuccess: (response) => setExchanges((all) => [...all, { question: message, response }]),
        // Lỗi: trả câu hỏi về ô nhập để gửi lại, trừ khi người dùng đã gõ câu khác.
        onError: () => setDraft((current) => current || message),
      },
    )
  }

  const canSend = !chat.isPending && !!draft.trim()

  return (
    <>
      <ScrollView
        ref={list}
        style={styles.flex}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={scrollToNewest}
        onLayout={scrollToNewest}>
        {empty ? (
          <Card>
            <SectionTitle>Bạn có thể hỏi</SectionTitle>
            {SUGGESTIONS.map((s) => (
              <Button key={s} label={s} variant="outline" onPress={() => send(s)} />
            ))}
          </Card>
        ) : null}
        {exchanges.map((e, i) => (
          <View key={i} style={styles.exchange}>
            <Question value={e.question} />
            <ChatAnswer response={e.response} />
          </View>
        ))}
        {chat.isPending ? (
          <>
            <Question value={chat.variables.message} />
            <View accessibilityLiveRegion="polite" style={styles.pending}>
              <ActivityIndicator color={colors.primary} />
              <Text style={text.caption}>Trợ lý đang trả lời…</Text>
            </View>
          </>
        ) : null}
        {chat.error ? (
          <Text accessibilityRole="alert" style={styles.error}>{chatErrorMessage(toApiError(chat.error))}</Text>
        ) : null}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: (keyboardOpen ? 0 : insets.bottom) + space.sm }]}>
        <View style={styles.inputRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={MAX_MESSAGE}
            placeholder="Nhập câu hỏi của bạn"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Câu hỏi của bạn"
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gửi"
            accessibilityState={{ disabled: !canSend, busy: chat.isPending }}
            disabled={!canSend}
            onPress={() => send(draft)}
            style={[styles.send, !canSend && styles.sendOff]}>
            <Send size={20} color={colors.primaryForeground} />
          </Pressable>
        </View>
        <Text style={[text.caption, styles.counter]}>{draft.length}/{MAX_MESSAGE} ký tự</Text>
      </View>
    </>
  )
}

function Question({ value }: { value: string }) {
  return (
    <View accessible accessibilityLabel={`Bạn hỏi: ${value}`} style={styles.question}>
      <Text style={text.body}>{value}</Text>
    </View>
  )
}

/** Bàn phím đang mở thì không đệm vùng an toàn dưới nữa (bàn phím đã chiếm chỗ đó). */
function useKeyboardOpen() {
  const [openState, setOpen] = useState(false)
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setOpen(false)),
    ]
    return () => subs.forEach((s) => s.remove())
  }, [])
  return openState
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  header: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  primaryText: { color: colors.primary },
  strong: { fontFamily: fonts.medium, color: colors.foreground },
  disclaimer: {
    flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', padding: space.md, borderRadius: radius.control,
    backgroundColor: colors.accent, borderWidth: 1, borderColor: colors.border,
  },
  messages: { padding: space.lg, gap: space.lg },
  exchange: { gap: space.lg },
  question: {
    alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: colors.accent, borderRadius: radius.panel,
    paddingHorizontal: space.lg, paddingVertical: space.md,
  },
  pending: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  error: {
    ...text.body, color: colors.destructive, backgroundColor: colors.background, borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.control, padding: space.md,
  },
  composer: {
    paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.xs, backgroundColor: colors.background,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  input: {
    flex: 1, minHeight: 48, maxHeight: 120, borderWidth: 1, borderColor: colors.input, borderRadius: radius.control,
    paddingHorizontal: space.md, paddingVertical: space.md, textAlignVertical: 'top',
    fontFamily: fonts.regular, fontSize: 14, color: colors.foreground, backgroundColor: colors.background,
  },
  send: { width: 48, height: 48, borderRadius: radius.control, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.55 },
  counter: { textAlign: 'right', fontVariant: ['tabular-nums'] },
})

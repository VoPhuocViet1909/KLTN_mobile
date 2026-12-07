// Chép từ GIT_frontend/src/lib/chat.ts (commit 67b4c43), giữ đồng bộ khi web đổi.
// Khác web: báo quá giờ (TIMEOUT) tách khỏi mất mạng. Kiểm bằng dev/check-chat.mjs nên chỉ import kiểu.
import type { ConfigValues } from '@/api/config'
import type { ChatCitation, ChatProposal, ChatResponse, ChatTurn } from './chatTypes'

export const MAX_MESSAGE = 1000
const MAX_HISTORY = 6
const MAX_HISTORY_TEXT = 2000

export type Exchange = { question: string; response: ChatResponse }

/** 6 lượt cuối (một câu hỏi hoặc một câu trả lời là một lượt), mỗi lượt tối đa 2000 ký tự. */
export function historyOf(exchanges: Exchange[]): ChatTurn[] {
  return exchanges
    .flatMap((e): ChatTurn[] => [
      { role: 'user', text: e.question },
      { role: 'model', text: e.response.answer.slice(0, MAX_HISTORY_TEXT) },
    ])
    .slice(-MAX_HISTORY)
}

export type Segment = string | number[]
export type CitedSource = { number: number; cardId: string; items: { citation: string; href: string | null }[] }

const ID = 'EC-[A-Z0-9]+(?:-[A-Z0-9]+)*'
// "[EC-A-1]", "[EC-A-1, EC-B-2]" hoặc mã đứng trần.
const MARK = new RegExp(`\\[\\s*${ID}(?:\\s*[,;]\\s*${ID})*\\s*\\]|${ID}`, 'g')

const hrefOf = (c: ChatCitation) =>
  c.doi ? `https://doi.org/${c.doi}` : c.url?.startsWith('https://') ? c.url : null

/**
 * Đổi mã thẻ trong câu thành số chú thích (đánh theo thứ tự xuất hiện) và gom nguồn theo thẻ. Một thẻ có thể có
 * nhiều nguồn. Mã không có trong `citations` bị bỏ khỏi câu; thẻ không được nhắc trong câu vẫn có trong danh sách.
 */
export function numberCitations(answer: string, citations: ChatCitation[]): { segments: Segment[]; sources: CitedSource[] } {
  const byCard = new Map<string, ChatCitation[]>()
  for (const c of citations) byCard.set(c.cardId, [...(byCard.get(c.cardId) ?? []), c])

  const numbers = new Map<string, number>()
  const numberOf = (cardId: string) => {
    if (!numbers.has(cardId)) numbers.set(cardId, numbers.size + 1)
    return numbers.get(cardId)!
  }

  const segments: Segment[] = []
  let end = 0
  for (const match of answer.matchAll(MARK)) {
    const refs = [...new Set(match[0].match(new RegExp(ID, 'g'))!.filter((id) => byCard.has(id)).map(numberOf))]
    let before = answer.slice(end, match.index)
    if (!refs.length) before = before.replace(/[ \t]+$/, '')
    if (before) segments.push(before)
    if (refs.length) segments.push(refs)
    end = match.index + match[0].length
  }
  if (end < answer.length) segments.push(answer.slice(end))
  byCard.forEach((_, cardId) => numberOf(cardId))

  const sources = [...numbers].map(([cardId, number]) => ({
    number,
    cardId,
    items: byCard.get(cardId)!.map((c) => ({ citation: c.citation, href: hrefOf(c) })),
  }))
  return { segments, sources }
}

// 9 cài đặt trợ lý được đề xuất (mục 6.3), giới hạn chép theo config.schema.json; [min, max] hoặc 'flag'.
const PROPOSABLE: Record<string, [number, number] | 'flag'> = {
  sit_limit_min: [0, 240],
  sit_repeat_min: [1, 120],
  eye_break_min: [0, 120],
  alert_sec: [1, 120],
  repeat_sec: [0, 3600],
  cooldown_sec: [0, 3600],
  notify_toast: 'flag',
  notify_sound: 'flag',
  notify_popup: 'flag',
}

/** Chỉ hiện thẻ đề xuất khi đúng khóa, đúng kiểu và trong giới hạn: nút "Đồng ý" ghi thẳng vào cấu hình. */
export function isValidProposal({ setting, value }: ChatProposal): boolean {
  const rule = Object.hasOwn(PROPOSABLE, setting) ? PROPOSABLE[setting] : undefined
  if (!rule) return false
  if (rule === 'flag') return typeof value === 'boolean'
  return typeof value === 'number' && value >= rule[0] && value <= rule[1]
}

export function proposalText({ label, value, unit }: ChatProposal): string {
  const shown = typeof value === 'boolean' ? (value ? 'Bật' : 'Tắt') : value.toLocaleString('vi-VN')
  return `${label}: ${shown}${unit ? ` ${unit}` : ''}`
}

/**
 * PUT /config/me thay TOÀN BỘ phần cá nhân, nên đọc `personal` mới nhất, gộp một khóa rồi ghi kèm version.
 * 409 RESOURCE_VERSION_CONFLICT thì đọc lại và làm lại, tối đa 2 lần.
 */
export async function mergeSetting(
  { setting, value }: { setting: string; value: number | boolean },
  io: {
    details: () => Promise<{ version?: number; personal: ConfigValues }>
    put: (body: ConfigValues, expectedVersion?: number) => Promise<ConfigValues>
  },
): Promise<ConfigValues> {
  for (let retries = 0; ; retries++) {
    const { version, personal } = await io.details()
    try {
      return await io.put({ ...personal, [setting]: value }, version)
    } catch (error) {
      if (retries >= 2 || (error as { code?: string }).code !== 'RESOURCE_VERSION_CONFLICT') throw error
    }
  }
}

export function chatErrorMessage({ status, code, message }: { status: number; code: string; message: string }): string {
  if (code === 'TIMEOUT') return 'Trợ lý trả lời quá lâu nên đã dừng chờ. Hãy gửi lại.'
  if (status === 0) return 'Không kết nối được máy chủ. Kiểm tra mạng rồi gửi lại.'
  if (status === 400) return `Câu hỏi chưa hợp lệ. Hãy viết không quá ${MAX_MESSAGE} ký tự rồi gửi lại.`
  if (status === 401) return 'Phiên đăng nhập đã hết. Hãy đăng nhập lại.'
  // Gateway đã có câu tiếng Việt riêng cho tổ chức tạm ngưng (lib/errors.ts).
  if (status === 403) return code === 'ORGANIZATION_INACTIVE' ? message : 'Tài khoản của bạn chưa được phép dùng trợ lý.'
  return 'Trợ lý chưa sẵn sàng. Hãy thử lại sau ít phút.'
}

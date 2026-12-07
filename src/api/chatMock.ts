// Chép từ GIT_frontend/src/lib/api/chatMock.ts (commit 67b4c43), giữ đồng bộ khi web đổi.
// DỮ LIỆU GIẢ cho EXPO_PUBLIC_CHAT_MOCK=true (chỉ lúc dev). Câu trả lời do người viết giao diện tự soạn, KHÔNG phải đầu ra
// của trợ lý; chỉ mã thẻ và trích dẫn là lấy thật từ kb/evidence_cards_v1.json của backend. Không dùng làm số liệu.
import type { ChatCitation, ChatRequest, ChatResponse } from '@/lib/chatTypes'

const cite = (cardId: string, citation: string, doi?: string): ChatCitation => ({ cardId, citation, doi })

const NECK = cite('EC-NECK-CAGNIE2007-1', 'Cagnie và cs. (2007). Individual and work related risk factors for neck pain among office workers: a cross sectional study. European Spine Journal.', '10.1007/s00586-006-0269-7')
const HEAD = cite('EC-NECK-MAHMOUD2019-1', 'Mahmoud và cs. (2019). The Relationship Between Forward Head Posture and Neck Pain: a Systematic Review and Meta-Analysis. Current Reviews in Musculoskeletal Medicine.', '10.1007/s12178-019-09594-y')
const EYE = cite('EC-EYE-TALENS2023-1', 'Talens-Estarelles và cs. (2023). The effects of breaks on digital eye strain, dry eye and binocular vision: Testing the 20-20-20 rule. Contact Lens and Anterior Eye.', '10.1016/j.clae.2022.101744')
const SIT = cite('EC-SIT-HEALY2008-1', 'Healy và cs. (2008). Breaks in Sedentary Time. Diabetes Care.', '10.2337/dc07-2046')
const APP = cite('EC-APP-HEALTHINSIGHT-5', 'Nhóm dự án. Cảnh báo nguy cơ sức khỏe (health-insight-service), docs/health-insight.md.')

const base: Omit<ChatResponse, 'answer' | 'kind'> = {
  citations: [],
  toolsUsed: ['search_evidence'],
  cardsStatus: 'verified',
  retrievalMode: 'embedding',
}

/** Chọn mẫu theo từ khóa để xem đủ các kiểu hiển thị. */
function pick(message: string): ChatResponse {
  const m = message.toLowerCase()
  if (/đau ngực|khó thở|cấp cứu/.test(m)) {
    return { ...base, toolsUsed: [], retrievalMode: null, kind: 'red_flag', answer: '[Dữ liệu giả] Dấu hiệu bạn mô tả cần được bác sĩ kiểm tra ngay. Hãy gọi cấp cứu 115 hoặc đến cơ sở y tế gần nhất.' }
  }
  if (/thuốc|thời tiết|bóng đá/.test(m)) {
    return { ...base, toolsUsed: [], retrievalMode: null, kind: 'refusal_out_of_scope', answer: '[Dữ liệu giả] Câu này ngoài phạm vi của mình. Mình trả lời được về thói quen ngồi, tư thế, ứng dụng này và số liệu của chính bạn.' }
  }
  if (/dự phòng|fallback/.test(m)) {
    return { ...base, kind: 'fallback', citations: [SIT, APP], answer: `[Dữ liệu giả] Xin lỗi, mình chưa viết được câu trả lời đáng tin cậy cho câu này.\n- Ngắt quãng thời gian ngồi nhiều hơn có liên quan với một số chỉ số chuyển hóa tốt hơn. [${SIT.cardId}]\n- Ứng dụng coi là đã nghỉ khi bạn vắng mặt đủ lâu. [${APP.cardId}]` }
  }
  if (/nhắc tôi|cài đặt/.test(m)) {
    return { ...base, kind: 'personal_data', toolsUsed: ['get_my_stats', 'propose_alert_change'], retrievalMode: null, answer: '[Dữ liệu giả] Mình đề xuất nhắc đứng dậy sau 45 phút ngồi liên tục. Nếu muốn áp dụng, bạn bấm Đồng ý bên dưới.', proposal: { setting: 'sit_limit_min', value: 45, unit: 'phút', label: 'Nhắc khi ngồi liên tục quá (0 = tắt)' } }
  }
  if (/của tôi|số liệu/.test(m)) {
    return { ...base, kind: 'personal_data', toolsUsed: ['get_my_stats'], retrievalMode: null, answer: '[Dữ liệu giả] Trong 7 ngày qua, đoạn ngồi liên tục dài nhất của bạn là 95 phút và 18% thời gian ngồi sai tư thế.' }
  }
  if (/mắt/.test(m)) {
    return { ...base, kind: 'answer', citations: [EYE], answer: `[Dữ liệu giả] Một thử nghiệm nhỏ cho thấy phần mềm nhắc nghỉ theo quy tắc 20-20-20 làm giảm triệu chứng mỏi mắt [${EYE.cardId}]. Mẫu nghiên cứu nhỏ và thời gian ngắn, nên coi đây là gợi ý.` }
  }
  if (/ngồi lâu|đứng dậy/.test(m)) {
    return { ...base, kind: 'answer', cardsStatus: 'draft', citations: [SIT, APP], answer: `[Dữ liệu giả] Ngắt quãng thời gian ngồi có liên quan với một số chỉ số chuyển hóa tốt hơn [${SIT.cardId}]. Trong ứng dụng, vắng mặt đủ lâu mới được tính là một lần nghỉ [${APP.cardId}].` }
  }
  return { ...base, kind: 'answer', citations: [NECK, HEAD], answer: `[Dữ liệu giả] Giữ cổ cúi ra trước lâu có liên quan với đau cổ ở nhân viên văn phòng [${NECK.cardId}]. Người lớn bị đau cổ cũng thường đưa đầu ra trước nhiều hơn [${HEAD.cardId}]. Đây là mối liên quan, chưa chứng minh quan hệ nhân quả.` }
}

export async function mockChat({ message }: ChatRequest): Promise<ChatResponse> {
  await new Promise((resolve) => setTimeout(resolve, 900))
  return pick(message)
}

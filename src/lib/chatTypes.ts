// Chép từ GIT_frontend/src/lib/api/insights.ts (commit 67b4c43, phần chat), giữ đồng bộ khi web đổi.
// Hợp đồng: backend docs/health-insight-chat.md mục 6.1.

export type ChatKind = 'answer' | 'personal_data' | 'refusal_out_of_scope' | 'red_flag' | 'fallback'

export interface ChatTurn {
  role: 'user' | 'model'
  text: string
}

export interface ChatRequest {
  /** tối đa 1000 ký tự */
  message: string
  history?: ChatTurn[]
}

export interface ChatCitation {
  cardId: string
  citation: string
  doi?: string
  url?: string
}

/** Đề xuất đổi cài đặt; chưa ghi gì cho tới khi người dùng đồng ý (mục 6.3). */
export interface ChatProposal {
  setting: string
  value: number | boolean
  /** null với cài đặt bật/tắt */
  unit: string | null
  label: string
}

export interface ChatResponse {
  answer: string
  citations: ChatCitation[]
  toolsUsed: string[]
  kind: ChatKind
  cardsStatus: 'verified' | 'draft'
  retrievalMode: 'embedding' | 'hybrid' | 'bm25' | null
  proposal?: ChatProposal
}

// Chép từ GIT_frontend/dev/check-chat.mjs (commit 67b4c43). Kiểm hàm thuần của màn Trợ lý sức khỏe (src/lib/chat.ts):
// node --experimental-strip-types dev/check-chat.mjs
import assert from 'node:assert/strict'
import { chatErrorMessage, historyOf, isValidProposal, mergeSetting, numberCitations, proposalText } from '../src/lib/chat.ts'

// --- Trích dẫn
const cite = (cardId, extra = {}) => ({ cardId, citation: `Nguồn ${cardId}`, ...extra })
const a = numberCitations('Ý một [EC-B-2]. Ý hai [EC-A-1, EC-B-2]. Lạ [EC-X-9].', [
  cite('EC-A-1', { doi: '10.1/a' }),
  cite('EC-B-2', { url: 'https://example.org/b' }),
  cite('EC-B-2'),
  cite('EC-C-3', { url: 'javascript:alert(1)' }),
])
assert.deepEqual(a.segments, ['Ý một ', [1], '. Ý hai ', [2, 1], '. Lạ', '.'], 'số theo thứ tự xuất hiện, mã lạ bị bỏ')
assert.deepEqual(a.sources.map((s) => [s.number, s.cardId]), [[1, 'EC-B-2'], [2, 'EC-A-1'], [3, 'EC-C-3']])
assert.deepEqual(a.sources[0].items.map((i) => i.href), ['https://example.org/b', null], 'một thẻ nhiều nguồn')
assert.equal(a.sources[1].items[0].href, 'https://doi.org/10.1/a')
assert.equal(a.sources[2].items[0].href, null, 'không mở liên kết lạ')
assert.deepEqual(numberCitations('Không có nguồn.', []), { segments: ['Không có nguồn.'], sources: [] })
assert.deepEqual(numberCitations('Mã trần EC-A-1 ở đây', [cite('EC-A-1')]).segments, ['Mã trần ', [1], ' ở đây'])

// --- Lịch sử gửi đi: 6 lượt cuối, bắt đầu bằng câu hỏi
const exchanges = [1, 2, 3, 4].map((n) => ({ question: `q${n}`, response: { answer: n === 4 ? 'x'.repeat(2500) : `a${n}` } }))
const history = historyOf(exchanges)
assert.deepEqual(history.map((t) => t.role), ['user', 'model', 'user', 'model', 'user', 'model'])
assert.equal(history[0].text, 'q2')
assert.equal(history[5].text.length, 2000)

// --- Đề xuất
assert.equal(isValidProposal({ setting: 'sit_limit_min', value: 45 }), true)
assert.equal(isValidProposal({ setting: 'notify_sound', value: false }), true)
assert.equal(isValidProposal({ setting: 'sit_limit_min', value: 241 }), false)
assert.equal(isValidProposal({ setting: 'sit_repeat_min', value: 0 }), false)
assert.equal(isValidProposal({ setting: 'notify_sound', value: 1 }), false)
assert.equal(isValidProposal({ setting: 'api_base_url', value: 1 }), false, 'chỉ 9 cài đặt')
assert.equal(isValidProposal({ setting: 'toString', value: 1 }), false)
assert.equal(proposalText({ label: 'Nhắc lại khi vẫn ngồi', value: 15, unit: 'phút' }), 'Nhắc lại khi vẫn ngồi: 15 phút')
assert.equal(proposalText({ label: 'Âm báo', value: false, unit: null }), 'Âm báo: Tắt')

// --- Gộp cấu hình mục 6.3
const conflict = Object.assign(new Error('conflict'), { code: 'RESOURCE_VERSION_CONFLICT' })
function server(failures, error = conflict) {
  const state = { reads: 0, puts: [] }
  state.io = {
    details: async () => ({ version: ++state.reads, personal: { alert_sec: 7, camera_focal_px: 600, clear_sec: state.reads } }),
    put: async (body, version) => {
      state.puts.push({ body, version })
      if (state.puts.length <= failures) throw error
      return body
    },
  }
  return state
}
const proposal = { setting: 'sit_limit_min', value: 45 }

let s = server(0)
await mergeSetting(proposal, s.io)
assert.deepEqual(s.puts, [{ body: { alert_sec: 7, camera_focal_px: 600, clear_sec: 1, sit_limit_min: 45 }, version: 1 }], 'giữ mọi khóa cá nhân')

s = server(2)
await mergeSetting(proposal, s.io)
assert.equal(s.puts.length, 3, '409 hai lần rồi thành công')
assert.equal(s.puts[2].version, 3, 'mỗi lần đọc lại version mới')
assert.equal(s.puts[2].body.clear_sec, 3, 'gộp vào bản mới nhất')

s = server(3)
await assert.rejects(mergeSetting(proposal, s.io), conflict)
assert.equal(s.puts.length, 3, 'chỉ làm lại tối đa 2 lần')

s = server(1, Object.assign(new Error('bad'), { code: 'VALIDATION_FAILED' }))
await assert.rejects(mergeSetting(proposal, s.io), /bad/)
assert.equal(s.puts.length, 1, 'lỗi khác không làm lại')

// --- Lỗi
const message = (status, code = 'X') => chatErrorMessage({ status, code, message: 'Tổ chức tạm ngưng' })
assert.match(message(0), /Không kết nối được/)
assert.match(message(0, 'TIMEOUT'), /quá lâu/)
assert.match(message(400), /1000 ký tự/)
assert.match(message(401), /đăng nhập lại/)
assert.match(message(403), /chưa được phép/)
assert.equal(message(403, 'ORGANIZATION_INACTIVE'), 'Tổ chức tạm ngưng')
assert.match(message(500), /chưa sẵn sàng/)
console.log('PASS: chat helpers (trích dẫn, lịch sử, đề xuất, gộp cấu hình, thông báo lỗi)')

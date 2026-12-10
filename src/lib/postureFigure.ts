// Chép từ GIT_frontend/src/lib/postureFigure.ts (nhánh feat/posture-figure), không đổi gì. Giữ đồng bộ khi web đổi.
// Hình người nộm nhìn ngang (góc camera hông) cho từng lớp tư thế; vẽ lại gọn hơn hình 3D của Desktop
// (posture_model/ui/posture_illustration.py), cùng ý: tô màu phần cơ thể bị lỗi, bàn + màn hình làm mốc.
// Chỉ có hình học thuần, không phụ thuộc React: web vẽ bằng <svg>, Mobile chép file này sang
// GIT_mobile/src/lib và vẽ bằng react-native-svg – sửa ở đây rồi chép lại.
import type { PostureClass } from './postureClass'

/** Vai trò màu; mỗi nền tảng tự đổi sang token của mình. */
export type FigureRole =
  | 'floor' | 'seat' | 'frame' | 'screen' | 'plumb'
  | 'shirt' | 'sleeve' | 'pants' | 'skin' | 'hair' | 'shoe' | 'eye' | 'warn'

export type FigureShape =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; width: number; role: FigureRole; dash?: string }
  | { kind: 'circle'; cx: number; cy: number; r: number; role: FigureRole }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; role: FigureRole }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; rx: number; role: FigureRole }
  /** `width` có = đường viền dày (thân người), không có = mảng tô kín (tóc) */
  | { kind: 'path'; d: string; role: FigureRole; width?: number }

export const FIGURE_VIEWBOX = { width: 200, height: 160 } as const

/** Lời khuyên chỉnh tư thế, cùng câu với Desktop (posture_guidance.py). */
export const CLASS_TIP: Record<PostureClass, string> = {
  GOOD: 'Tai, vai và hông thẳng một đường; lưng tựa nhẹ vào ghế, mắt ngang mép trên màn hình.',
  FORWARD_HEAD: 'Thu nhẹ cằm, đưa đầu về trên vai.',
  SLOUCH: 'Thử ngồi thẳng lại và tựa nhẹ lưng vào ghế.',
  LEAN_FORWARD: 'Đưa thân người về thẳng trên hông.',
  LEAN_BACKWARD: 'Đưa thân người nhẹ về phía trước, về thẳng trên hông.',
  NECK_EXTENSION: 'Hạ nhẹ cằm và nhìn thẳng về màn hình.',
}

interface Pose {
  /** góc hông→vai so với phương đứng (độ), dương = về phía màn hình */
  trunk: number
  /** độ cong lưng (px), dương = lưng khom ra sau */
  bow: number
  /** chiều dài thân; gù lưng thì ngắn lại */
  trunkLen: number
  /** góc vai→đầu so với phương đứng (độ) */
  neck: number
  /** hướng mặt (độ), dương = cúi xuống, âm = ngửa lên */
  pitch: number
}

// Các góc có chủ ý phóng đại để nhìn ra khác biệt ở cỡ nhỏ (như hình Desktop).
const POSES: Record<PostureClass, Pose> = {
  GOOD: { trunk: 0, bow: 0, trunkLen: 44, neck: 2, pitch: 8 },
  FORWARD_HEAD: { trunk: 2, bow: 0, trunkLen: 44, neck: 44, pitch: -4 },
  SLOUCH: { trunk: 10, bow: 9, trunkLen: 40, neck: 40, pitch: 4 },
  LEAN_FORWARD: { trunk: 30, bow: 0, trunkLen: 44, neck: 34, pitch: 18 },
  LEAN_BACKWARD: { trunk: -24, bow: 0, trunkLen: 44, neck: -6, pitch: 10 },
  NECK_EXTENSION: { trunk: 0, bow: 0, trunkLen: 44, neck: -16, pitch: -34 },
}

const HEAD_ISSUES: PostureClass[] = ['FORWARD_HEAD', 'NECK_EXTENSION']
const BACK_ISSUES: PostureClass[] = ['SLOUCH', 'LEAN_FORWARD', 'LEAN_BACKWARD']

type P = readonly [number, number]
const rad = (deg: number) => (deg * Math.PI) / 180
const r1 = (n: number) => Math.round(n * 10) / 10
const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k]
/** vector đơn vị nghiêng `deg` độ so với phương đứng hướng lên (trục y của SVG hướng xuống) */
const up = (deg: number): P => [Math.sin(rad(deg)), -Math.cos(rad(deg))]
/** vector đơn vị theo góc toán học trên màn hình (0 = sang phải, dương = xoay xuống) */
const dir = (deg: number): P => [Math.cos(rad(deg)), Math.sin(rad(deg))]

const HIP: P = [76, 110]
const KNEE: P = [118, 112]
const ANKLE: P = [120, 145]
const HAND_ON_DESK: P = [116, 88]
const UPPER_ARM = 24
const FOREARM = 24

/** Khuỷu tay theo hai đoạn xương bằng nhau, gập xuống dưới; với không tới thì duỗi thẳng về phía bàn phím. */
function arm(shoulder: P): { elbow: P; wrist: P } {
  const dx = HAND_ON_DESK[0] - shoulder[0]
  const dy = HAND_ON_DESK[1] - shoulder[1]
  const dist = Math.hypot(dx, dy)
  const reach = Math.min(dist, UPPER_ARM + FOREARM - 0.5)
  const base = Math.atan2(dy, dx)
  const bend = Math.acos(Math.min(1, reach / (2 * UPPER_ARM)))
  const candidates = [base + bend, base - bend].map((a): P => [shoulder[0] + Math.cos(a) * UPPER_ARM, shoulder[1] + Math.sin(a) * UPPER_ARM])
  const elbow = candidates[0][1] >= candidates[1][1] ? candidates[0] : candidates[1]
  const wrist: P = [shoulder[0] + (dx / dist) * reach, shoulder[1] + (dy / dist) * reach]
  return { elbow, wrist: reach < dist ? wrist : HAND_ON_DESK }
}

/** Các hình cần vẽ theo thứ tự từ sau ra trước, trong khung FIGURE_VIEWBOX. */
export function postureFigure(posture: PostureClass): FigureShape[] {
  const p = POSES[posture]
  const head = HEAD_ISSUES.includes(posture)
  const back = BACK_ISSUES.includes(posture)
  const out: FigureShape[] = []
  const line = (a: P, b: P, width: number, role: FigureRole, dash?: string) =>
    out.push({ kind: 'line', x1: r1(a[0]), y1: r1(a[1]), x2: r1(b[0]), y2: r1(b[1]), width, role, ...(dash ? { dash } : {}) })
  const circle = (c: P, r: number, role: FigureRole) => out.push({ kind: 'circle', cx: r1(c[0]), cy: r1(c[1]), r, role })
  const rect = (x: number, y: number, w: number, h: number, rx: number, role: FigureRole) =>
    out.push({ kind: 'rect', x, y, w, h, rx, role })

  // Sàn, ghế (lưng ghế ngả theo người khi ngả ra sau), bàn, bàn phím, màn hình.
  out.push({ kind: 'ellipse', cx: 104, cy: 150, rx: 86, ry: 6, role: 'floor' })
  const rest = Math.min(p.trunk, 0) - 4
  const restBottom = add(add(HIP, up(rest - 90), 16), up(rest), -2)
  line(restBottom, add(restBottom, up(rest), 42), 7, 'seat')
  line([74, 126], [74, 141], 4, 'frame')
  line([58, 145], [92, 145], 4, 'frame')
  rect(52, 118, 46, 7, 3.5, 'seat')
  rect(186, 94, 4, 52, 2, 'frame')
  rect(102, 89, 92, 5, 2.5, 'seat')
  rect(110, 86, 18, 3, 1.5, 'frame')
  rect(162, 86, 22, 3, 1.5, 'frame')
  line([173, 86], [173, 70], 3, 'frame')
  rect(165, 40, 7, 34, 2.5, 'frame')
  line([165.5, 43], [165.5, 71], 1.6, 'screen')

  // Đường dọi qua hông: ngồi đúng thì tai – vai – hông nằm trên đường này.
  line([HIP[0], HIP[1] - 4], [HIP[0], 18], 1.2, 'plumb', '3 3')

  // Chân (một bên, nhìn ngang).
  line(HIP, KNEE, 18, 'pants')
  line(KNEE, ANKLE, 13, 'pants')
  line([ANKLE[0] - 1, ANKLE[1] + 1], [ANKLE[0] + 11, ANKLE[1] + 2], 7, 'shoe')

  // Thân: đường cong bậc hai từ hông lên vai, gù lưng thì võng ra sau.
  const shoulder = add(HIP, up(p.trunk), p.trunkLen)
  const mid = add(add(HIP, up(p.trunk), p.trunkLen / 2), up(p.trunk - 90), p.bow)
  const torsoRole: FigureRole = back ? 'warn' : 'shirt'
  circle(HIP, 11, 'pants')
  out.push({
    kind: 'path',
    d: `M${r1(HIP[0])} ${r1(HIP[1] - 4)} Q${r1(mid[0])} ${r1(mid[1])} ${r1(shoulder[0])} ${r1(shoulder[1])}`,
    role: torsoRole,
    width: 22,
  })

  // Cổ và đầu; mặt quay theo pitch để thấy cúi / ngửa.
  const skin: FigureRole = head ? 'warn' : 'skin'
  const neckTop = add(shoulder, up(p.neck), 13)
  const center = add(neckTop, up(p.neck), 8)
  line(shoulder, neckTop, 9, skin)
  circle(center, 12, skin)
  const face = p.pitch
  const hairFrom = add(center, dir(face - 200), 12.6)
  const hairTo = add(center, dir(face - 62), 12.6)
  out.push({
    kind: 'path',
    d: `M${r1(hairFrom[0])} ${r1(hairFrom[1])} A12.6 12.6 0 0 1 ${r1(hairTo[0])} ${r1(hairTo[1])} Z`,
    role: 'hair',
  })
  circle(add(center, dir(face), 11.5), 2.6, skin)
  circle(add(add(center, dir(face), 6), dir(face - 90), 2.5), 1.4, 'eye')

  // Tay: tay áo đậm hơn thân để không chìm vào áo, cẳng tay + bàn tay màu da, đặt lên bàn phím.
  const { elbow, wrist } = arm(shoulder)
  line(shoulder, elbow, 9, 'sleeve')
  line(elbow, wrist, 7, 'skin')
  circle(wrist, 4, 'skin')
  circle(shoulder, 5.5, 'sleeve')
  return out
}

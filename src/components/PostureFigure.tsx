// Bản Mobile của GIT_frontend/src/components/PostureFigure.tsx: cùng hình học (src/lib/postureFigure.ts), vẽ bằng react-native-svg.
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg'
import { Segmented } from '@/components/ui'
import { CLASS_LABEL, type PostureClass } from '@/lib/postureClass'
import { CLASS_TIP, FIGURE_VIEWBOX, postureFigure, type FigureRole, type FigureShape } from '@/lib/postureFigure'
import { colors, radius, space, text } from '@/theme/tokens'

/** Cùng bảng vai trò → token như web; phần cơ thể bị lỗi dùng destructive. */
const ROLE_COLOR: Record<FigureRole, string> = {
  floor: colors.muted,
  seat: colors.input,
  frame: colors.mutedForeground,
  screen: colors.chart[1],
  plumb: colors.mutedForeground,
  shirt: colors.primary,
  sleeve: colors.chart[2],
  pants: colors.chart[4],
  skin: colors.chart[3],
  hair: colors.chart[4],
  shoe: colors.foreground,
  eye: colors.foreground,
  warn: colors.destructive,
}

function Shape({ s }: { s: FigureShape }) {
  const color = ROLE_COLOR[s.role]
  switch (s.kind) {
    case 'line':
      return <Line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={color} strokeWidth={s.width} strokeLinecap="round" strokeDasharray={s.dash} />
    case 'circle':
      return <Circle cx={s.cx} cy={s.cy} r={s.r} fill={color} />
    case 'ellipse':
      return <Ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={color} />
    case 'rect':
      return <Rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} fill={color} />
    case 'path':
      return s.width
        ? <Path d={s.d} fill="none" stroke={color} strokeWidth={s.width} strokeLinecap="round" />
        : <Path d={s.d} fill={color} />
  }
}

/** Người nộm nhìn ngang cho một lớp tư thế, co theo chiều rộng khung chứa. */
export function PostureFigure({ posture, label }: { posture: PostureClass; label: string }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.frame}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${FIGURE_VIEWBOX.width} ${FIGURE_VIEWBOX.height}`}>
        {postureFigure(posture).map((s, i) => <Shape key={i} s={s} />)}
      </Svg>
    </View>
  )
}

/** Cặp hình "tư thế của bạn / cách chỉnh" cho tối đa 3 lớp xấu gặp nhiều nhất; chưa có lớp xấu thì chỉ hiện tư thế tham khảo. */
export function PostureGuide({ bad }: { bad: PostureClass[] }) {
  const options = bad.slice(0, 3)
  const [picked, setPicked] = useState<PostureClass | null>(null)
  const current = picked && options.includes(picked) ? picked : options[0] ?? null

  return (
    <View style={styles.guide}>
      <Text style={text.bodyStrong}>Minh họa tư thế</Text>
      {options.length > 1 && current ? (
        <Segmented
          label="Chọn tư thế cần xem minh họa"
          options={options.map((c) => ({ value: c, label: CLASS_LABEL[c] }))}
          value={current}
          onChange={setPicked}
        />
      ) : null}
      <View style={styles.row}>
        {current ? (
          <View style={styles.col}>
            <PostureFigure posture={current} label={`Minh họa lỗi: ${CLASS_LABEL[current]}`} />
            <Text style={text.bodyStrong}>Của bạn: {CLASS_LABEL[current]}</Text>
            <Text style={text.caption}>Phần tô đỏ lệch khỏi đường dọi.</Text>
          </View>
        ) : null}
        <View style={styles.col}>
          <PostureFigure posture="GOOD" label="Tư thế ngồi đúng: tai, vai và hông thẳng một đường" />
          <Text style={text.bodyStrong}>{current ? 'Cách chỉnh' : 'Tư thế tham khảo'}</Text>
          <Text style={text.caption}>{CLASS_TIP[current ?? 'GOOD']}</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  guide: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  col: { flex: 1, gap: 2 },
  frame: {
    width: '100%',
    aspectRatio: FIGURE_VIEWBOX.width / FIGURE_VIEWBOX.height,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.control,
    backgroundColor: colors.background,
    padding: 2,
  },
})

// 仪表板「现在这一节」的纯逻辑(无副作用,可单测)。
// 输入是当天实际课表 + 默认节次表,算出此刻的状态与要展示的那一节。

import { PERIOD_TYPE_LABELS } from '@/api/semesters'
import type { PeriodType } from '@/api/semesters'
import type { ActualDay, ActualSlot } from '@/api/timetables'

export type NowStatus =
  | 'lesson' // 正在上课(展示本节)
  | 'break' // 课间/午休/自习(展示下一节)
  | 'not-started' // 今天的课还没开始(展示第一节)
  | 'finished' // 今天的课都上完了
  | 'holiday' // 今天放假
  | 'no-class' // 今天没有课(周末/无课日)
  | 'unpublished' // 课表还没发布
  | 'workday-pending' // 调休上班日,课表还没复制

export interface PeriodLike {
  weekday: number
  period_no: number
  type: PeriodType | string
  start_time: string | null | undefined
  end_time: string | null | undefined
}

export interface NowOverviewInput {
  /** 今天的实际课表(null 表示取不到,按今天没有课处理) */
  today: ActualDay | null
  /** 默认节次表当天(weekday)的节次,带起讫时间 */
  periods: PeriodLike[]
  /** 已发布课表里的班级总数(用来算本节没课的班数) */
  totalClasses: number
  /** 是否已有已发布课表 */
  published: boolean
  now?: Date
}

export interface NowOverview {
  status: NowStatus
  message: string
  /** 要展示的节次(没有时为 null,如放学后/放假) */
  periodNo: number | null
  /** 要展示那一节的起讫,如 "10:00–10:40" */
  periodRange: string
  /** 要展示那一节各班的课 */
  slots: ActualSlot[]
  /** 已发布班级里本节没课的班数 */
  noLessonCount: number
}

/** "HH:MM" 或 "HH:MM:SS" → 当天分钟数。 */
export function minutesOf(t: string): number {
  const [h = '0', m = '0'] = t.split(':')
  return Number(h) * 60 + Number(m)
}

function fmtRange(start: string, end: string): string {
  const short = (t: string) => t.slice(0, 5)
  return `${short(start)}–${short(end)}`
}

export function resolveNowOverview(input: NowOverviewInput): NowOverview {
  const { today, periods, totalClasses, published } = input
  const now = input.now ?? new Date()
  const empty = (status: NowStatus, message: string): NowOverview => ({
    status, message, periodNo: null, periodRange: '', slots: [], noLessonCount: 0,
  })

  if (!published) return empty('unpublished', '课表还没发布')
  if (today && today.holiday_titles.length > 0) {
    return empty('holiday', `今天放假：${today.holiday_titles.join('、')}`)
  }
  if (today?.workday_pending) {
    const title = today.workday_title ? `（${today.workday_title}）` : ''
    return empty('workday-pending', `今天是调休上班日${title}，课表还没复制`)
  }
  if (!today || today.slots.length === 0) {
    return empty('no-class', '今天没有课')
  }

  // 当天节次按时间排;只看带起讫时间的节次。
  type TimedPeriod = PeriodLike & { start_time: string; end_time: string; start: number; end: number }
  const timed: TimedPeriod[] = periods
    .filter((p): p is PeriodLike & { start_time: string; end_time: string } => !!p.start_time && !!p.end_time)
    .map((p) => ({ ...p, start: minutesOf(p.start_time), end: minutesOf(p.end_time) }))
    .sort((a, b) => a.start - b.start)
  const regular = timed.filter((p) => p.type === 'regular')
  if (regular.length === 0) return empty('no-class', '今天没有课')

  const nowMin = now.getHours() * 60 + now.getMinutes()
  const slotsOf = (periodNo: number): ActualSlot[] =>
    today.slots.filter((s) => s.period_no === periodNo)
  const noLessonCount = (periodNo: number): number => {
    if (totalClasses <= 0) return 0
    const withLesson = new Set(slotsOf(periodNo).map((s) => s.class_unit_id)).size
    return Math.max(0, totalClasses - withLesson)
  }
  const show = (status: NowStatus, message: string, p: TimedPeriod): NowOverview => ({
    status,
    message,
    periodNo: p.period_no,
    periodRange: fmtRange(p.start_time, p.end_time),
    slots: slotsOf(p.period_no),
    noLessonCount: noLessonCount(p.period_no),
  })

  // 现在正落在某一节里(可能是上课,也可能是午休/自习等休息时段)。
  const containing = timed.find((p) => nowMin >= p.start && nowMin < p.end)
  if (containing) {
    if (containing.type === 'regular') {
      return show(
        'lesson',
        `现在是第 ${containing.period_no} 节 ${fmtRange(containing.start_time, containing.end_time)}`,
        containing,
      )
    }
    const next = regular.find((p) => p.start > nowMin)
    if (!next) return empty('finished', '今天的课都上完了')
    const label = PERIOD_TYPE_LABELS[containing.type as PeriodType] ?? '休息'
    return show(
      'break',
      `现在是${label}，下一节第 ${next.period_no} 节 ${next.start_time.slice(0, 5)} 开始`,
      next,
    )
  }

  // 不在任何一节里:课间,或还没开始,或已放学。
  const next = regular.find((p) => p.start > nowMin)
  if (!next) return empty('finished', '今天的课都上完了')
  if (nowMin < regular[0].start) {
    return show(
      'not-started',
      `今天的课还没开始，第 ${next.period_no} 节 ${next.start_time.slice(0, 5)} 开始`,
      next,
    )
  }
  return show(
    'break',
    `现在是课间，下一节第 ${next.period_no} 节 ${next.start_time.slice(0, 5)} 开始`,
    next,
  )
}

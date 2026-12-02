// 课表查询周课表两栏用的纯逻辑(2026-12-02):本周概览统计、本周异动筛选、
// 本周一到周五的日期范围。抽出来方便单测,组件里只做展示与拉数据。

import type { ActualDay } from '@/api/timetables'

/** 概览统计的输入:已发布课表里的一条排课记录(只取用到的字段)。 */
export interface OverviewEntry {
  subject: string
  span: number
  week_parity?: 'odd' | 'even' | null
  teachers: string[]
  classes: string[]
}

export interface WeekOverview {
  /** 本周总节数:连堂按 span 计;单双周只计本周生效的(见 parityApplied)。 */
  total: number
  bySubject: { subject: string; count: number }[]
  /** 班级视角:每科的任课老师。 */
  teachersBySubject: { subject: string; teachers: string[] }[]
  /** 教师/场地视角:每个班的科目与节数,按节数倒序。 */
  classesTaught: { className: string; subjects: string[]; count: number }[]
  /** 单双周过滤是否生效(后端没给本周单双周时为 false,单双周按 1 节计)。 */
  parityApplied: boolean
}

function isActiveThisWeek(
  e: OverviewEntry,
  parity: 'odd' | 'even' | null,
): boolean {
  if (!parity) return true
  if (!e.week_parity) return true
  return e.week_parity === parity
}

/**
 * 本周概览统计。计数口径:一笔排课计 span 节(连堂 2 节计 2 节);
 * 单双周的课只在它生效的那周计入,后端没给本周单双周时全部计入。
 */
export function summarizeWeekOverview(
  entries: OverviewEntry[],
  parity: 'odd' | 'even' | null,
): WeekOverview {
  const active = entries.filter((e) => isActiveThisWeek(e, parity))
  const total = active.reduce((s, e) => s + (e.span || 1), 0)
  const bySubjectMap = new Map<string, number>()
  const teachersMap = new Map<string, Set<string>>()
  const classesMap = new Map<string, { subjects: Set<string>; count: number }>()
  for (const e of active) {
    const n = e.span || 1
    bySubjectMap.set(e.subject, (bySubjectMap.get(e.subject) ?? 0) + n)
    if (!teachersMap.has(e.subject)) teachersMap.set(e.subject, new Set())
    for (const t of e.teachers) teachersMap.get(e.subject)!.add(t)
    for (const c of e.classes) {
      if (!classesMap.has(c)) classesMap.set(c, { subjects: new Set(), count: 0 })
      const rec = classesMap.get(c)!
      rec.subjects.add(e.subject)
      rec.count += n
    }
  }
  const bySubject = [...bySubjectMap.entries()]
    .map(([subject, count]) => ({ subject, count }))
    .sort((a, b) => b.count - a.count || a.subject.localeCompare(b.subject, 'zh'))
  const teachersBySubject = [...teachersMap.entries()]
    .map(([subject, set]) => ({ subject, teachers: [...set] }))
    .sort((a, b) => {
      const ca = bySubjectMap.get(a.subject) ?? 0
      const cb = bySubjectMap.get(b.subject) ?? 0
      return cb - ca || a.subject.localeCompare(b.subject, 'zh')
    })
  const classesTaught = [...classesMap.entries()]
    .map(([className, rec]) => ({
      className,
      subjects: [...rec.subjects].sort((a, b) => a.localeCompare(b, 'zh')),
      count: rec.count,
    }))
    .sort((a, b) => b.count - a.count || a.className.localeCompare(b.className, 'zh'))
  return {
    total,
    bySubject,
    teachersBySubject,
    classesTaught,
    parityApplied: parity !== null,
  }
}

/** 本地 YYYY-MM-DD。 */
function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * 本周一到周五。周六日看下周(周末查课表一般是备下周的课),
 * 周一到周五看本周。返回本地日期字符串。
 */
export function weekRangeFor(now: Date): { from: string; to: string } {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dow = d.getDay() // 0 周日 .. 6 周六
  if (dow === 0) d.setDate(d.getDate() + 1)
  else if (dow === 6) d.setDate(d.getDate() + 2)
  const monday = new Date(d)
  monday.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay() - 1))
  const friday = new Date(monday)
  friday.setDate(monday.getDate() + 4)
  return { from: fmt(monday), to: fmt(friday) }
}

/** 'YYYY-MM-DD' 转当日本地中午的时间戳(避开 UTC 午夜换日)。 */
export function dateStrToTs(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 12, 0, 0).getTime()
}

export interface WeekChangeFilter {
  view: 'class' | 'teacher' | 'room'
  classId: number | null
  teacherId: number | null
  roomName: string | null
}

export interface WeekChange {
  date: string
  weekday: number
  period_no: number
  subject: string
  className: string
  teacherNames: string[]
  roomName: string | null
  origin: string
  note: string
}

/**
 * 本周异动:一周的实际课表里 origin 不是 base 的槽位(代课、特殊日、
 * 老师调课、已取消、放假、待处理、并班),按当前视角筛,按日期、节次排。
 * 场地视角按场地名匹配(与日模式实际槽位的筛法一致)。
 */
export function filterWeekChanges(
  days: ActualDay[],
  filter: WeekChangeFilter,
): WeekChange[] {
  const out: WeekChange[] = []
  for (const day of days) {
    for (const s of day.slots) {
      if (s.origin === 'base') continue
      if (filter.view === 'class') {
        if (filter.classId === null || s.class_unit_id !== filter.classId) continue
      } else if (filter.view === 'teacher') {
        if (filter.teacherId === null || !s.teacher_ids.includes(filter.teacherId)) continue
      } else if (!filter.roomName || s.room_name !== filter.roomName) {
        continue
      }
      out.push({
        date: day.date,
        weekday: day.weekday,
        period_no: s.period_no,
        subject: s.subject,
        className: s.class_name,
        teacherNames: s.teacher_names,
        roomName: s.room_name,
        origin: s.origin,
        note: s.note,
      })
    }
  }
  out.sort((a, b) => (
    a.date < b.date ? -1
      : a.date > b.date ? 1
        : a.period_no - b.period_no
  ))
  return out
}

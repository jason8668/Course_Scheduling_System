import { describe, expect, it } from 'vitest'
import type { ActualDay } from '@/api/timetables'
import {
  dateStrToTs,
  filterWeekChanges,
  summarizeWeekOverview,
  weekRangeFor,
} from './timetableWeek'
import type { OverviewEntry } from './timetableWeek'

const ENTRIES: OverviewEntry[] = [
  { subject: '语文', span: 1, teachers: ['张老师'], classes: ['七年级1班'] },
  { subject: '语文', span: 1, teachers: ['张老师'], classes: ['七年级1班'] },
  { subject: '数学', span: 2, teachers: ['李老师'], classes: ['七年级1班'] },
  { subject: '英语', span: 1, week_parity: 'odd', teachers: ['王老师'], classes: ['七年级1班'] },
  { subject: '英语', span: 1, week_parity: 'even', teachers: ['王老师'], classes: ['七年级1班'] },
]

function day(over: Partial<ActualDay> = {}): ActualDay {
  return {
    date: '2026-12-02',
    weekday: 3,
    published: true,
    holiday_titles: [],
    workday_title: null,
    workday_pending: false,
    slots: [],
    ...over,
  }
}

describe('weekRangeFor', () => {
  it('周三看本周一到周五', () => {
    expect(weekRangeFor(new Date(2026, 11, 2))).toEqual({
      from: '2026-11-30',
      to: '2026-12-04',
    })
  })
  it('周一是本周第一天', () => {
    expect(weekRangeFor(new Date(2026, 10, 30))).toEqual({
      from: '2026-11-30',
      to: '2026-12-04',
    })
  })
  it('周六日看下周', () => {
    expect(weekRangeFor(new Date(2026, 11, 5))).toEqual({
      from: '2026-12-07',
      to: '2026-12-11',
    })
    expect(weekRangeFor(new Date(2026, 11, 6))).toEqual({
      from: '2026-12-07',
      to: '2026-12-11',
    })
  })
})

describe('dateStrToTs', () => {
  it('转成本地中午,不换日', () => {
    const ts = dateStrToTs('2026-12-02')
    const d = new Date(ts)
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([2026, 12, 2])
    expect(d.getHours()).toBe(12)
  })
})

describe('summarizeWeekOverview', () => {
  it('连堂按 span 计;单双周只计本周生效的', () => {
    const odd = summarizeWeekOverview(ENTRIES, 'odd')
    expect(odd.total).toBe(5) // 语文2 + 数学2 + 单周英语1
    expect(odd.parityApplied).toBe(true)
    expect(odd.bySubject).toEqual([
      { subject: '数学', count: 2 },
      { subject: '语文', count: 2 },
      { subject: '英语', count: 1 },
    ])
    const even = summarizeWeekOverview(ENTRIES, 'even')
    expect(even.total).toBe(5)
    expect(even.bySubject.find((r) => r.subject === '英语')?.count).toBe(1)
  })
  it('后端没给单双周时全部计入', () => {
    const all = summarizeWeekOverview(ENTRIES, null)
    expect(all.total).toBe(6)
    expect(all.parityApplied).toBe(false)
  })
  it('任课老师按科目归组;所教班级按节数倒序', () => {
    const all = summarizeWeekOverview(ENTRIES, null)
    expect(all.teachersBySubject).toEqual([
      { subject: '数学', teachers: ['李老师'] },
      { subject: '英语', teachers: ['王老师'] },
      { subject: '语文', teachers: ['张老师'] },
    ])
    expect(all.classesTaught).toEqual([
      { className: '七年级1班', subjects: ['数学', '英语', '语文'], count: 6 },
    ])
  })
})

describe('filterWeekChanges', () => {
  const days = [
    day({
      date: '2026-12-02',
      slots: [
        {
          period_no: 1, class_unit_id: 1, class_name: '七年级1班', subject: '语文',
          teacher_ids: [1], teacher_names: ['张老师'], room_name: null, origin: 'base', note: '',
        },
        {
          period_no: 2, class_unit_id: 1, class_name: '七年级1班', subject: '数学',
          teacher_ids: [2], teacher_names: ['李老师'], room_name: '201', origin: 'substitute', note: '',
        },
        {
          period_no: 3, class_unit_id: 1, class_name: '七年级1班', subject: '英语',
          teacher_ids: [3], teacher_names: ['王老师'], room_name: null, origin: 'cancelled', note: '停课',
        },
      ],
    }),
    day({
      date: '2026-12-01',
      weekday: 2,
      slots: [
        {
          period_no: 1, class_unit_id: 2, class_name: '七年级2班', subject: '语文',
          teacher_ids: [1], teacher_names: ['张老师'], room_name: null, origin: 'special', note: '',
        },
      ],
    }),
  ]

  it('只留 origin 不是 base 的,按日期、节次排', () => {
    const out = filterWeekChanges(days, {
      view: 'class', classId: 1, teacherId: null, roomName: null,
    })
    expect(out.map((c) => [c.date, c.period_no, c.origin])).toEqual([
      ['2026-12-02', 2, 'substitute'],
      ['2026-12-02', 3, 'cancelled'],
    ])
  })
  it('教师视角按 teacher_ids 筛', () => {
    const out = filterWeekChanges(days, {
      view: 'teacher', classId: null, teacherId: 1, roomName: null,
    })
    expect(out.map((c) => [c.date, c.period_no])).toEqual([['2026-12-01', 1]])
  })
  it('场地视角按场地名筛', () => {
    const out = filterWeekChanges(days, {
      view: 'room', classId: null, teacherId: null, roomName: '201',
    })
    expect(out.map((c) => [c.date, c.period_no])).toEqual([['2026-12-02', 2]])
  })
})

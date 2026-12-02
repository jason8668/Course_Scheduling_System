import { describe, expect, it } from 'vitest'
import type { ActualDay } from '@/api/timetables'
import { minutesOf, resolveNowOverview } from './nowOverview'
import type { PeriodLike } from './nowOverview'

const PERIODS: PeriodLike[] = [
  { weekday: 1, period_no: 1, type: 'morning', start_time: '07:30', end_time: '07:50' },
  { weekday: 1, period_no: 2, type: 'regular', start_time: '08:00', end_time: '08:40' },
  { weekday: 1, period_no: 3, type: 'regular', start_time: '08:50', end_time: '09:30' },
  { weekday: 1, period_no: 4, type: 'lunch', start_time: '11:30', end_time: '13:00' },
  { weekday: 1, period_no: 5, type: 'regular', start_time: '13:10', end_time: '13:50' },
  { weekday: 1, period_no: 6, type: 'regular', start_time: '14:00', end_time: '14:40' },
]

function day(over: Partial<ActualDay> = {}): ActualDay {
  return {
    date: '2026-12-02',
    weekday: 3,
    published: true,
    holiday_titles: [],
    workday_title: null,
    workday_pending: false,
    slots: [
      {
        period_no: 2, class_unit_id: 1, class_name: '七年级1班', subject: '语文',
        teacher_ids: [1], teacher_names: ['张老师'], room_name: null, origin: 'base', note: '',
      },
      {
        period_no: 2, class_unit_id: 2, class_name: '七年级2班', subject: '数学',
        teacher_ids: [2], teacher_names: ['李老师'], room_name: '201', origin: 'substitute', note: '',
      },
      {
        period_no: 3, class_unit_id: 1, class_name: '七年级1班', subject: '英语',
        teacher_ids: [3], teacher_names: ['王老师'], room_name: null, origin: 'base', note: '',
      },
    ],
    ...over,
  }
}

function at(h: number, m: number): Date {
  return new Date(2026, 11, 2, h, m)
}

describe('minutesOf', () => {
  it('HH:MM 与 HH:MM:SS 都能算', () => {
    expect(minutesOf('08:00')).toBe(480)
    expect(minutesOf('08:00:00')).toBe(480)
    expect(minutesOf('13:10')).toBe(790)
  })
})

describe('resolveNowOverview', () => {
  it('课表没发布时直接说明', () => {
    const r = resolveNowOverview({ today: null, periods: PERIODS, totalClasses: 2, published: false, now: at(8, 10) })
    expect(r.status).toBe('unpublished')
    expect(r.message).toBe('课表还没发布')
    expect(r.slots).toEqual([])
  })

  it('今天放假时报放假标题', () => {
    const r = resolveNowOverview({
      today: day({ holiday_titles: ['元旦'] }), periods: PERIODS, totalClasses: 2, published: true, now: at(8, 10),
    })
    expect(r.status).toBe('holiday')
    expect(r.message).toContain('元旦')
  })

  it('调休上班日还没复制课表时说明', () => {
    const r = resolveNowOverview({
      today: day({ workday_pending: true, workday_title: '国庆调休上班', slots: [] }),
      periods: PERIODS, totalClasses: 2, published: true, now: at(8, 10),
    })
    expect(r.status).toBe('workday-pending')
    expect(r.message).toContain('还没复制')
  })

  it('今天没有课时说明', () => {
    const r = resolveNowOverview({
      today: day({ slots: [] }), periods: PERIODS, totalClasses: 2, published: true, now: at(8, 10),
    })
    expect(r.status).toBe('no-class')
    expect(r.message).toBe('今天没有课')
  })

  it('正在上课时展示本节各班的课与没课班数', () => {
    const r = resolveNowOverview({
      today: day(), periods: PERIODS, totalClasses: 3, published: true, now: at(8, 10),
    })
    expect(r.status).toBe('lesson')
    expect(r.periodNo).toBe(2)
    expect(r.periodRange).toBe('08:00–08:40')
    expect(r.slots).toHaveLength(2)
    expect(r.slots[0].subject).toBe('语文')
    expect(r.noLessonCount).toBe(1)
    expect(r.message).toContain('第 2 节')
  })

  it('课间时展示下一节', () => {
    const r = resolveNowOverview({
      today: day(), periods: PERIODS, totalClasses: 2, published: true, now: at(8, 45),
    })
    expect(r.status).toBe('break')
    expect(r.periodNo).toBe(3)
    expect(r.message).toContain('课间')
    expect(r.slots).toHaveLength(1)
    expect(r.slots[0].subject).toBe('英语')
  })

  it('午休时报午休并展示下一节', () => {
    const r = resolveNowOverview({
      today: day(), periods: PERIODS, totalClasses: 2, published: true, now: at(12, 0),
    })
    expect(r.status).toBe('break')
    expect(r.periodNo).toBe(5)
    expect(r.message).toContain('午休')
  })

  it('还没开始时展示第一节', () => {
    const r = resolveNowOverview({
      today: day(), periods: PERIODS, totalClasses: 2, published: true, now: at(7, 0),
    })
    expect(r.status).toBe('not-started')
    expect(r.periodNo).toBe(2)
    expect(r.message).toContain('还没开始')
  })

  it('放学后说明课都上完了', () => {
    const r = resolveNowOverview({
      today: day(), periods: PERIODS, totalClasses: 2, published: true, now: at(15, 0),
    })
    expect(r.status).toBe('finished')
    expect(r.message).toBe('今天的课都上完了')
    expect(r.slots).toEqual([])
  })

  it('早自习时报自习并展示第一节', () => {
    const r = resolveNowOverview({
      today: day(), periods: PERIODS, totalClasses: 2, published: true, now: at(7, 40),
    })
    expect(r.status).toBe('break')
    expect(r.periodNo).toBe(2)
    expect(r.message).toContain('自习')
  })
})

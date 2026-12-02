import { flushPromises, mount } from '@vue/test-utils'
import naive, { NMessageProvider } from 'naive-ui'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import SubstitutionCenter from './SubstitutionCenter.vue'
import type { AffectedPeriod, LeaveRequest } from '@/api/leaves'
import type { DailyBoard, LogEntry } from '@/api/substitutionLog'

const SEMESTERS = [{ id: 1, label: '2026-2027 学年 第 1 学期' }]

const period = (id: number, subject: string, status: AffectedPeriod['status']): AffectedPeriod => ({
  id, date: '2026-09-02', weekday: 3, period_no: 1, period_name: '第一节',
  start_time: null, end_time: null, subject_name: subject, class_names: '七年级1班',
  room_name: '201', status, handler_teacher_id: null, handler_name: null,
  sub_type: null, swap_date: null, swap_period_name: '',
})

const leaveWith = (id: number, teacher: string, periods: AffectedPeriod[]): LeaveRequest => ({
  id, semester_id: 1, teacher_id: id, teacher_name: teacher, leave_type: 'sick',
  leave_type_label: '病假', start_date: '2026-09-02', start_time: null,
  end_date: '2026-09-02', end_time: null, reason: '', status: 'registered',
  created_by_name: 'admin', created_at: '2026-09-01T08:00:00',
  affected_count: periods.length,
  pending_count: periods.filter((p) => p.status === 'pending').length,
  affected_periods: periods,
})

const logEntry = (id: number): LogEntry => ({
  affected_period_id: id, date: '2026-09-02', weekday: 3, period_no: 1,
  period_name: '第一节', start_time: null, end_time: null,
  class_names: '七年级1班', subject_name: '数学', room_name: '201',
  absent_teacher_id: 1, absent_teacher_name: '王师', leave_type: 'sick',
  leave_type_label: '病假', status: 'completed', status_label: '已完成',
  disposed: true, sub_type: 'substitute', sub_type_label: '代课',
  handler_teacher_id: 2, handler_name: '李师', counts_toward_hours: true,
  swap_date: null, swap_period_name: '', swap_class_names: '',
  swap_subject_name: '', note: '', row_kind: 'leave',
})

function stubFetch(leavesArr: LeaveRequest[], logArr: LogEntry[]) {
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    let body: unknown = []
    if (url.includes('/semesters')) body = SEMESTERS
    else if (url.includes('/substitution-types')) body = { substitute: '代课', swap: '调课', self_study: '自习' }
    else if (url.includes('/teachers') || url.includes('/class-units')) body = []
    else if (url.includes('/leaves')) body = leavesArr
    else if (url.includes('/daily-board')) {
      body = {
        date: '2026-09-02', weekday: 3, school_name: 'x', semester_label: 'x', entries: [],
      } as DailyBoard
    } else if (url.includes('/substitution-log')) body = logArr
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
  }))
}

async function mountCenter(leavesArr: LeaveRequest[], logArr: LogEntry[]) {
  stubFetch(leavesArr, logArr)
  const Host = { render: () => h(NMessageProvider, () => h(SubstitutionCenter)) }
  const wrapper = mount(Host, {
    global: {
      plugins: [naive, createPinia()],
      stubs: { RouterLink: true },
    },
  })
  await flushPromises()
  return wrapper
}

describe('SubstitutionCenter 假单卡折叠', () => {
  it('默认只展开第一张有待处置的假单,其余折叠', async () => {
    const wrapper = await mountCenter([
      leaveWith(1, '王师', [period(1, '数学', 'pending'), period(2, '数学', 'pending')]),
      leaveWith(2, '李师', [period(3, '语文', 'resolved')]),
    ], [])
    // 两张卡的头都在;只有展开那张的节次在 DOM 里(折叠内容用 v-if,不渲染)
    expect(wrapper.findAll('[data-testid="sc-leave-card"]')).toHaveLength(2)
    expect(wrapper.text()).toContain('数学')
    expect(wrapper.text()).not.toContain('语文')
  })
})

describe('SubstitutionCenter 当日纪录分页', () => {
  it('每页 10 行,翻页看后 2 行,印单口径不受分页影响', async () => {
    const logs = Array.from({ length: 12 }, (_, i) => logEntry(i + 1))
    const wrapper = await mountCenter([], logs)
    expect(wrapper.text()).toContain('调代课纪录 12 条')
    expect(wrapper.findAll('[data-testid="log-row"]')).toHaveLength(10)
    const page2 = wrapper.findAll('.n-pagination-item').find((w) => w.text().trim() === '2')
    expect(page2?.exists()).toBe(true)
    await page2!.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-testid="log-row"]')).toHaveLength(2)
    // 印单按钮仍按全量纪录算(12 条里 12 节代课)
    expect(wrapper.find('[data-testid="log-print-sub-slips"]').text()).toContain('12 节')
  })
})

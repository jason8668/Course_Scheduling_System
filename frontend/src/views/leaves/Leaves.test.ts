import { flushPromises, mount } from '@vue/test-utils'
import { NMessageProvider } from 'naive-ui'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import Leaves from './Leaves.vue'

const MAX_LEAVE_ROWS = 1000

const leave = (id: number) => ({
  id, semester_id: 1, teacher_id: 1, teacher_name: '王师', leave_type: 'sick',
  leave_type_label: '病假', start_date: '2026-09-02', start_time: null,
  end_date: '2026-09-02', end_time: null, reason: '', status: 'registered',
  created_by_name: 'admin', created_at: '2026-09-01T08:00:00',
  affected_count: 0, pending_count: 0, affected_periods: [],
})

const period = (id: number, subject: string, status = 'pending') => ({
  id, date: '2026-09-02', weekday: 3, period_no: 1, period_name: '第一节',
  start_time: null, end_time: null, subject_name: subject, class_names: '七年级1班',
  room_name: '201', status, handler_teacher_id: null, handler_name: null,
  sub_type: null, swap_date: null, swap_period_name: '',
})

const leaveWith = (
  id: number, teacher: string, status: 'registered' | 'cancelled', periods: unknown[],
) => ({
  ...leave(id),
  teacher_name: teacher,
  status,
  affected_count: periods.length,
  pending_count: periods.filter((p) => (p as { status: string }).status === 'pending').length,
  affected_periods: periods,
})

function stubFetchWith(leavesArr: unknown[]) {
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    let body: unknown = leavesArr
    if (url.includes('/leave-types')) body = { sick: '病假' }
    else if (url.includes('/teachers')) body = []
    else if (url.includes('/semesters')) body = [{ id: 1, label: '2026-2027 学年 第 1 学期' }]
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
  }))
}

async function mountLeavesWith(leavesArr: unknown[]) {
  stubFetchWith(leavesArr)
  const Host = { render: () => h(NMessageProvider, () => h(Leaves)) }
  const wrapper = mount(Host, { global: { plugins: [createPinia()] } })
  await flushPromises()
  return wrapper
}

function stubFetch(rows: number) {
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    let body: unknown = Array.from({ length: rows }, (_, i) => leave(i + 1))
    if (url.includes('/leave-types')) body = { sick: '病假' }
    else if (url.includes('/teachers')) body = []
    else if (url.includes('/semesters')) body = [{ id: 1, label: '2026-2027 学年 第 1 学期' }]
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
  }))
}

async function mountLeaves(rows: number) {
  stubFetch(rows)
  const Host = { render: () => h(NMessageProvider, () => h(Leaves)) }
  const wrapper = mount(Host, { global: { plugins: [createPinia()] } })
  await flushPromises()
  return wrapper
}

describe('Leaves 清单上限', () => {
  it('取到上限笔数时提示被截断', async () => {
    const wrapper = await mountLeaves(MAX_LEAVE_ROWS)
    expect(wrapper.find('[data-testid="lv-truncated"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('只显示最新的 1000 张假单')
  })

  it('未达上限时不提示', async () => {
    const wrapper = await mountLeaves(2)
    expect(wrapper.find('[data-testid="lv-truncated"]').exists()).toBe(false)
  })
})

describe('Leaves 假单卡折叠', () => {
  it('默认只展开未销假/最近的一张假单,其余折叠', async () => {
    const wrapper = await mountLeavesWith([
      leaveWith(1, '王师', 'registered', [period(1, '数学'), period(2, '数学')]),
      leaveWith(2, '李师', 'cancelled', [period(3, '语文')]),
    ])
    // 两张卡的头都在;只有展开那张的节次表在 DOM 里(折叠内容用 v-if,不渲染)
    expect(wrapper.findAll('[data-testid="lv-card"]')).toHaveLength(2)
    expect(wrapper.findAll('[data-testid="lv-affected"]')).toHaveLength(1)
    expect(wrapper.text()).toContain('数学')
    expect(wrapper.text()).not.toContain('语文')
  })

  it('节次表默认只显示前 5 节,点展开全部再看全表', async () => {
    const periods = Array.from({ length: 7 }, (_, i) => period(i + 1, '数学'))
    const wrapper = await mountLeavesWith([
      leaveWith(1, '王师', 'registered', periods),
    ])
    const rows = () => wrapper.findAll('[data-testid="lv-affected"] tbody tr')
    expect(rows()).toHaveLength(5)
    const more = wrapper.find('[data-testid="lv-affected-more"]')
    expect(more.text()).toContain('展开全部(7 节)')
    await more.trigger('click')
    expect(rows()).toHaveLength(7)
    expect(wrapper.find('[data-testid="lv-affected-more"]').text()).toContain('收起')
    await wrapper.find('[data-testid="lv-affected-more"]').trigger('click')
    expect(rows()).toHaveLength(5)
  })
})

import { flushPromises, mount } from '@vue/test-utils'
import naive from 'naive-ui'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import StatsTeachingCard from './StatsTeachingCard.vue'
import type { TeacherHours, TeachingHoursReport } from '@/api/teachingHours'

const { teachingHoursMock } = vi.hoisted(() => ({ teachingHoursMock: vi.fn() }))
vi.mock('@/api/teachingHours', () => ({
  getTeachingHours: (...args: unknown[]) => teachingHoursMock(...args),
}))
vi.mock('@/api/basedata', () => ({
  listTeachers: () => Promise.resolve([]),
  listClassUnits: () => Promise.resolve([]),
}))

const hours = (id: number): TeacherHours => ({
  teacher_id: id,
  teacher_name: `老师${String(id).padStart(2, '0')}`,
  total: id,
  by_grade: { '7': id },
  substitute_total: 0,
})

function reportWith(n: number): TeachingHoursReport {
  return {
    semester_id: 1,
    date_from: '2026-12-01',
    date_to: '2026-12-03',
    effective_from: '2026-12-01',
    effective_to: '2026-12-03',
    teachers: Array.from({ length: n }, (_, i) => hours(i + 1)),
    total_periods: n,
  }
}

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'stats-center', component: { template: '<div />' } },
      { path: '/print', name: 'teaching-hours-print', component: { template: '<div />' } },
    ],
  })
}

async function mountCard(n: number) {
  teachingHoursMock.mockResolvedValue(reportWith(n))
  const wrapper = mount(StatsTeachingCard, {
    props: { semesterId: 1, scope: 'month', dateFrom: '2026-12-01', dateTo: '2026-12-03' },
    global: { plugins: [naive, makeRouter()] },
  })
  await flushPromises()
  return wrapper
}

const rows = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('tbody tr')
const pager = (wrapper: ReturnType<typeof mount>) => wrapper.find('[data-testid="stats-teach-pagination"]')
async function goPage(wrapper: ReturnType<typeof mount>, n: string) {
  const item = wrapper.findAll('.n-pagination-item').find((w) => w.text().trim() === n)
  expect(item?.exists()).toBe(true)
  await item!.trigger('click')
  await flushPromises()
}

describe('StatsTeachingCard 汇总表分页', () => {
  it('每页 15 条，翻页看第 16 条，合计行与打印按钮不动', async () => {
    const wrapper = await mountCard(16)
    expect(rows(wrapper)).toHaveLength(15)
    expect(wrapper.text()).toContain('老师15')
    expect(wrapper.text()).not.toContain('老师16')
    expect(wrapper.text()).toContain('合计 16 节')
    expect(wrapper.find('[data-testid="hours-print"]').exists()).toBe(true)
    expect(pager(wrapper).exists()).toBe(true)
    await goPage(wrapper, '2')
    expect(rows(wrapper)).toHaveLength(1)
    expect(wrapper.text()).toContain('老师16')
  })

  it('15 条以内不显示翻页器', async () => {
    const wrapper = await mountCard(15)
    expect(rows(wrapper)).toHaveLength(15)
    expect(pager(wrapper).exists()).toBe(false)
  })
})

import { flushPromises, mount } from '@vue/test-utils'
import naive from 'naive-ui'
import { describe, expect, it, vi } from 'vitest'
import StatsSubstituteCard from './StatsSubstituteCard.vue'
import type { RangeReport, TeacherSummary } from '@/api/substitutionStats'

const { statsRangeMock } = vi.hoisted(() => ({ statsRangeMock: vi.fn() }))
vi.mock('@/api/substitutionStats', () => ({
  getStatsRange: (...args: unknown[]) => statsRangeMock(...args),
  statsExportUrl: () => 'http://x/export',
}))
vi.mock('@/api/basedata', () => ({
  listTeachers: () => Promise.resolve([]),
}))

const summary = (id: number): TeacherSummary => ({
  teacher_id: id,
  teacher_name: `老师${String(id).padStart(2, '0')}`,
  handled_count: id,
  billable_count: id,
  daily_days: 0,
  daily_periods: 0,
  daily_shared_days: 0,
})

function reportWith(n: number): RangeReport {
  return {
    date_from: '2026-12-01',
    date_to: '2026-12-03',
    summaries: Array.from({ length: n }, (_, i) => summary(i + 1)),
    details: [],
  }
}

async function mountCard(n: number) {
  statsRangeMock.mockResolvedValue(reportWith(n))
  const wrapper = mount(StatsSubstituteCard, {
    props: { semesterId: 1, scope: 'month', dateFrom: '2026-12-01', dateTo: '2026-12-03' },
    global: { plugins: [naive] },
  })
  await flushPromises()
  return wrapper
}

const rows = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('tbody tr')
const pager = (wrapper: ReturnType<typeof mount>) => wrapper.find('[data-testid="stats-sub-pagination"]')
async function goPage(wrapper: ReturnType<typeof mount>, n: string) {
  const item = wrapper.findAll('.n-pagination-item').find((w) => w.text().trim() === n)
  expect(item?.exists()).toBe(true)
  await item!.trigger('click')
  await flushPromises()
}
async function clickRefresh(wrapper: ReturnType<typeof mount>) {
  const btn = wrapper.findAll('button').find((w) => w.text().includes('刷新'))
  expect(btn?.exists()).toBe(true)
  await btn!.trigger('click')
  await flushPromises()
}

describe('StatsSubstituteCard 汇总表分页', () => {
  it('每页 15 条，翻页看第 16 条', async () => {
    const wrapper = await mountCard(16)
    expect(rows(wrapper)).toHaveLength(15)
    expect(wrapper.text()).toContain('老师15')
    expect(wrapper.text()).not.toContain('老师16')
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

  it('刷新后回到第 1 页，数据变少自动 clamp', async () => {
    const wrapper = await mountCard(16)
    await goPage(wrapper, '2')
    expect(rows(wrapper)).toHaveLength(1)
    statsRangeMock.mockResolvedValue(reportWith(5))
    await clickRefresh(wrapper)
    expect(rows(wrapper)).toHaveLength(5)
    expect(wrapper.text()).toContain('老师01')
    expect(pager(wrapper).exists()).toBe(false)
  })
})

import { flushPromises, mount } from '@vue/test-utils'
import { NCollapse } from 'naive-ui'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import Dashboard from './Dashboard.vue'
import { useAuthStore } from '@/stores/auth'
import { listSemesters } from '@/api/semesters'
import { getDailyBoard } from '@/api/substitutionLog'
import { getSemesterSummary } from '@/api/wizard'
import { listCalendarEvents, listWorkdays } from '@/api/calendar'
import {
  getActualTimetable, getMyTeacher, getPublishedTimetable, publishedSemesters,
} from '@/api/timetables'
import { getDutyRoster } from '@/api/duty'

// 仪表板调的接口全部 mock 住:各返回 vi.fn(),每测按需配返回值。
vi.mock('@/api/semesters', () => ({ listSemesters: vi.fn() }))
vi.mock('@/api/substitutionLog', () => ({ getDailyBoard: vi.fn() }))
vi.mock('@/api/wizard', () => ({ getSemesterSummary: vi.fn() }))
vi.mock('@/api/calendar', () => ({
  CALENDAR_EVENT_TYPE_LABELS: {
    holiday: '放假停课', activity: '全校活动', exam: '考试', other: '其他',
  },
  listCalendarEvents: vi.fn(),
  listWorkdays: vi.fn(),
}))
vi.mock('@/api/timetables', () => ({
  getActualTimetable: vi.fn(),
  getMyTeacher: vi.fn(),
  getPublishedTimetable: vi.fn(),
  publishedSemesters: vi.fn(),
}))
vi.mock('@/api/teachingHours', () => ({ getMyTeachingHours: vi.fn() }))
vi.mock('@/api/duty', () => ({ dutyNameForDate: vi.fn(), getDutyRoster: vi.fn() }))

// 无学期时 listSemesters 回空阵列 → 显示空状态
vi.stubGlobal('fetch', vi.fn(() =>
  Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([]) }),
))

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'dashboard', component: Dashboard },
      { path: '/wizard', name: 'wizard', component: { template: '<div />' } },
      { path: '/scheduling-center', name: 'scheduling-center', component: { template: '<div />' } },
      { path: '/daily-board', name: 'daily-board', component: { template: '<div />' } },
    ],
  })
}

// 管理员身份挂载
function mountDashboard() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.user = {
    id: 1, username: 'admin', display_name: '系统管理员', roles: ['admin'],
    must_change_password: false,
  }
  const wrapper = mount(Dashboard, {
    global: { plugins: [pinia, makeRouter()] },
  })
  return wrapper
}

// 默认:无学期(与旧的 fetch 空回包等价),各测按需覆盖
beforeEach(() => {
  vi.mocked(listSemesters).mockResolvedValue([])
  vi.mocked(publishedSemesters).mockResolvedValue([])
  vi.mocked(getDailyBoard).mockResolvedValue({
    date: '2026-12-03', weekday: 4, school_name: '测试中学',
    semester_label: '2026年秋季', entries: [],
  })
  vi.mocked(getSemesterSummary).mockResolvedValue({
    subjects: 14, teachers: 57, classes: 18, rooms: 30,
  })
  vi.mocked(listCalendarEvents).mockResolvedValue([])
  vi.mocked(listWorkdays).mockResolvedValue([])
  vi.mocked(getActualTimetable).mockResolvedValue([])
  vi.mocked(getMyTeacher).mockResolvedValue(null)
  vi.mocked(getPublishedTimetable).mockResolvedValue({
    id: 1, semester_id: 1, semester_label: '2026年秋季', name: '已发布版',
    status: 'published', entries: [], classes: [], teachers: [], rooms: [],
    period_tables: [{ id: 1, name: '默认节次表', num_weekdays: 5, is_default: true, periods: [] }],
  })
  vi.mocked(getDutyRoster).mockResolvedValue({
    patterns: [], overrides: [], swap_requests: [], eligible: [],
  })
})

// 有学期 + 1 个待复制调休日(折叠用);教师本人未绑定,故不挂 TeacherHomeSections
function mockSemesterWithPendingWorkday() {
  vi.mocked(listSemesters).mockResolvedValue([{
    id: 1, academic_year: 2026, term: 1, label: '2026年秋季',
    status: 'active', start_date: '2026-09-01', end_date: '2027-01-31',
  }])
  vi.mocked(publishedSemesters).mockResolvedValue([{
    id: 1, label: '2026年秋季', start_date: '2026-09-01',
    current_week_number: 13, current_week_parity: 'odd',
  }])
  vi.mocked(listWorkdays).mockResolvedValue([
    { date: '2026-12-05', title: '元旦调休上班', has_copy: false },
  ])
}

// v-show 控制的内联 style.display 才是准的(jsdom 的 isVisible 对切过的 div 不可信);
// testid 就在 v-show 的 div 本身上,直接读它自己的 style
const tabDisplay = (wrapper: ReturnType<typeof mount>, testid: string): string =>
  (wrapper.find(`[data-testid="${testid}"]`).element as HTMLElement).style.display

describe('Dashboard', () => {
  it('无学期时显示空状态与前往精灵', async () => {
    // 向导空状态只给管理员看(教师看不到学期列表,给教师看向导是错的),
    // 故测试里先把登录身份设为管理员。
    const wrapper = mountDashboard()
    await flushPromises()
    expect(wrapper.text()).toContain('仪表板')
    expect(wrapper.text()).toContain('尚未建立任何学期资料')
    // 系统入口已搬到总主入口页(portal):仪表板里不再有入口卡
    expect(wrapper.find('[data-testid="dash-entries"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="entry-scheduling"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="entry-exam"]').exists()).toBe(false)
  })

  it('默认今日 tab:今日区可见,本周区隐藏,无调休时折叠不出现', async () => {
    const wrapper = mountDashboard()
    await flushPromises()
    expect(wrapper.find('[data-testid="dash-tabs"]').exists()).toBe(true)
    const tabs = wrapper.findAll('.n-tabs-tab')
    expect(tabs.length).toBe(2)
    expect(tabs[0].text()).toBe('今日')
    expect(tabs[1].text()).toBe('本周')
    // v-show 控制的内联 style.display 才是准的(jsdom 的 isVisible 对切过的 div 不可信)
    expect(tabDisplay(wrapper, 'dash-tab-today')).toBe('')
    expect(tabDisplay(wrapper, 'dash-tab-week')).toBe('none')
    // 本周课表在隐藏的本周 tab 里,仍在 DOM 中
    expect(wrapper.find('[data-testid="dash-week"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="dash-workday-fold"]').exists()).toBe(false)
  })

  it('切到本周 tab:本周区可见,今日区隐藏', async () => {
    const wrapper = mountDashboard()
    await flushPromises()
    const tabs = wrapper.findAll('.n-tabs-tab')
    await tabs[1].trigger('click')
    await flushPromises()
    expect(tabDisplay(wrapper, 'dash-tab-today')).toBe('none')
    expect(tabDisplay(wrapper, 'dash-tab-week')).toBe('')
    expect(wrapper.text()).toContain('本周课表')
  })

  it('调休折叠默认收起,点开后展开', async () => {
    mockSemesterWithPendingWorkday()
    const wrapper = mountDashboard()
    await flushPromises()
    // 折叠在「本周」tab 底部,先切过去
    const tabs = wrapper.findAll('.n-tabs-tab')
    await tabs[1].trigger('click')
    await flushPromises()
    expect(tabDisplay(wrapper, 'dash-tab-week')).toBe('')
    const collapse = wrapper.findComponent(NCollapse)
    expect(collapse.exists()).toBe(true)
    expect(wrapper.find('[data-testid="dash-workday-fold"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('调休日课表')
    expect(wrapper.text()).toContain('待复制 1 个调休日')
    // 默认收起:expanded-names 为空
    expect(collapse.props('expandedNames')).toEqual([])
    // naive-ui 的折叠切换挂在 header-main 上(header 外层没有点击处理)
    await wrapper.find('.n-collapse-item__header-main').trigger('click')
    await flushPromises()
    expect(collapse.props('expandedNames')).toEqual(['workdays'])
    expect(wrapper.find('[data-testid="dash-workdays"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('调休日待复制课表')
  })
})

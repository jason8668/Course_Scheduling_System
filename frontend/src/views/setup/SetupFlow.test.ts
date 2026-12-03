import { flushPromises, mount } from '@vue/test-utils'
import { NMessageProvider } from 'naive-ui'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { h } from 'vue'
import SetupFlow from './SetupFlow.vue'
import { listSemesters } from '@/api/semesters'
import type { SemesterListItem } from '@/api/semesters'
import { getWizardState } from '@/api/wizard'

vi.mock('@/api/semesters', () => ({ listSemesters: vi.fn() }))
vi.mock('@/api/wizard', () => ({
  getWizardState: vi.fn(),
  updateWizardState: vi.fn(),
}))

// jsdom 没有 scrollIntoView:深链测试里 onMounted 会调它,先 stub 掉。
window.HTMLElement.prototype.scrollIntoView = vi.fn()

const SEMESTER: SemesterListItem = {
  id: 1,
  academic_year: 2026,
  term: 1,
  label: '2026-2027 学年第一学期',
  status: 'active',
  start_date: '2026-09-01',
  end_date: '2027-01-31',
}

const stubs = {
  SetupSemesterCard: { template: '<div data-testid="stub-semester">学期卡片</div>' },
  SetupPeriodTablesCard: { template: '<div data-testid="stub-periods">节次表卡片</div>' },
  SetupBasedataCard: {
    name: 'SetupBasedataCard',
    props: ['semesterId', 'initialTab', 'focusTeacherId', 'focusOpen'],
    template: '<div data-testid="stub-basedata">基础资料卡片</div>',
  },
  SetupReviewCard: { template: '<div data-testid="stub-review">完成检查卡片</div>' },
}

function makeRouter(initialPath: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/setup-flow', name: 'setup-flow', component: SetupFlow },
      { path: '/dashboard', name: 'dashboard', component: { template: '<div />' } },
    ],
  })
  return router.push(initialPath).then(() => router)
}

async function mountFlow(initialPath = '/setup-flow') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = await makeRouter(initialPath)
  await router.isReady()
  const wrapper = mount(NMessageProvider, {
    slots: { default: () => h(SetupFlow) },
    global: { plugins: [pinia, router], stubs },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.mocked(listSemesters).mockResolvedValue([SEMESTER])
  vi.mocked(getWizardState).mockResolvedValue({
    current_step: 1,
    completed: false,
    semester_id: null,
    total_steps: 4,
    has_semesters: true,
  })
})

type FlowWrapper = Awaited<ReturnType<typeof mountFlow>>

function sections(wrapper: FlowWrapper) {
  return wrapper.findAll('section')
}

describe('SetupFlow 单步显示', () => {
  it('默认第 1 步:只显示第 1 节,无上一步', async () => {
    const wrapper = await mountFlow()
    const secs = sections(wrapper)
    expect(secs.length).toBe(4)
    expect(secs[0].element.style.display).toBe('')
    expect(secs[1].element.style.display).toBe('none')
    expect(secs[2].element.style.display).toBe('none')
    expect(secs[3].element.style.display).toBe('none')
    expect(wrapper.find('[data-testid="setup-prev"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="setup-next"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="setup-step-1"]').classes()).toContain('is-current')
  })

  it('点步骤导航切到第 3 步:前两步打勾,第 3 节显示', async () => {
    const wrapper = await mountFlow()
    await wrapper.find('[data-testid="setup-step-3"]').trigger('click')
    const secs = sections(wrapper)
    expect(secs[2].element.style.display).toBe('')
    expect(secs[0].element.style.display).toBe('none')
    expect(wrapper.find('[data-testid="setup-step-1"]').classes()).toContain('is-done')
    expect(wrapper.find('[data-testid="setup-step-2"]').classes()).toContain('is-done')
    expect(wrapper.find('[data-testid="setup-step-3"]').classes()).toContain('is-current')
    expect(wrapper.find('[data-testid="setup-step-1"]').text()).toContain('✓')
    expect(wrapper.find('[data-testid="setup-prev"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="setup-next"]').exists()).toBe(true)
  })

  it('下一步/上一步来回切', async () => {
    const wrapper = await mountFlow()
    await wrapper.find('[data-testid="setup-next"]').trigger('click')
    expect(sections(wrapper)[1].element.style.display).toBe('')
    await wrapper.find('[data-testid="setup-next"]').trigger('click')
    expect(sections(wrapper)[2].element.style.display).toBe('')
    await wrapper.find('[data-testid="setup-prev"]').trigger('click')
    expect(sections(wrapper)[1].element.style.display).toBe('')
  })

  it('第 4 步:下一步换成完成开学建置按钮', async () => {
    const wrapper = await mountFlow()
    await wrapper.find('[data-testid="setup-step-4"]').trigger('click')
    expect(sections(wrapper)[3].element.style.display).toBe('')
    expect(wrapper.find('[data-testid="setup-next"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="setup-finish"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="setup-prev"]').exists()).toBe(true)
  })

  it('深链 ?tab=teachers&teacher=5&open=rules:进第 3 步,透传参数不动', async () => {
    const wrapper = await mountFlow('/setup-flow?tab=teachers&teacher=5&open=rules')
    expect(sections(wrapper)[2].element.style.display).toBe('')
    expect(wrapper.find('[data-testid="setup-step-3"]').classes()).toContain('is-current')
    const basedata = wrapper.findComponent({ name: 'SetupBasedataCard' })
    expect(basedata.exists()).toBe(true)
    expect(basedata.props()).toMatchObject({
      initialTab: 'teachers',
      focusTeacherId: 5,
      focusOpen: 'rules',
    })
  })

  it('切回来数据不丢:四节始终挂载,第 1 节卡片还在', async () => {
    const wrapper = await mountFlow()
    await wrapper.find('[data-testid="setup-step-3"]').trigger('click')
    await wrapper.find('[data-testid="setup-step-1"]').trigger('click')
    expect(sections(wrapper).length).toBe(4)
    expect(wrapper.find('[data-testid="stub-semester"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="stub-basedata"]').exists()).toBe(true)
    expect(sections(wrapper)[0].element.style.display).toBe('')
  })
})

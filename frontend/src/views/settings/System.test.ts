import { flushPromises, mount } from '@vue/test-utils'
import naive, { NDialogProvider, NMessageProvider } from 'naive-ui'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import System from './System.vue'
import { useAuthStore } from '@/stores/auth'

// 管理员身份挂载:全部区都渲染(只差在 tab 显隐)
function stubFetch() {
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    let body: unknown = {}
    if (url.includes('/system/update')) {
      body = {
        enabled: false, current: 'dev', latest: '', latest_url: '', published_at: '',
        checked_at: '', update_available: false, error: '',
      }
    } else if (url.includes('/system/upgrade-notice')) body = null
    else if (url.includes('/settings/smtp')) {
      body = {
        host: '', port: 25, user: '', sender: '', use_tls: false,
        configured: false, has_password: false,
      }
    } else if (url.includes('/settings/scheduling')) body = { max_overtime: 8 }
    else if (url.includes('/settings/school')) body = { school_name: '测试中学' }
    else if (url.includes('/settings/dingtalk-app/health')) {
      body = {
        configured: false, lead_minutes: 15, job_scheduled: null, last_sent_at: null,
        sent_7d: 0, teachers_with_phone: 0, teachers_missing_phone: 0,
        opted_out: [], unresolved: [],
      }
    } else if (url.includes('/settings/dingtalk-app')) {
      body = { app_key: '', agent_id: '', lead_minutes: 15, has_app_secret: false }
    } else if (url.includes('/settings/patrol')) body = { legend: '' }
    else if (url.includes('/demo-data')) {
      body = { available: false, reason: '已有学期', school_name: '' }
    } else if (url.includes('/backups')) body = []
    else if (url.includes('/semesters') || url.includes('/teachers')) body = []
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
  }))
}

async function mountSystem() {
  stubFetch()
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.user = {
    id: 1, username: 'admin', display_name: '系统管理员', roles: ['admin'],
    must_change_password: false,
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', name: 'system', component: System }],
  })
  const Host = {
    render: () => h(NDialogProvider, () => h(NMessageProvider, () => h(System))),
  }
  const wrapper = mount(Host, {
    global: { plugins: [naive, pinia, router] },
  })
  await flushPromises()
  return wrapper
}

describe('System 分 tab', () => {
  // 注意:jsdom 的 getComputedStyle 对 v-show 切过的 div 会返回过期的 display:none,
  // isVisible() 在这里不可信;直接断言 v-show 控制的内联 style.display 才是准的。
  const wrapDisplay = (wrapper: ReturnType<typeof mount>, testid: string): string =>
    (wrapper.find(`[data-testid="${testid}"]`).element.parentElement as HTMLElement).style.display

  it('默认开学准备 tab:学校信息可见,日常运维区隐藏,版本横幅一直在', async () => {
    const wrapper = await mountSystem()
    expect(wrapper.text()).toContain('开学准备')
    expect(wrapper.text()).toContain('日常运维')
    expect(wrapper.find('[data-testid="system-tabs"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="version-card"]').exists()).toBe(true)
    expect(wrapDisplay(wrapper, 'school-card')).toBe('')
    expect(wrapDisplay(wrapper, 'dingtalk-app-card')).toBe('')
    expect(wrapDisplay(wrapper, 'smtp-card')).toBe('none')
    expect(wrapDisplay(wrapper, 'backup-card')).toBe('none')
  })

  it('切到日常运维 tab:日常运维区可见,开学准备区隐藏,版本横幅仍在', async () => {
    const wrapper = await mountSystem()
    const sys = wrapper.findComponent(System)
    expect((sys.vm as unknown as { activeTab: string }).activeTab).toBe('setup')
    const tabs = wrapper.findAll('.n-tabs-tab')
    expect(tabs.length).toBe(2)
    await tabs[1].trigger('click')
    await flushPromises()
    expect((sys.vm as unknown as { activeTab: string }).activeTab).toBe('ops')
    expect(wrapper.find('[data-testid="version-card"]').exists()).toBe(true)
    expect(wrapDisplay(wrapper, 'school-card')).toBe('none')
    expect(wrapDisplay(wrapper, 'dingtalk-app-card')).toBe('none')
    expect(wrapDisplay(wrapper, 'smtp-card')).toBe('')
    expect(wrapDisplay(wrapper, 'backup-card')).toBe('')
    expect(wrapDisplay(wrapper, 'scheduling-card')).toBe('')
    expect(wrapDisplay(wrapper, 'patrol-card')).toBe('')
  })

  it('两 tab 内编号不变:开学准备一二、日常运维一至九', async () => {
    const wrapper = await mountSystem()
    const text = wrapper.text()
    expect(text).toContain('开学准备一 · 学校信息')
    expect(text).toContain('开学准备二 · 钉钉企业应用')
    expect(text).toContain('日常运维一 · 上课提醒健康')
    expect(text).toContain('日常运维二 · 提醒诊断')
    expect(text).toContain('日常运维三 · 行政值日')
    expect(text).toContain('日常运维五 · 通知信件')
    expect(text).toContain('日常运维六 · 资料备份与还原')
    expect(text).toContain('日常运维七 · 排课设置')
    expect(text).toContain('日常运维八 · 课堂巡视情况记录表')
    expect(text).toContain('日常运维九 · 设置精灵')
  })
})

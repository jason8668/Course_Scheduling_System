import { flushPromises, mount } from '@vue/test-utils'
import naive, { NMessageProvider } from 'naive-ui'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import TeachersTab from './TeachersTab.vue'
import type { Teacher } from '@/api/basedata'

const teacher = (id: number): Teacher => ({
  id,
  semester_id: 1,
  name: `老师${String(id).padStart(2, '0')}`,
  base_periods: 10,
  admin_title: null,
  admin_reduction: 0,
  is_external: false,
  is_active: true,
  subjects: [{ id: 1, name: '数学' }],
  email: null,
  phone: null,
  user_id: null,
  grade_ids: [7],
  is_grade_director: false,
})

// 后台数据:搜索按 q 过滤、删除真的删一条,reload 后看到的就是剩下的
let currentTeachers: Teacher[] = []
vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
  let body: unknown = []
  if (url.includes('/subjects')) body = []
  else if (url.includes('/teachers')) {
    if (url.includes('/delete-impact')) body = { leave_requests: 0, substitutions: 0, assignments: 0 }
    else if (init?.method === 'DELETE') {
      const id = Number(url.split('/').pop())
      currentTeachers = currentTeachers.filter((t) => t.id !== id)
      body = {}
    } else {
      const q = new URL(url, 'http://localhost').searchParams.get('q')
      body = q ? currentTeachers.filter((t) => t.name.includes(q)) : [...currentTeachers]
    }
  }
  return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
}))

async function mountTab(teachers: Teacher[]) {
  currentTeachers = [...teachers]
  const Host = { render: () => h(NMessageProvider, () => h(TeachersTab, { semesterId: 1 })) }
  const wrapper = mount(Host, {
    global: {
      plugins: [naive, createPinia()],
    },
  })
  await flushPromises()
  return wrapper
}

const rows = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('[data-testid="teacher-edit"]')
async function goPage(wrapper: ReturnType<typeof mount>, n: string) {
  const item = wrapper.findAll('.n-pagination-item').find((w) => w.text().trim() === n)
  expect(item?.exists()).toBe(true)
  await item!.trigger('click')
  await flushPromises()
}

describe('TeachersTab 教师列表分页', () => {
  it('每页 20 条,翻页看后 5 条', async () => {
    const teachers = Array.from({ length: 25 }, (_, i) => teacher(i + 1))
    const wrapper = await mountTab(teachers)
    expect(rows(wrapper)).toHaveLength(20)
    expect(wrapper.text()).toContain('老师20')
    expect(wrapper.text()).not.toContain('老师21')
    await goPage(wrapper, '2')
    expect(rows(wrapper)).toHaveLength(5)
    expect(wrapper.text()).toContain('老师21')
    expect(wrapper.text()).toContain('老师25')
  })

  it('搜索后回到第 1 页', async () => {
    const teachers = Array.from({ length: 25 }, (_, i) => teacher(i + 1))
    const wrapper = await mountTab(teachers)
    await goPage(wrapper, '2')
    expect(rows(wrapper)).toHaveLength(5)
    const input = wrapper.find('input[placeholder="搜索教师姓名"]')
    await input.setValue('老师02')
    await flushPromises()
    // 只剩 1 条匹配,回到第 1 页;翻页器随之消失
    expect(rows(wrapper)).toHaveLength(1)
    expect(wrapper.text()).toContain('老师02')
    expect(wrapper.find('[data-testid="teacher-pagination"]').exists()).toBe(false)
  })

  it('删到某页没数据时自动回到有数据的页', async () => {
    const teachers = Array.from({ length: 21 }, (_, i) => teacher(i + 1))
    const wrapper = await mountTab(teachers)
    await goPage(wrapper, '2')
    expect(rows(wrapper)).toHaveLength(1)
    // 第 2 页只剩老师21:点删除,弹框里点确定(弹框面板挂在 document.body 上)
    await wrapper.find('[data-testid="teacher-delete"]').trigger('click')
    await flushPromises()
    const confirmBtn = [...document.body.querySelectorAll('.n-popconfirm button')]
      .find((b) => b.textContent?.trim() === 'Confirm')
    expect(confirmBtn).toBeTruthy()
    confirmBtn!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    // 剩 20 条,自动回到第 1 页;老师21 已不在
    expect(rows(wrapper)).toHaveLength(20)
    expect(wrapper.text()).not.toContain('老师21')
    expect(wrapper.find('[data-testid="teacher-pagination"]').exists()).toBe(false)
  })

  it('20 条以内不显示翻页器', async () => {
    const teachers = Array.from({ length: 5 }, (_, i) => teacher(i + 1))
    const wrapper = await mountTab(teachers)
    expect(rows(wrapper)).toHaveLength(5)
    expect(wrapper.find('[data-testid="teacher-pagination"]').exists()).toBe(false)
  })
})

import { mount } from '@vue/test-utils'
import naive from 'naive-ui'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ActualDay } from '@/api/timetables'
import NowOverviewCard from './NowOverviewCard.vue'
import type { PeriodLike } from '@/utils/nowOverview'

const PERIODS: PeriodLike[] = [
  { weekday: 3, period_no: 1, type: 'morning', start_time: '07:30', end_time: '07:50' },
  { weekday: 3, period_no: 2, type: 'regular', start_time: '08:00', end_time: '08:40' },
  { weekday: 3, period_no: 3, type: 'regular', start_time: '08:50', end_time: '09:30' },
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
    ],
    ...over,
  }
}

describe('NowOverviewCard', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // 2026-12-02 是周三,08:10 正在上第 2 节
    vi.setSystemTime(new Date(2026, 11, 2, 8, 10))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function mountCard(props: Record<string, unknown> = {}) {
    return mount(NowOverviewCard, {
      props: {
        loading: false, published: true, today: day(), periods: PERIODS, totalClasses: 3,
        ...props,
      },
      global: { plugins: [naive] },
    })
  }

  it('加载中只显示加载中', () => {
    const wrapper = mountCard({ loading: true })
    expect(wrapper.text()).toContain('加载中')
    wrapper.unmount()
  })

  it('课表没发布时说明', () => {
    const wrapper = mountCard({ published: false, today: null })
    expect(wrapper.text()).toContain('课表还没发布')
    wrapper.unmount()
  })

  it('正在上课时按年级分组列出各班本节的课,代课打标签,没课班数写出来', () => {
    const wrapper = mountCard()
    const text = wrapper.text()
    expect(text).toContain('现在是第 2 节')
    expect(text).toContain('七年级')
    expect(text).toContain('七年级1班')
    expect(text).toContain('语文')
    expect(text).toContain('张老师')
    expect(text).not.toContain('语文 · 七年级1班 · 张老师')
    expect(text).toContain('代课')
    expect(text).toContain('另有 1 个班本节没课')
    wrapper.unmount()
  })

  it('多年级时年级组升序,行内班级在科目前面', () => {
    const wrapper = mountCard({
      today: day({
        slots: [
          { period_no: 2, class_unit_id: 4, class_name: '八年级1班', subject: '科学', teacher_ids: [4], teacher_names: ['赵老师'], room_name: null, origin: 'base', note: '' },
          { period_no: 2, class_unit_id: 2, class_name: '七年级2班', subject: '数学', teacher_ids: [2], teacher_names: ['李老师'], room_name: '201', origin: 'substitute', note: '' },
          { period_no: 2, class_unit_id: 1, class_name: '七年级1班', subject: '语文', teacher_ids: [1], teacher_names: ['张老师'], room_name: null, origin: 'base', note: '' },
        ],
      }),
      totalClasses: 3,
    })
    const text = wrapper.text()
    expect(text.indexOf('七年级')).toBeLessThan(text.indexOf('八年级'))
    // 第一组第一行:班级在前、科目在后,教室无值显示 —
    const rows = wrapper.findAll('tbody tr')
    expect(rows[1].findAll('td').map((td) => td.text())).toEqual(['七年级1班', '语文', '张老师', '—', ''])
    expect(rows[2].findAll('td').map((td) => td.text())).toEqual(['七年级2班', '数学', '李老师', '201', '代课'])
    wrapper.unmount()
  })

  it('今天放假时报放假标题', () => {
    const wrapper = mountCard({ today: day({ holiday_titles: ['元旦'], slots: [] }) })
    expect(wrapper.text()).toContain('今天放假：元旦')
    wrapper.unmount()
  })

  it('每分钟刷新一次,时间走到下一节后内容跟著变', async () => {
    const wrapper = mountCard()
    expect(wrapper.text()).toContain('现在是第 2 节')
    // 走到 08:45 课间,下一节是第 3 节
    vi.setSystemTime(new Date(2026, 11, 2, 8, 45))
    await vi.advanceTimersByTimeAsync(60000)
    expect(wrapper.text()).toContain('现在是课间')
    expect(wrapper.text()).toContain('第 3 节')
    wrapper.unmount()
  })
})

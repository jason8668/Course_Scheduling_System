<script setup lang="ts">
import { NEmpty, NTag, NText } from 'naive-ui'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { ActualDay } from '@/api/timetables'
import type { PeriodLike } from '@/utils/nowOverview'
import { resolveNowOverview } from '@/utils/nowOverview'

// 仪表板「现在这一节」(W4):此刻各班在上什么课、谁在上,已套用当天调代课。
// 数据来自仪表板已有的当天实际课表,不另打接口;每分钟刷新一次,保持"现在"准确。
const props = defineProps<{
  loading: boolean
  published: boolean
  today: ActualDay | null
  /** 默认节次表今天(weekday)的节次 */
  periods: PeriodLike[]
  totalClasses: number
}>()

const ORIGIN_LABELS: Record<string, string> = {
  base: '正常', substitute: '代课', special: '特殊日', teacher_swap: '老师调课',
  self_study: '自习', cancelled: '已取消', holiday: '放假', pending: '待处理', merge: '并班',
}
type TagType = 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary'
const ORIGIN_TAG: Record<string, TagType> = {
  base: 'default', substitute: 'warning', special: 'info', teacher_swap: 'info',
  self_study: 'default', cancelled: 'error', holiday: 'error', pending: 'error', merge: 'warning',
}

const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => { now.value = new Date() }, 60000)
})
onUnmounted(() => {
  if (timer !== null) clearInterval(timer)
})

const overview = computed(() => resolveNowOverview({
  today: props.today,
  periods: props.periods,
  totalClasses: props.totalClasses,
  published: props.published,
  now: now.value,
}))
</script>

<template>
  <section class="ios-section" data-testid="dash-now">
    <div class="ios-section-title">现在这一节</div>
    <div class="ios-card">
      <div class="ios-card-body">
        <n-text v-if="loading" depth="3">加载中…</n-text>
        <template v-else>
          <n-text style="font-size: 14px; font-weight: 600">{{ overview.message }}</n-text>
          <n-empty
            v-if="overview.periodNo !== null && overview.slots.length === 0"
            description="这一节没有班上课" style="margin-top: 8px"
          />
          <div v-for="s in overview.slots" :key="`${s.class_unit_id}-${s.period_no}`" class="ios-row">
            <div class="ios-row-main">
              <div class="ios-row-title">
                {{ s.subject }} · {{ s.class_name }} · {{ s.teacher_names.join('、') }}
                <span v-if="s.room_name"> · {{ s.room_name }}</span>
              </div>
              <div v-if="s.note" class="ios-row-sub">{{ s.note }}</div>
            </div>
            <n-tag v-if="s.origin !== 'base'" :type="ORIGIN_TAG[s.origin] ?? 'default'" size="small">
              {{ ORIGIN_LABELS[s.origin] ?? s.origin }}
            </n-tag>
          </div>
          <n-text v-if="overview.noLessonCount > 0" depth="3" style="font-size: 13px">
            另有 {{ overview.noLessonCount }} 个班本节没课
          </n-text>
        </template>
      </div>
    </div>
  </section>
</template>

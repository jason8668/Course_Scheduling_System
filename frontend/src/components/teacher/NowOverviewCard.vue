<script setup lang="ts">
import { NEmpty, NTag, NText } from 'naive-ui'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { ActualDay } from '@/api/timetables'
import type { PeriodLike } from '@/utils/nowOverview'
import { groupSlotsByGrade, resolveNowOverview } from '@/utils/nowOverview'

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

/** 本节各班的课按年级分组(班级已在 resolve 里排好序)。 */
const groups = computed(() => groupSlotsByGrade(overview.value.slots))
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
          <table v-if="overview.slots.length > 0" class="ios-table" style="margin-top: 8px">
            <thead>
              <tr>
                <th style="width: 120px">班级</th>
                <th>科目</th>
                <th style="width: 110px">老师</th>
                <th>教室</th>
                <th style="width: 76px" />
              </tr>
            </thead>
            <tbody>
              <template v-for="g in groups" :key="g.label">
                <tr class="now-group-row">
                  <td colspan="5">{{ g.label }}</td>
                </tr>
                <tr v-for="s in g.slots" :key="`${s.class_unit_id}-${s.period_no}`">
                  <td style="font-weight: 600">{{ s.class_name }}</td>
                  <td>
                    {{ s.subject }}
                    <div v-if="s.note" class="ios-row-sub">{{ s.note }}</div>
                  </td>
                  <td>{{ s.teacher_names.join('、') || '—' }}</td>
                  <td>{{ s.room_name ?? '—' }}</td>
                  <td>
                    <n-tag v-if="s.origin !== 'base'" :type="ORIGIN_TAG[s.origin] ?? 'default'" size="small">
                      {{ ORIGIN_LABELS[s.origin] ?? s.origin }}
                    </n-tag>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
          <n-text v-if="overview.noLessonCount > 0" depth="3" style="font-size: 13px">
            另有 {{ overview.noLessonCount }} 个班本节没课
          </n-text>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* 年级分组行:浅蓝底 + 加粗,跟普通课行区分开。 */
.now-group-row td {
  background: rgba(0, 122, 255, 0.06);
  font-weight: 600;
  font-size: 13px;
}
</style>

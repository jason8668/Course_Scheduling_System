<script setup lang="ts">
import { NButton, NCollapse, NCollapseItem, NEmpty, NPagination, NSelect, NSpace } from 'naive-ui'
import { computed, onMounted, ref, watch } from 'vue'
import { listTeachers } from '@/api/basedata'
import { getStatsRange, statsExportUrl } from '@/api/substitutionStats'
import type { RangeReport } from '@/api/substitutionStats'

// 范围由统计中心统一给(本月/本学期/自定义),本卡只跟著算,不自己再切年月。
const props = defineProps<{
  semesterId: number | null
  scope: 'month' | 'semester' | 'custom'
  dateFrom: string | null
  dateTo: string | null
}>()

const teacherId = ref<number | null>(null)
const teachers = ref<{ label: string; value: number }[]>([])
const report = ref<RangeReport | null>(null)

// 汇总表分页：57 位老师全摊开太长，每页 15 条。
const PAGE_SIZE = 15
const page = ref(1)
const summaries = computed(() => report.value?.summaries ?? [])
const pageCount = computed(() => Math.max(1, Math.ceil(summaries.value.length / PAGE_SIZE)))
const pagedSummaries = computed(() => summaries.value.slice(
  (page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
watch(summaries, () => {
  if (page.value > pageCount.value) page.value = pageCount.value
})

async function reload() {
  page.value = 1
  if (!props.semesterId || !props.dateFrom || !props.dateTo) {
    report.value = null
    return
  }
  teachers.value = (await listTeachers(props.semesterId))
    .filter((t) => t.is_active).map((t) => ({ label: t.name, value: t.id }))
  report.value = await getStatsRange(
    props.semesterId, props.dateFrom, props.dateTo, teacherId.value)
}

// 导出只支持整月(后端 /substitution-stats/export 只有 year+month):
// 只在「本月」范围下提供,导出的就是本月(与旧页的月结导出同一接口、同口径)。
function onExport() {
  if (!props.semesterId || !props.dateFrom || !report.value?.details.length) return
  const [y, m] = props.dateFrom.split('-').map(Number)
  window.open(statsExportUrl(props.semesterId, y, m, teacherId.value), '_blank')
}
watch(() => props.semesterId, reload)
watch([() => props.scope, () => props.dateFrom, () => props.dateTo], reload)
onMounted(reload)
</script>

<template>
  <div>
    <div class="ios-row-sub" style="margin-bottom: 8px">
      口径：按所选范围结算{{ dateFrom && dateTo ? `（${dateFrom} ~ ${dateTo}）` : '' }}。课时计费节数不含日薪；日薪另计天数（分担天单独列）；不计入课时的不算钱也不算节。
    </div>
    <n-space align="center" :wrap="true" style="margin-bottom: 12px">
      <n-select
        v-model:value="teacherId" :options="teachers"
        placeholder="老师（空=全部）" style="width: 160px" filterable clearable @update:value="reload"
      />
      <n-button size="small" text type="primary" @click="reload">
        刷新
      </n-button>
      <n-button
        v-if="props.scope === 'month' && report?.details.length" size="small"
        data-testid="stats-export" @click="onExport"
      >
        导出 Excel
      </n-button>
    </n-space>
    <n-empty v-if="!report || !report.summaries.length" description="该范围内没有代课纪录" style="padding: 12px 0" />
    <template v-else>
      <table class="ios-table">
        <thead>
          <tr><th>老师</th><th>代课节数</th><th>计费节数</th><th>日薪天数</th><th>日薪共代节数</th><th>分担天数</th></tr>
        </thead>
        <tbody>
          <tr v-for="s in pagedSummaries" :key="s.teacher_id">
            <td>{{ s.teacher_name }}</td>
            <td>{{ s.handled_count }}</td>
            <td>{{ s.billable_count }}</td>
            <td>{{ s.daily_days }}</td>
            <td>{{ s.daily_periods }}</td>
            <td>{{ s.daily_shared_days }}</td>
          </tr>
        </tbody>
      </table>
      <n-pagination
        v-if="pageCount > 1" v-model:page="page" :page-count="pageCount"
        size="small" data-testid="stats-sub-pagination" style="margin-top: 12px; justify-content: flex-end"
      />
    </template>
    <n-collapse v-if="report && report.details.length" style="margin-top: 8px">
      <n-collapse-item title="明细" name="details">
        <table class="ios-table">
          <thead>
            <tr><th>日期</th><th>节次</th><th>班级</th><th>科目</th><th>代课老师</th><th>请假老师</th><th>计费</th></tr>
          </thead>
          <tbody>
            <tr v-for="(d, i) in report.details" :key="i">
              <td>{{ d.date }}</td>
              <td>{{ d.period_name }}</td>
              <td>{{ d.class_names }}</td>
              <td>{{ d.subject_name }}</td>
              <td>{{ d.handler_name }}</td>
              <td>{{ d.absent_teacher_name }}</td>
              <td>{{ d.pay_kind === 'hourly' ? '课时' : d.pay_kind === 'daily' ? '日薪' : '不计' }}</td>
            </tr>
          </tbody>
        </table>
      </n-collapse-item>
    </n-collapse>
  </div>
</template>

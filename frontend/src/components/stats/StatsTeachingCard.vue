<script setup lang="ts">
import { NButton, NEmpty, NPagination, NSelect, NSpace } from 'naive-ui'
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { listClassUnits, listTeachers } from '@/api/basedata'
import { getTeachingHours } from '@/api/teachingHours'
import type { TeachingHoursReport } from '@/api/teachingHours'

// 范围由统计中心统一给(本月/本学期/自定义),本卡只跟著算,不自己再切范围。
const props = defineProps<{
  semesterId: number | null
  scope: 'month' | 'semester' | 'custom'
  dateFrom: string | null
  dateTo: string | null
}>()

const teacherId = ref<number | null>(null)
const grade = ref<number | null>(null)
const teachers = ref<{ label: string; value: number }[]>([])
const grades = ref<{ label: string; value: number }[]>([])
const report = ref<TeachingHoursReport | null>(null)

// 汇总表分页：57 位老师全摊开太长，每页 15 条。
const PAGE_SIZE = 15
const page = ref(1)
const teachersList = computed(() => report.value?.teachers ?? [])
const pageCount = computed(() => Math.max(1, Math.ceil(teachersList.value.length / PAGE_SIZE)))
const pagedTeachers = computed(() => teachersList.value.slice(
  (page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
watch(teachersList, () => {
  if (page.value > pageCount.value) page.value = pageCount.value
})

const router = useRouter()

// 打印页与本卡查同一接口、同一条件:范围直接沿用统计中心给的 scope,
// 自定义才另传起讫日;老师/年级筛选也一并带过去,印出来的就是眼前这张表。
function onPrint() {
  if (!props.semesterId) return
  const query: Record<string, string> = {
    semester_id: String(props.semesterId), scope: props.scope,
  }
  if (props.scope === 'custom') {
    if (props.dateFrom) query.date_from = props.dateFrom
    if (props.dateTo) query.date_to = props.dateTo
  }
  if (teacherId.value) query.teacher_id = String(teacherId.value)
  if (grade.value) query.grade = String(grade.value)
  router.push({ name: 'teaching-hours-print', query })
}

async function reload() {
  page.value = 1
  if (!props.semesterId) {
    report.value = null
    return
  }
  teachers.value = (await listTeachers(props.semesterId))
    .filter((t) => t.is_active).map((t) => ({ label: t.name, value: t.id }))
  const classes = await listClassUnits(props.semesterId)
  grades.value = [...new Set(classes.map((c) => c.grade))].sort((a, b) => a - b)
    .map((g) => ({ label: `${g}年级`, value: g }))
  report.value = await getTeachingHours({
    semester_id: props.semesterId, scope: props.scope,
    date_from: props.scope === 'custom' ? props.dateFrom : null,
    date_to: props.scope === 'custom' ? props.dateTo : null,
    teacher_id: teacherId.value, grade: grade.value,
  })
}
watch(() => props.semesterId, reload)
watch([() => props.scope, () => props.dateFrom, () => props.dateTo], reload)
onMounted(reload)
const byGradeText = computed(() => (r: Record<string, number>) =>
  Object.entries(r).map(([g, n]) => `${g}年级 ${n} 节`).join('、'))
</script>

<template>
  <div>
    <div class="ios-row-sub" style="margin-bottom: 8px">
      口径：已发布课表按日期展开，叠加请假调代课；未来日期不计入「已上」。
    </div>
    <n-space align="center" :wrap="true" style="margin-bottom: 12px">
      <n-select
        v-model:value="teacherId" :options="teachers"
        placeholder="老师（空=全部）" style="width: 160px" filterable clearable @update:value="reload"
      />
      <n-select
        v-model:value="grade" :options="grades"
        placeholder="年级（空=全部）" style="width: 130px" clearable @update:value="reload"
      />
      <n-button size="small" text type="primary" @click="reload">
        刷新
      </n-button>
      <n-button v-if="report" size="small" data-testid="hours-print" @click="onPrint">
        打印
      </n-button>
    </n-space>
    <n-empty v-if="!report || !report.teachers.length" description="该范围内没有实际上课纪录" style="padding: 12px 0" />
    <template v-else>
      <div class="ios-row-sub" style="margin-bottom: 8px">
        {{ report.effective_from }} ~ {{ report.effective_to }} · 合计 {{ report.total_periods }} 节
      </div>
      <table class="ios-table">
        <thead>
          <tr><th>老师</th><th>已上节数</th><th>分年级</th></tr>
        </thead>
        <tbody>
          <tr v-for="t in pagedTeachers" :key="t.teacher_id">
            <td>{{ t.teacher_name }}</td>
            <td>{{ t.total }}</td>
            <td>{{ byGradeText(t.by_grade) || '—' }}</td>
          </tr>
        </tbody>
      </table>
      <n-pagination
        v-if="pageCount > 1" v-model:page="page" :page-count="pageCount"
        size="small" data-testid="stats-teach-pagination" style="margin-top: 12px; justify-content: flex-end"
      />
    </template>
  </div>
</template>

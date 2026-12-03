<script setup lang="ts">
import { NButton, NSelect, NSpace, NText, useMessage } from 'naive-ui'
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { listSemesters } from '@/api/semesters'
import type { SemesterListItem } from '@/api/semesters'
import SetupBasedataCard from '@/components/setup/SetupBasedataCard.vue'
import SetupPeriodTablesCard from '@/components/setup/SetupPeriodTablesCard.vue'
import SetupReviewCard from '@/components/setup/SetupReviewCard.vue'
import SetupSemesterCard from '@/components/setup/SetupSemesterCard.vue'
import { useSemesterStore } from '@/stores/semester'
import { useWizardStore } from '@/stores/wizard'

const message = useMessage()
const router = useRouter()
const route = useRoute()
const wizard = useWizardStore()
const semesterStore = useSemesterStore()

const semesters = ref<SemesterListItem[]>([])
// 单步显示:一次只显示一步,顶上步骤导航可点回(默认第 1 步)。
// "做完"按走过算:编号小于当前步的打勾,不按数据完整度判断(各步数据
// 在各自卡片里,本页不另取数);切步用 v-show,不卸载,切回来数据不丢。
const steps = [
  { n: 1, name: '学期' },
  { n: 2, name: '节次表' },
  { n: 3, name: '基础资料' },
  { n: 4, name: '完成检查' },
]
const currentStep = ref(1)
function goToStep(n: number): void {
  currentStep.value = Math.min(4, Math.max(1, n))
}
function prevStep(): void {
  goToStep(currentStep.value - 1)
}
function nextStep(): void {
  goToStep(currentStep.value + 1)
}
// 学期只选一次(W1):sid 代理全局 store,本页改了,其他页下次进时跟著走。
// 建学期/删学期本身在这里做,resolve 负责对齐(删掉当前学期时回落到第一项)。
const sid = computed<number | null>({
  get: () => semesterStore.currentId,
  set: (v) => semesterStore.select(v),
})
// 从排课前置检查带过来的直达参数(?tab=teachers&teacher=<id>&open=rules|edit)
const initialTab = computed(() =>
  typeof route.query.tab === 'string' ? route.query.tab : undefined)
const focusTeacherId = computed(() => {
  const t = route.query.teacher
  return typeof t === 'string' && t ? Number(t) : null
})
const focusOpen = computed(() =>
  typeof route.query.open === 'string' ? route.query.open : undefined)
const semesterOptions = computed(() =>
  semesters.value.map((s) => ({ label: s.label, value: s.id })))

async function reload() {
  semesters.value = await listSemesters()
  sid.value = semesterStore.resolve(semesters.value)
}
onMounted(async () => {
  await reload()
  if (!wizard.loaded) await wizard.fetch()
  // 直达链接带了学期:切过去;带了 tab:先切到第 3 步基础资料再滚过去
  if (typeof route.query.semester === 'string' && route.query.semester) {
    const id = Number(route.query.semester)
    if (semesters.value.some((s) => s.id === id)) sid.value = id
  }
  if (typeof route.query.tab === 'string' && route.query.tab) {
    currentStep.value = 3
    await nextTick()
    document.getElementById('setup-basedata')?.scrollIntoView({ behavior: 'smooth' })
  }
})
async function onCreated(id: number) {
  await reload()
  sid.value = id
}
async function onDeleted() {
  sid.value = null
  await reload()
}

// 首登引导改指开学建置(R7)后,新管理员走完第 4 步要点这里才算完成:
// 跟旧精灵完成按钮同一个接口(completed 置 true),否则守卫每次都会把人导回本页。
async function finishSetup() {
  if (!sid.value) return
  try {
    await wizard.patch({ completed: true })
    message.success('开学建置完成')
    router.push({ name: 'dashboard' })
  } catch {
    message.error('完成失败,请重试')
  }
}
</script>

<template>
  <div class="ios-page ios-page-narrow">
    <h1 class="ios-title">
      开学建置
    </h1>
    <div class="ios-subtitle">
      新学期开学一条流：建学期 → 节次表 → 基础资料 → 检查，不用来回换页面
    </div>
    <n-space align="center" :wrap="true" style="margin-top: 16px">
      <n-select
        :value="sid" :options="semesterOptions" placeholder="选择学期"
        style="width: 220px" @update:value="(v: number) => { sid = v }"
      />
    </n-space>

    <div class="setup-steps" data-testid="setup-steps">
      <div
        v-for="(s, i) in steps" :key="s.n" class="setup-step"
        :class="{ 'is-current': currentStep === s.n, 'is-done': s.n < currentStep }"
        :data-testid="`setup-step-${s.n}`" @click="goToStep(s.n)"
      >
        <div class="setup-step-circle">{{ s.n < currentStep ? '✓' : s.n }}</div>
        <div class="setup-step-label">{{ s.n }} · {{ s.name }}</div>
        <div v-if="i < steps.length - 1" class="setup-step-line" />
      </div>
    </div>

    <section v-show="currentStep === 1" class="ios-section">
      <div class="ios-section-title">
        <span>1 · 学期</span>
      </div>
      <div class="ios-card">
        <div class="ios-card-body">
          <SetupSemesterCard
            :semesters="semesters" :semester-id="sid"
            @select="(v: number) => { sid = v }" @created="onCreated" @deleted="onDeleted"
            @updated="reload"
          />
        </div>
      </div>
    </section>

    <section v-show="currentStep === 2" class="ios-section" style="animation-delay: 60ms">
      <div class="ios-section-title">
        <span>2 · 节次表</span>
      </div>
      <div class="ios-card">
        <div class="ios-card-body">
          <SetupPeriodTablesCard :semester-id="sid" />
        </div>
      </div>
    </section>

    <section v-show="currentStep === 3" id="setup-basedata" class="ios-section" style="animation-delay: 120ms">
      <div class="ios-section-title">
        <span>3 · 基础资料</span>
      </div>
      <div class="ios-card">
        <div class="ios-card-body">
          <SetupBasedataCard
            :semester-id="sid" :initial-tab="initialTab"
            :focus-teacher-id="focusTeacherId" :focus-open="focusOpen"
          />
        </div>
      </div>
    </section>

    <section v-show="currentStep === 4" class="ios-section" style="animation-delay: 180ms">
      <div class="ios-section-title">
        <span>4 · 完成检查</span>
      </div>
      <div class="ios-card">
        <div class="ios-card-body">
          <SetupReviewCard :key="`r-${sid}`" :semester-id="sid" />
        </div>
      </div>
    </section>

    <div class="setup-nav">
      <n-button v-if="currentStep > 1" round data-testid="setup-prev" @click="prevStep">
        ← 上一步
      </n-button>
      <span v-else />
      <n-space align="center">
        <n-text v-if="currentStep === 4 && wizard.state && !wizard.state.completed" depth="3" style="font-size: 12px">
          首次建置点这里完成,之后进系统不再自动跳回本页。
        </n-text>
        <n-button
          v-if="currentStep === 4 && wizard.state && !wizard.state.completed" type="primary" round
          data-testid="setup-finish" :disabled="!sid" @click="finishSetup"
        >
          完成开学建置
        </n-button>
        <n-button v-else-if="currentStep < 4" type="primary" round data-testid="setup-next" @click="nextStep">
          下一步 →
        </n-button>
      </n-space>
    </div>
  </div>
</template>

<style scoped>
.setup-steps {
  display: flex;
  align-items: flex-start;
  margin: 22px 0 4px;
}
.setup-step {
  position: relative;
  flex: 1;
  text-align: center;
  cursor: pointer;
}
.setup-step-circle {
  width: 28px;
  height: 28px;
  line-height: 28px;
  margin: 0 auto;
  border-radius: 50%;
  font-size: 14px;
  font-weight: 600;
  color: #8e8e93;
  background: #fff;
  border: 1px solid #d1d1d6;
}
.setup-step.is-current .setup-step-circle {
  color: #fff;
  background: #007aff;
  border: none;
}
.setup-step.is-done .setup-step-circle {
  color: #fff;
  background: #34c759;
  border: none;
}
.setup-step-label {
  margin-top: 6px;
  font-size: 13px;
  color: #8e8e93;
}
.setup-step.is-current .setup-step-label {
  color: #007aff;
  font-weight: 600;
}
.setup-step-line {
  position: absolute;
  top: 14px;
  left: calc(50% + 18px);
  right: calc(-50% + 18px);
  height: 1px;
  background: #d1d1d6;
}
.setup-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
}
</style>

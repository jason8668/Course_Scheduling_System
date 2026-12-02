import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useWizardStore } from '@/stores/wizard'
import { AUTH_PAGES, decideRoute } from './guard'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/Login.vue'),
    meta: { public: true },
  },
  {
    path: '/change-password',
    name: 'change-password',
    component: () => import('@/views/ChangePassword.vue'),
  },
  {
    path: '/wizard',
    name: 'wizard',
    component: () => import('@/views/wizard/Wizard.vue'),
  },
  {
    // 独立 A4 通知单打印页,不套用侧边栏版面(干净一页供打印)
    path: '/daily-board/print',
    name: 'daily-board-print',
    component: () => import('@/views/substitution/DailyBoardPrint.vue'),
  },
  {
    // 调课通知单(教师/班级)打印页,同样不套侧边栏
    path: '/swap-slips/print',
    name: 'swap-slips-print',
    component: () => import('@/views/substitution/SlipsPrint.vue'),
  },
  {
    // 代课通知单(教师/班级)打印页:与调课单同一个元件,版面相同、表头不同
    path: '/substitute-slips/print',
    name: 'substitute-slips-print',
    component: () => import('@/views/substitution/SlipsPrint.vue'),
  },
  {
    // 课堂巡视情况记录表打印页(A4 横式),不套侧边栏
    path: '/patrol-sheets/print',
    name: 'patrol-sheets-print',
    component: () => import('@/views/substitution/PatrolPrint.vue'),
  },
  {
    // 教学课时统计打印页(A4 直式,按年级分组),不套侧边栏
    path: '/teaching-hours/print',
    name: 'teaching-hours-print',
    component: () => import('@/views/substitution/TeachingHoursPrint.vue'),
  },
  {
    // 课表打印页(班级/教师/场地三种视角共用),供打印张贴,不套侧边栏
    path: '/timetable/print',
    name: 'timetable-print',
    component: () => import('@/views/TimetablePrint.vue'),
  },
  {
    // 校历打印页:本学期全部校历一页一览,供 A4 打印张贴,不套侧边栏
    path: '/calendar/print',
    name: 'calendar-print',
    component: () => import('@/views/CalendarPrint.vue'),
  },
  {
    // 学校校历:已从排课系统拎出,顶层独立路由(不套 MainLayout 边栏),
    // 入口在总入口主页的迷你校历卡;路由名不变,守卫不用改。
    path: '/school-calendar',
    name: 'school-calendar',
    component: () => import('@/views/SchoolCalendar.vue'),
  },
  {
    // 总主入口:独立页,不套系统边栏(登录页同款干净版面),登录后落点。
    // 所有系统排一张网格上,以后新系统往里加卡。
    path: '/',
    name: 'portal',
    component: () => import('@/views/Portal.vue'),
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      {
        // 学校资产管理系统一期:14 页全部挂 MainLayout 边栏下。
        // 权限在后端按动作校验 + 页内 403 提示,路由层只要求登录(与 exam 路由同口径)。
        path: 'asset/workspace',
        name: 'asset-workspace',
        component: () => import('@/views/asset/AssetWorkspace.vue'),
      },
      {
        path: 'asset/ledger',
        name: 'asset-ledger',
        component: () => import('@/views/asset/AssetList.vue'),
      },
      {
        path: 'asset/cards',
        name: 'asset-card',
        component: () => import('@/views/asset/AssetCard.vue'),
      },
      {
        path: 'asset/intake',
        name: 'asset-intake',
        component: () => import('@/views/asset/AssetIntake.vue'),
      },
      {
        path: 'asset/labels',
        name: 'asset-labels',
        component: () => import('@/views/asset/AssetLabels.vue'),
      },
      {
        path: 'asset/sync-pool',
        name: 'asset-sync-pool',
        component: () => import('@/views/asset/AssetSyncPool.vue'),
      },
      {
        path: 'asset/circulation',
        name: 'asset-circulation',
        component: () => import('@/views/asset/AssetCirculation.vue'),
      },
      {
        path: 'asset/transfer',
        name: 'asset-transfer',
        component: () => import('@/views/asset/AssetTransfer.vue'),
      },
      {
        path: 'asset/repair',
        name: 'asset-repair',
        component: () => import('@/views/asset/AssetRepair.vue'),
      },
      {
        path: 'asset/inventory',
        name: 'asset-inventory',
        component: () => import('@/views/asset/AssetInventory.vue'),
      },
      {
        path: 'asset/disposal',
        name: 'asset-disposal',
        component: () => import('@/views/asset/AssetDisposal.vue'),
      },
      {
        path: 'asset/sync',
        name: 'asset-sync',
        component: () => import('@/views/asset/AssetSync.vue'),
      },
      {
        path: 'asset/categories',
        name: 'asset-categories',
        component: () => import('@/views/asset/AssetCategories.vue'),
      },
      {
        // 部门字典(#76):资产卡管理部门/使用部门的口径来源。
        path: 'asset/departments',
        name: 'asset-departments',
        component: () => import('@/views/asset/AssetDepartments.vue'),
      },
      {
        path: 'asset/mobile',
        name: 'asset-mobile',
        component: () => import('@/views/asset/AssetMobile.vue'),
      },
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/Dashboard.vue'),
      },
      {
        path: 'my',
        name: 'my',
        redirect: { name: 'dashboard' },
      },
      {
        path: 'settings/semesters',
        name: 'semesters',
        component: () => import('@/views/settings/Semesters.vue'),
      },
      {
        path: 'setup-flow',
        name: 'setup-flow',
        component: () => import('@/views/setup/SetupFlow.vue'),
      },
      {
        path: 'stats-center',
        name: 'stats-center',
        component: () => import('@/views/stats/StatsCenter.vue'),
      },
      {
        path: 'basedata',
        name: 'basedata',
        component: () => import('@/views/basedata/BaseData.vue'),
      },
      {
        path: 'scheduling-center',
        name: 'scheduling-center',
        component: () => import('@/views/scheduling/SchedulingCenter.vue'),
      },
      {
        // 旧配课页已并入排课中心一节(2026-12-02):旧地址重定向,不是删除。
        path: 'scheduling/assignments',
        name: 'assignments',
        redirect: { name: 'scheduling-center' },
      },
      {
        path: 'timetable-query',
        name: 'timetable-query',
        component: () => import('@/views/TimetableQuery.vue'),
      },
      {
        // 旧手动排课页已并入排课中心二节(2026-12-02):旧地址重定向,不是删除。
        path: 'scheduling/workbench',
        name: 'workbench',
        redirect: { name: 'scheduling-center' },
      },
      {
        // 旧自动排课页已并入排课中心三节(2026-12-02):旧地址重定向,不是删除。
        path: 'scheduling/auto',
        name: 'auto-schedule',
        redirect: { name: 'scheduling-center' },
      },
      {
        path: 'leaves',
        name: 'leaves',
        component: () => import('@/views/leaves/Leaves.vue'),
      },
      {
        path: 'substitution-center',
        name: 'substitution-center',
        component: () => import('@/views/substitution/SubstitutionCenter.vue'),
      },
      {
        // 旧调代课处理页的处置已全在调代课中心二节(2026-12-02):旧地址重定向,不是删除。
        path: 'substitutions',
        name: 'substitutions',
        redirect: { name: 'substitution-center' },
      },
      {
        // 旧通知确认看板已被统计中心四卡覆盖(未确认筛选 + 再次提醒,2026-12-02):
        // 旧地址重定向,不是删除。
        path: 'notification-board',
        name: 'notification-board',
        redirect: { name: 'stats-center' },
      },
      {
        // 旧今日看板已并入调代课中心一节(概况 + 打印通知单 + 巡视打印,2026-12-02):
        // 旧地址重定向,不是删除。
        path: 'daily-board',
        name: 'daily-board',
        redirect: { name: 'substitution-center' },
      },
      {
        path: 'substitution-log',
        name: 'substitution-log',
        component: () => import('@/views/substitution/SubstitutionLog.vue'),
      },
      {
        path: 'substitution-stats',
        name: 'substitution-stats',
        component: () => import('@/views/substitution/SubstitutionStats.vue'),
      },
      {
        // 旧教学课时统计已被统计中心三卡覆盖(查看 + 打印,2026-12-02):旧地址重定向,不是删除。
        path: 'substitution/teaching-hours',
        name: 'teaching-hours',
        redirect: { name: 'stats-center' },
      },
      {
        // 旧版本与发布页已并入排课中心四节(2026-12-02):旧地址重定向,不是删除。
        path: 'scheduling/versions',
        name: 'versions',
        redirect: { name: 'scheduling-center' },
      },
      {
        path: 'scheduling/timetable-demo',
        name: 'timetable-demo',
        component: () => import('@/views/scheduling/TimetableGridDemo.vue'),
      },
      {
        path: 'exam/students',
        name: 'exam-students',
        component: () => import('@/views/exam/Students.vue'),
      },
      {
        path: 'exam/subject-settings',
        name: 'exam-subject-settings',
        component: () => import('@/views/exam/SubjectSettings.vue'),
      },
      {
        path: 'exam/exam-number-rule',
        name: 'exam-number-rule',
        component: () => import('@/views/exam/ExamNumberRule.vue'),
      },
      {
        path: 'exam/exams',
        name: 'exam-exams',
        component: () => import('@/views/exam/Exams.vue'),
      },
      {
        path: 'exam/exams/:id',
        name: 'exam-exam-detail',
        component: () => import('@/views/exam/ExamDetail.vue'),
      },
      {
        path: 'exam/exams/:id/arrange',
        name: 'exam-exam-arrange',
        component: () => import('@/views/exam/ExamArrangement.vue'),
      },
      {
        // 阅卷与成绩录入页(KW-30~35):成绩设置、阅卷分工、成绩录入、批量导入、
        // 录入进度看板、补考成绩登记,单页内分区
        path: 'exam/exams/:id/scores',
        name: 'exam-exam-scores',
        component: () => import('@/views/exam/ExamScores.vue'),
      },
      {
        // 发布与校对锁定页(KW-36~40):发布设置、双人校对、提交与锁定、改分审批、
        // 成绩分批发布、查分与成绩异议登记,单页内分区
        path: 'exam/exams/:id/publish',
        name: 'exam-exam-publish',
        component: () => import('@/views/exam/ExamPublish.vue'),
      },
      {
        // 成绩分析页(KW-41~51):分析设置、汇总、排名、分数段、临界生、目标生、
        // 进退步、质量对比、个人趋势、等第分布、报表包导出,单页内分区
        path: 'exam/exams/:id/analysis',
        name: 'exam-exam-analysis',
        component: () => import('@/views/exam/ExamAnalysis.vue'),
      },
      {
        // 监考安排页(KW-23~29):规则与教师池、自动排监考、手工调整与替补、
        // 监考表两视图打印、巡考、考风考纪、工作量统计,单页内分区
        path: 'exam/exams/:id/invigilation',
        name: 'exam-exam-invigilation',
        component: () => import('@/views/exam/ExamInvigilation.vue'),
      },
      {
        // 通知与提醒页(KW-57~61):通知设置、四类手动发送、到期扫、录分催录、通知记录与重发,单页内分区
        path: 'exam/exams/:id/notifications',
        name: 'exam-exam-notifications',
        component: () => import('@/views/exam/ExamNotifications.vue'),
      },
      {
        // 归档与备份页(KW-65~67):一键归档、历史查询与对比、全量备份导出,单页内分区
        path: 'exam/exams/:id/archive',
        name: 'exam-exam-archive',
        component: () => import('@/views/exam/ExamArchive.vue'),
      },
      {
        // 准考证批量打印页(KW-19):一名学生一张证,不带照片
        path: 'exam/exams/:id/admission-tickets',
        name: 'exam-exam-admission-tickets',
        component: () => import('@/views/exam/ExamAdmissionTickets.vue'),
      },
      {
        // 考场名单与签到表打印页(KW-20):按考场 + 科目出表;也是编排总表
        // (KW-22)的可打印形态,浏览器“另存为 PDF”即得 PDF
        path: 'exam/exams/:id/attendance-sheets',
        name: 'exam-exam-attendance-sheets',
        component: () => import('@/views/exam/ExamAttendanceSheets.vue'),
      },
      {
        // 考场门贴与桌贴打印页(KW-21)
        path: 'exam/exams/:id/door-labels',
        name: 'exam-exam-door-labels',
        component: () => import('@/views/exam/ExamDoorLabels.vue'),
      },
      {
        // 班级成绩单打印页(KW-52):按班级出全科成绩单(班主任版,含总分与排名)
        path: 'exam/exams/:id/report-cards/class',
        name: 'exam-exam-report-class',
        component: () => import('@/views/exam/ExamReportClass.vue'),
      },
      {
        // 学生个人成绩单页(KW-53,教师/教务完整版):各科成绩、总分、含排名,可打印
        path: 'exam/exams/:id/report-cards/student',
        name: 'exam-exam-report-student',
        component: () => import('@/views/exam/ExamReportStudent.vue'),
      },
      {
        // 教师端成绩查询页(KW-54):按科目/班级/关键词检索,含成绩册导出
        path: 'exam/exams/:id/teacher-scores',
        name: 'exam-exam-teacher-scores',
        component: () => import('@/views/exam/ExamTeacherScores.vue'),
      },
      {
        path: 'settings/period-tables/:id',
        name: 'period-table-editor',
        component: () => import('@/views/settings/PeriodTableEditor.vue'),
      },
      {
        path: 'settings/system',
        name: 'system',
        component: () => import('@/views/settings/System.vue'),
      },
    ],
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})

// 全域守卫:管控登录、强制改密、首次登录引导至设置精灵。
// “去哪”的决策在 ./guard.ts(纯函数,可单测);这里只负责拉取状态。
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.loaded) {
    await auth.fetchMe()
  }

  let wizardState = null
  const canSetup = auth.hasRole('director') || auth.hasRole('admin')
  if (canSetup && to.name !== 'wizard' && !AUTH_PAGES.has(to.name as string)) {
    const wizard = useWizardStore()
    if (!wizard.loaded) await wizard.fetch()
    wizardState = wizard.state
  }

  const next = decideRoute(
    auth,
    to.name as string,
    !!to.meta.public,
    wizardState,
  )
  return next === true ? true : { name: next }
})

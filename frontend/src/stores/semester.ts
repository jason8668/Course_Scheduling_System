import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { SemesterListItem } from '@/api/semesters'

// 全局当前学期:各中心页共用,切一次学期全站跟著走(W1)。
// 店里只存 id,不存列表——各页的学期列表口径不同(管理员看全部学期,
// 教师只看已发布学期),列表仍由各页自己取,进页时用 resolve 对齐。
export const useSemesterStore = defineStore('semester', () => {
  const currentId = ref<number | null>(null)

  function select(id: number | null): void {
    currentId.value = id
  }

  /** 各页载入自己的学期列表后调这个:店里已选的且在列表里就沿用,
   * 否则取列表第一项并写回店里(列表空时回 null)。 */
  function resolve(list: Pick<SemesterListItem, 'id'>[]): number | null {
    if (currentId.value !== null && list.some((s) => s.id === currentId.value)) {
      return currentId.value
    }
    const first = list[0]?.id ?? null
    currentId.value = first
    return first
  }

  function reset(): void {
    currentId.value = null
  }

  return { currentId, select, resolve, reset }
})

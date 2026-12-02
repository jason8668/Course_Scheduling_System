import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSemesterStore } from './semester'

describe('useSemesterStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('没选过时 resolve 取列表第一项并写回店里', () => {
    const store = useSemesterStore()
    expect(store.resolve([{ id: 3 }, { id: 2 }])).toBe(3)
    expect(store.currentId).toBe(3)
  })

  it('店里已选的且在列表里就沿用', () => {
    const store = useSemesterStore()
    store.select(2)
    expect(store.resolve([{ id: 3 }, { id: 2 }])).toBe(2)
    expect(store.currentId).toBe(2)
  })

  it('店里已选的不在列表里时回落到第一项', () => {
    const store = useSemesterStore()
    store.select(9)
    expect(store.resolve([{ id: 3 }, { id: 2 }])).toBe(3)
    expect(store.currentId).toBe(3)
  })

  it('列表空时回 null', () => {
    const store = useSemesterStore()
    store.select(2)
    expect(store.resolve([])).toBeNull()
    expect(store.currentId).toBeNull()
  })

  it('reset 清空当前学期', () => {
    const store = useSemesterStore()
    store.select(2)
    store.reset()
    expect(store.currentId).toBeNull()
  })
})

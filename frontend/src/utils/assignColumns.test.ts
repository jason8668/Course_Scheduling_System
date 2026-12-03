import { describe, expect, it } from 'vitest'
import { splitInTwo } from './assignColumns'

describe('splitInTwo', () => {
  it('偶数对半分,顺序不变', () => {
    const [left, right] = splitInTwo([1, 2, 3, 4])
    expect(left).toEqual([1, 2])
    expect(right).toEqual([3, 4])
  })

  it('14 行分 7/7', () => {
    const rows = Array.from({ length: 14 }, (_, i) => i)
    const [left, right] = splitInTwo(rows)
    expect(left).toHaveLength(7)
    expect(right).toHaveLength(7)
    expect(left[0]).toBe(0)
    expect(right[0]).toBe(7)
  })

  it('奇数时左列多一条', () => {
    const [left, right] = splitInTwo([1, 2, 3, 4, 5])
    expect(left).toEqual([1, 2, 3])
    expect(right).toEqual([4, 5])
  })

  it('空列表分两空列', () => {
    expect(splitInTwo([])).toEqual([[], []])
  })

  it('只有 1 行时右列为空', () => {
    const [left, right] = splitInTwo(['a'])
    expect(left).toEqual(['a'])
    expect(right).toEqual([])
  })

  it('不改动原数组', () => {
    const rows = [1, 2, 3]
    splitInTwo(rows)
    expect(rows).toEqual([1, 2, 3])
  })
})

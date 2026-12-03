// 配课列表两列用的纯逻辑(2026-12-03):过滤后的列表按顺序分两半,前一半
// 放左列,后一半放右列;行数是奇数时左列多一条。抽出来方便单测,组件里
// 只做展示。
/** 按顺序把列表分成左右两列;奇数时左列多一条;不改动原数组。 */
export function splitInTwo<T>(list: readonly T[]): [T[], T[]] {
  const mid = Math.ceil(list.length / 2)
  return [list.slice(0, mid), list.slice(mid)]
}

// 管理一覧の配列を変更せず、選択欄だけをDBと同じ順序にする。
export function selectionOrder<T extends object>(rows: T[]): T[] {
  const rank = (row: T) => 'OptionRank' in row ? Number(row.OptionRank) : 0;
  return [...rows].sort((a, b) => rank(a) - rank(b));
}

import type { RelationMasterRow } from '../types/relation';

export const lineOptions = [
  { value: '1', label: '矢印線（感情）' },
  { value: '2', label: '直線（関係）' }
];

export function relationCandidates(rows: RelationMasterRow[], line: string) {
  return rows.filter(row => String(row.LineType) === line);
}

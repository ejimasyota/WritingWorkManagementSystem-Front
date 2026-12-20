import type { TimelineEntry } from '../types/timeline';

// 旧RenderTimelineChartと同じ内部単位・表示寸法。画面ごとの独自スケールを持たせない。
const MONTH = 31;
const YEAR = 12 * MONTH;
export type TimelineUnit = 'Year' | 'Month' | 'Day';
export const TIMELINE_LANE_HEIGHT = 60;

export function parseTimelineDateValue(text: unknown, isEnd = false) {
  const digits = String(text || '').replace(/[^0-9]/g, '');
  if (digits.length < 4) return null;
  const year = Number.parseInt(digits.slice(0, 4), 10);
  let month = Number.parseInt(digits.slice(4, 6), 10);
  let day = Number.parseInt(digits.slice(6, 8), 10);
  if (!Number.isFinite(year)) return null;
  if (!Number.isFinite(month) || month < 1 || month > 12) month = isEnd ? 12 : 1;
  if (!Number.isFinite(day) || day < 1 || day > 31) day = isEnd ? 31 : 1;
  return { Year: year, Value: year * YEAR + (month - 1) * MONTH + day - 1 };
}

/** 経歴は人物ごとにまとめ、年表は親の直下に明細を時系列順で並べる。 */
function groupEntries(entries: TimelineEntry[]) {
  const sorted = [...entries].sort((a, b) => a.StartValue - b.StartValue || a.EndValue - b.EndValue);
  const characters = new Map<string, TimelineEntry[]>();
  const children = new Map<string, TimelineEntry[]>();
  const keys = new Set(entries.map(entry => String(entry.Key)));
  const roots: TimelineEntry[] = [];
  for (const entry of sorted) {
    if (entry.CharacterId != null) {
      if (!characters.has(entry.CharacterId)) characters.set(entry.CharacterId, []);
      characters.get(entry.CharacterId)!.push(entry);
    } else if (entry.ParentKey != null && keys.has(String(entry.ParentKey))) {
      const key = String(entry.ParentKey);
      if (!children.has(key)) children.set(key, []);
      children.get(key)!.push(entry);
    } else {
      roots.push(entry);
    }
  }
  const groups = [...characters.values()];
  for (const root of roots) {
    groups.push([root]);
    for (const child of children.get(String(root.Key)) || []) groups.push([child]);
  }
  return { groups, children };
}

// 保存値の月は一律31枠。日表示では月末の余分な枠を除き、うるう日を含む実際の暦日に変換する。
const DAY_MS = 86400000;
function coordinate(value: number, unit: TimelineUnit) {
  if (unit === 'Year') return value / YEAR;
  if (unit === 'Month') return value / MONTH;
  const year = Math.floor(value / YEAR);
  const month = Math.floor(value / MONTH) % 12;
  const date = new Date(0);
  date.setUTCFullYear(year, month + 1, 0);
  date.setUTCDate(Math.min(date.getUTCDate(), value % MONTH + 1));
  return date.getTime() / DAY_MS;
}

function tickLabel(value: number, unit: TimelineUnit) {
  if (unit === 'Year') return value + '年';
  if (unit === 'Month') return Math.floor(value / 12) + '年' + (value % 12 + 1) + '月';
  const date = new Date(value * DAY_MS);
  return date.getUTCFullYear() + '年' + (date.getUTCMonth() + 1) + '月' + date.getUTCDate() + '日';
}

/** 時間軸の縮尺は全行共通。文字が重なる場合は人物の行内で段を増やす。 */
export function layoutTimeline(entries: TimelineEntry[], unit: TimelineUnit = 'Year') {
  if (!entries.length) return null;
  const min = Math.min(...entries.map(entry => entry.StartValue));
  const max = Math.max(...entries.map(entry => entry.EndValue));
  const start = Math.floor(coordinate(min, unit));
  // 数千年に及ぶ作品でもブラウザの描画幅を超えないよう目盛りの間隔を調整する。
  const stride = Math.max(1, Math.ceil((coordinate(max, unit) - start) / 100000));
  const tickWidth = unit === 'Day' ? 132 : 112;
  const position = (value: number) => (coordinate(value, unit) - start) / stride * tickWidth;
  let right = position(max);
  const { groups, children } = groupEntries(entries);
  const rows = groups.map(group => {
    const first = group[0]!;
    const key = first.CharacterId ?? String(first.Key);
    const edges: number[] = [];
    const cards = group.map(entry => {
      const left = position(entry.StartValue);
      const width = position(entry.EndValue) - left;
      const caption = Math.min(270, Math.max(116, entry.LabelText.length * 13 + 20, entry.DateText.length * 11 + 20));
      let lane = edges.findIndex(edge => edge <= left);
      if (lane < 0) lane = edges.length;
      edges[lane] = left + Math.max(width, caption) + 12;
      right = Math.max(right, edges[lane]!);
      return { entry, left, width, caption, top: lane * TIMELINE_LANE_HEIGHT };
    });
    return {
      key, title: first.CharacterName ?? first.LabelText, cards,
      parent: first.ParentKey == null ? undefined : String(first.ParentKey),
      hasChildren: children.has(key), height: edges.length * TIMELINE_LANE_HEIGHT,
    };
  });
  // 末尾の見出しがはみ出す分は余白にし、日付の列は最終日を含む単位までに限定する。
  const count = Math.floor((coordinate(max, unit) - start) / stride) + 1;
  const axisWidth = count * tickWidth;
  // 長期間の日表示でも画面周辺の目盛りだけを生成する。
  function ticks(left: number, viewport: number) {
    const first = Math.max(0, Math.floor(left / tickWidth) - 1);
    const end = Math.min(count, Math.ceil((left + viewport) / tickWidth) + 1);
    return Array.from({ length: end - first }, (_, offset) => {
      const index = first + offset;
      return { label: tickLabel(start + index * stride, unit), left: index * tickWidth };
    });
  }
  return { rows, ticks, tickWidth, axisWidth, width: Math.max(axisWidth, Math.ceil(right)) };
}

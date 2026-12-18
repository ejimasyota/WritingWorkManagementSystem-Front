import type { RelationObject, RelationLine } from '../types/relation';
import type { DiagramRectangle } from '../types/diagram';

function escapeLabel(value: string) {
  return value.replace(/[&"#|<>{}\[\]`]/g, ch => '#' + ch.charCodeAt(0) + ';').replace(/\s+/g, ' ');
}

// 枠をまたぐキャラは重なる面積が最大のグループに一度だけ出力する。
function intersection(a: DiagramRectangle, b: DiagramRectangle) {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}

export function relationMermaid(objects: RelationObject[], lines: RelationLine[],
  rect: (row: RelationObject) => DiagramRectangle, name: (row: RelationObject) => string) {
  const ids = new Map(objects.map((row, i) => [row.ObjId, 'node' + i]));
  const groups = objects.filter(row => row.ObjType === 2);
  const members = new Map(groups.map(row => [row.ObjId, [] as string[]]));
  const source = ['flowchart LR'];
  for (const row of objects.filter(item => item.ObjType === 1)) {
    let best = 0;
    let parent: string | undefined;
    for (const group of groups) {
      const area = intersection(rect(row), rect(group));
      if (area > best) { best = area; parent = group.ObjId; }
    }
    const node = ids.get(row.ObjId) + '["' + escapeLabel(name(row) || row.Label || '未設定') + '"]';
    if (parent) members.get(parent)!.push('    ' + node);
    else source.push('  ' + node);
  }
  for (const group of groups) {
    const id = ids.get(group.ObjId)!;
    const children = members.get(group.ObjId)!;
    source.push('  subgraph ' + id + ' ["' + escapeLabel(group.Label || '未設定') + '"]');
    if (children.length) source.push(...children);
    else source.push('    ' + id + '_empty[" "]', '    style ' + id + '_empty fill:none,stroke:none');
    source.push('  end');
    if (/^#[\da-f]{6}$/i.test(group.BgColor || '')) source.push('  style ' + id + ' fill:' + group.BgColor);
  }
  let index = 0;
  for (const line of lines) {
    const from = ids.get(line.SourceObjId), to = ids.get(line.TargetObjId);
    if (!from || !to) continue;
    const label = line.RelationType ? '|"' + escapeLabel(line.RelationType) + '"|' : '';
    source.push('  ' + from + (line.LineType === 1 ? ' -->' : ' ---') + label + ' ' + to);
    if (/^#[\da-f]{6}$/i.test(line.Color)) source.push('  linkStyle ' + index + ' stroke:' + line.Color);
    index++;
  }
  return source.join('\n');
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { parse } from '@babel/parser';
import { oldRoot, functions, modules } from './test-support.mjs';
const source = fs.readFileSync(path.join(oldRoot,'WorkManagement.Timeline.js'),'utf8');
const names = ['ParseTimelineDateValue'];
// 定数も旧資源から読み、比較用の独自実装を持たない。
const constants = parse(source, { sourceType:'module' }).program.body.filter(node => node.type === 'VariableDeclaration' && node.declarations.some(item => item.id.name?.startsWith('TIMELINE_'))).map(node => source.slice(node.start,node.end)).join('\n');
const context = vm.createContext({});
vm.runInContext((constants || '') + '\n' + functions(source,names), context);
const { timeline } = await modules({timeline:'app/utils/timelineChart.ts'});
for (const text of ['', '不明','2000年','2000年2月','2000年2月29日','0001年1月1日','9999年12月31日']) for (const end of [false,true])
  assert.deepEqual(timeline.parseTimelineDateValue(text,end), JSON.parse(JSON.stringify(context.ParseTimelineDateValue(text,end))));

// 日付の解釈は従来どおり。配置は文字幅から独立した共通の時間軸で検証する。
const date = text => timeline.parseTimelineDateValue(text).Value;
const entry = {
  Key:'1', LabelText:'出来事', DateText:'2000年', StartValue:date('2000年'),
  EndValue:date('2001年'), HasPeriod:true,
};
const detail = { ...entry, Key:'detail:1', ParentKey:'1', StartValue:date('2000年06月') };
const other = { ...entry, Key:'2', EndValue:date('2002年') };
const chart = timeline.layoutTimeline([other,detail,entry], 'Month');
assert.deepEqual(chart.rows.map(row=>row.key), ['1','detail:1','2']);
assert.equal(chart.rows[0].hasChildren,true);
assert.equal(chart.rows[1].parent,'1');
assert.equal(chart.rows[0].cards[0].width * 2, chart.rows[2].cards[0].width);
assert.equal(chart.rows[1].cards[0].left, chart.tickWidth * 5);
assert.equal(chart.ticks(0,1000)[5].label,'2000年6月');
const short = { ...entry, EndValue:date('2000年01月02日') };
const width = item => timeline.layoutTimeline([item]).rows[0].cards[0].width;
assert.equal(width(short),width({...short,LabelText:'長いタイトル'.repeat(50)}));
assert.equal(timeline.layoutTimeline([entry]).ticks(0,500)[0].label,'2000年');
for (const [year,days] of [['2000',2],['1900',1],['0004',2]]) {
  const range = {...entry, StartValue:date(year+'0228'), EndValue:date(year+'0301')};
  const daily = timeline.layoutTimeline([range],'Day');
  assert.equal(daily.rows[0].cards[0].width, daily.tickWidth * days);
  assert.equal(daily.ticks(0,800)[days].label, Number(year)+'年3月1日');
}
const long = timeline.layoutTimeline([{...entry,EndValue:date('9999')}],'Day');
assert.ok(long.width < 14000000);
assert.ok(long.ticks(100000,1200).length < 15);
const bio = { ...entry, CharacterId:'a', CharacterName:'同名', HasPeriod:false, EndValue:entry.StartValue };
// 長いタイトルでも、最後の出来事より後の目盛りを生成しない。
for (const unit of ['Year','Month','Day']) {
  const single = timeline.layoutTimeline([{...bio, LabelText:'長文'.repeat(50)}],unit);
  assert.equal(single.ticks(0,1000).length,1);
  assert.equal(single.axisWidth,single.tickWidth);
  assert.ok(single.width > single.axisWidth);
}
assert.deepEqual(timeline.layoutTimeline([other]).ticks(0,1000).map(t=>t.label),['2000年','2001年','2002年']);
const people = timeline.layoutTimeline([bio,{...bio,Key:'2'},{...bio,Key:'3',CharacterId:'b'}]);
assert.equal(people.rows.length,2);
assert.equal(people.rows[0].cards.length,2);
assert.ok(people.rows[0].cards[1].top > people.rows[0].cards[0].top);
assert.equal(people.rows[0].cards[0].width,0);
assert.equal(timeline.layoutTimeline([]),null);
console.log('Timeline passed (legacy dates, lanes, hierarchy, year/month/day and leap days).');

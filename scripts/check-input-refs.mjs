import assert from 'node:assert/strict';
import { createRenderer, defineComponent, h, nextTick, reactive, ref } from 'vue';
import { modules } from './test-support.mjs';
const names = ['TextFieldComponent','SelectBoxComponent','TextAreaComponent','ButtonComponent','CheckBoxComponent','RadioButtonComponent','ToogleComponent','FieldFrame','EntryTableEditor','ImageListEditor','RelatedItemsEditor','WorkCreateDialog','ExportSettingsDialog','DialogSectionNavigation','TableComponent'];
const entries = Object.fromEntries(names.map(name=>[name,'app/components/'+name+'.vue']));
Object.assign(entries, { AffiliationEditor:'app/components/work/character/AffiliationEditor.vue', CommonInfo:'app/components/work/CommonInfo.vue', StoryCreation:'app/components/work/StoryCreation.vue', PlotCreation:'app/components/work/PlotCreation.vue', ExchangeSetting:'app/components/work/ExchangeSetting.vue', MoveSetting:'app/components/work/MoveSetting.vue',SerifSetting:'app/components/work/SerifSetting.vue', CharacterList:'app/components/work/character/CharacterList.vue', TimelineSetting:'app/components/work/TimelineSetting.vue', Wbs:'app/components/work/Wbs.vue', KeywordSearch:'app/components/work/KeywordSearch.vue', WorkPage:'app/pages/work/index.vue' });
Object.assign(entries, Object.fromEntries(['RelationMapList','RelationDiagram', 'RelationMasterSetting', 'DisplayOrderSetting', 'BiographyList', 'PowerSetting', 'CalendarSetting', 'RaceSetting', 'ClassSetting', 'OrganizationSetting', 'TeamSetting', 'StageSetting', 'BuildSetting', 'WeaponSetting', 'ItemSetting', 'ClueSetting', 'WorkMemoSetting', 'TermSetting', 'ReviewSetting', 'TagSetting', 'ChapterSetting'].map(name=>[name,'app/components/work/'+name+'.vue'])));
const {guards:dialogGuards,...testedComponents}=await modules({...entries,guards:'app/composables/useDiscardGuard.ts'},{stubLayout:true});
const components = {...testedComponents, ...await modules({UtilLayout:'app/layouts/UtilLayout.vue'})};
const states = new Map();
globalThis.useState = (key,initial) => { if(!states.has(key))states.set(key,ref(initial()));return states.get(key); };
const dialogs = { confirm:async()=>true,info:async()=>true,error:async()=>true,cancelAll(){} };
const auth = { user:ref({UserId:'user',IsAdmin:false}),identityVersion:ref(0),workAccessVersion:ref(0),notice:ref(null),checkSession:async()=>true };
globalThis.useAuthSession=()=>auth;
globalThis.usePageDialogs=()=>dialogs;
globalThis.useRuntimeConfig=()=>({public:{apiBase:'/Back/Api'}});
globalThis.definePageMeta=()=>{};globalThis.useHead=()=>{};
globalThis.useNuxtApp=()=>({$authSession:auth,runWithContext:fn=>fn()});
const route=reactive({query:{}});globalThis.useRoute=()=>route;
globalThis.navigateTo=async target=>Object.assign(route,{query:target.query||{}});
const classes=new Set();
globalThis.document={body:{classList:{contains:name=>classes.has(name),toggle:(name,on)=>on?classes.add(name):classes.delete(name),remove:(...names)=>names.forEach(name=>classes.delete(name))}}};
globalThis.window={addEventListener(){},removeEventListener(){},scrollTo(){}};
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.HTMLElement=class {};
function node(tag,text=''){return {tag,text,props:{},children:[],parent:null,style:{},focus(){},setAttribute(){},getBoundingClientRect:()=>({left:0,top:0,width:100,height:80})};}
const renderer=createRenderer({
  createElement:tag=>node(tag),createText:text=>node('#text',text),createComment:text=>node('#comment',text),
  setText:(el,text)=>el.text=text,setElementText:(el,text)=>{el.text=text;el.children=[];},patchProp:(el,key,prev,next)=>el.props[key]=next,
  insert(el,parent,anchor){if(el.parent)el.parent.children.splice(el.parent.children.indexOf(el),1);const index=anchor?parent.children.indexOf(anchor):-1;parent.children.splice(index<0?parent.children.length:index,0,el);el.parent=parent;},
  remove(el){if(el.parent)el.parent.children.splice(el.parent.children.indexOf(el),1);el.parent=null;},parentNode:el=>el.parent,nextSibling:el=>el.parent?.children[el.parent.children.indexOf(el)+1]||null,
  insertStaticContent(text,parent){const el=node('#static',text);el.parent=parent;parent.children.push(el);return [el,el];}
});
const Empty=defineComponent({setup:()=>()=>null});
const Dialog=defineComponent({
  props:{modelValue:Boolean,guardChanges:Boolean,dirty:Boolean},
  setup(props,ctx){
    dialogGuards.useDiscardGuard(()=>props.dirty,()=>props.modelValue && props.guardChanges);
    return ()=>props.modelValue?h('dialog',[ctx.slots.default?.(),ctx.slots['body-actions']?.(),ctx.slots.actions?.()]):null;
  }
});
const Table=defineComponent({name:'TableComponent',props:['rows','columns','rowKey','pageSize'],setup:(props,ctx)=>()=>h('table',props.rows?.flatMap(row=>Object.entries(ctx.slots).filter(([name])=>name.startsWith('cell-')).map(([name,slot])=>slot({row,value:row[name.slice(5)]}))))});
function mount(name,props={},events={}) {
  const state=reactive(props);const host=node('host');let root;
  const app=renderer.createApp(defineComponent({setup:()=>()=>h(components[name],{...state,...events})}));
  for(const [key,value] of Object.entries(components))if(key!=='TableComponent')app.component(key,value);
  for(const key of ['DatePickerDialog','InfoIconComponent','ImageDialog','WorkContentHeader','TimelineChart','HierarchyBranch','SettingsDialog','NotificationDialog','PageDialogHost','AnchoredDropdown'])app.component(key,Empty);
  app.component('BaseDialog',Dialog);app.component('TableComponent',Table);
  app.config.warnHandler=message=>{throw Error(message);};
  app.provide(dialogGuards.discardConfirmKey, props.dialogs?.confirm ?? dialogs.confirm);
  root=app.mount(host);
  function all(){const list=[];function visit(v){if(!v)return;if(v.component){list.push(v.component);visit(v.component.subTree);}else if(Array.isArray(v.children))v.children.forEach(visit);}visit(app._instance.subTree);return list;}
  function find(name,predicate=()=>true){const value=all().find(item=>(item.type.__name===name||item.type.name===name)&&predicate(item.props));assert.ok(value,'部品: '+name);return value;}
  function nodes(el=host){return [el,...el.children.flatMap(child=>nodes(child))];}
  return {state,all,find,nodes,field:label=>find('TextFieldComponent',props=>props.label===label),buttons:variant=>all().filter(item=>item.type.__name==='ButtonComponent'&&item.props.variant===variant),close:()=>app.unmount()};
}
async function settle(){for(let i=0;i<30;i++){await Promise.resolve();await nextTick();}}
const set=(instance,value)=>instance.exposed.setValue(value);
const get=instance=>instance.exposed.getValue();
async function click(instance){assert.ok(instance,'ボタン');instance.emit('click',{stopPropagation(){},preventDefault(){}});await settle();}
const ok=Data=>({Success:true,Data});
function requestFor(extra,writes=[]) {return async(url,method,payload)=>{
  if(url==='/GetWorkInfo.php')return ok({WorkId:'work',WorkTitle:'作品',Genre:3,UpdateDate:'work-v1',SettingDate:''});
  if(url==='/GetUserPermission.php')return ok({IsCreator:true});
  if(Object.hasOwn(extra,url))return ok(extra[url]);
  writes.push({url,payload});return ok({});
};}

// ダイアログとサイドバーで同じ未保存判定を使用し、変更を元に戻せば確認は不要。
{
  const { guards, fields, pages, Button } = await modules({
    guards:'app/composables/useDiscardGuard.ts', fields:'app/composables/useFieldValue.ts',
    pages:'app/composables/usePageDialogs.ts', Button:'app/components/ButtonComponent.vue'
  });
  let nav,field,page,actions=0;
  const action=()=>{actions++;};
  const Input=defineComponent({setup(){
    field=fields.useFieldValue('');
    return ()=>h(Button,{variant:'CloseButton',onClick:action});
  }});
  const Editor=defineComponent({setup(){guards.useDiscardGuard();return ()=>h(Input);}});
  const Layout=defineComponent({setup(){nav=guards.useNavigationGuard();return ()=>h(Editor);}});
  const app=renderer.createApp(defineComponent({setup(){
    page=pages.usePageDialogs();return ()=>h(Layout);
  }}));
  const host=node('host');
  app.mount(host);
  const close=()=>host.children[0].props.onClick({preventDefault(){},stopPropagation(){}});
  field.setValue('元の値');close();assert.equal(actions,1);
  field.updateValue('変更');close();close();
  assert.equal(page.current.value.kind,'confirm');assert.equal(actions,1);
  page.finish(false);await new Promise(resolve=>setTimeout(resolve,220));
  assert.equal(actions,1);assert.equal(field.getValue(),'変更');assert.equal(page.current.value,null);
  field.updateValue('元の値');close();assert.equal(actions,2);
  field.setValue('');field.updateValue('新規');
  const navigation=nav.run(action);assert.equal(page.current.value.kind,'confirm');
  page.finish(true);await navigation;assert.equal(actions,3);
  close();page.finish(true);await new Promise(resolve=>setTimeout(resolve,220));
  assert.equal(actions,4);
  field.setValue('新規');await nav.run(action);assert.equal(actions,5);
  app.unmount();
}
{
  // 実元号の選択を解除しても転記した元号名と開始年は未保存。取消時は入力を保つ。
  let asked=0;
  const view=mount('CalendarSetting',{
    request:requestFor({'/GetCalendarList.php':{CalendarList:[]},'/GetEraMasterOptions.php':[{EraMasterId:1,EraName:'令和',StartYear:'2019'}]}),
    dialogs:{...dialogs,confirm:async()=>{asked++;return false;}},isAdmin:false
  });
  await settle();await click(view.buttons('SuccessButton')[0]);
  const toggle=async checked=>{
    view.nodes().find(n=>n.props.role==='switch').props.onChange({target:{checked}});
    await settle();
  };
  await toggle(true);
  view.nodes().find(n=>n.tag==='select').props.onChange({target:{selectedIndex:1}});
  await settle();await toggle(false);
  for(const variant of ['ClearButton','CloseButton']){
    view.buttons(variant)[0].subTree.props.onClick({preventDefault(){},stopPropagation(){}});
    await settle();
    assert.equal(get(view.field('元号名')),'令和');
    assert.equal(get(view.field('開始年')),'2019');
  }
  assert.equal(asked,2);
  view.close();
}
{
  const writes=[];
  const request=requestFor({'/GetBiographyList.php':[], '/GetCharacterList.php':[{CharaId:'a',CharaName:'人物',BirthDate:'2000年'}]},writes);
  const view=mount('BiographyList',{request,dialogs,isAdmin:false});await settle();
  await click(view.buttons('SuccessButton')[0]);
  const table=()=>view.find('TableComponent',p=>p.rowKey==='BiographyId');
  assert.equal(table().props.rows.length,0);
  for(const year of [2000,2005]){
    await click(view.buttons('SecondaryButton').at(-1));
    const character=view.find('SelectBoxComponent',p=>p.label==='キャラクター');
    set(character,'a');character.emit('value-change');
    const date=view.field('年月日');set(date,year+'年');date.emit('value-change');await settle();
    assert.equal(get(view.field('年齢')),String(year-2000));
    set(view.field('内容'),'行'+year);
    await click(view.buttons('SaveButton').at(-1));
  }
  assert.equal(table().props.rows.length,2);
  await click(view.buttons('PrimaryButton ButtonSmall')[0]);
  assert.equal(get(view.field('内容')),'行2000');
  set(view.field('内容'),'変更');await click(view.buttons('SaveButton').at(-1));
  assert.equal(writes.length,0);
  await click(view.buttons('SaveButton')[0]);
  assert.equal(writes.length,1);assert.equal(writes[0].url,'/SaveBiography.php');
  assert.deepEqual(writes[0].payload.Rows.map(row=>row.Content),['変更','行2005']);view.close();
}
{
  const request=requestFor({'/GetChapterList.php':{ChapterList:[{ChapterId:1,IndexNum:7},{ChapterId:2,IndexNum:2}],TimelineList:[],CharacterList:[]}});
  const view=mount('ChapterSetting',{request,dialogs,isAdmin:false});await settle();
  await click(view.buttons('SuccessButton')[0]);
  assert.equal(get(view.field('並び順')),'8');
  assert.ok(!view.nodes().some(el=>el.props.draggable));view.close();
}
{
  const biography=[1,1,2].map((id,i)=>({CharaId:id,CharaName:'人物'+id,BiographyId:i+1,Content:'経歴'+i,UpdateDate:'v1'}));
  const view=mount('BiographyList',{request:requestFor({'/GetBiographyList.php':biography,'/GetCharacterList.php':[]}),dialogs,isAdmin:false});
  await settle();assert.equal(view.find('TableComponent',p=>p.rowKey==='CharaId').props.rows.length,2);
  await click(view.buttons('PrimaryButton ButtonSmall')[0]);
  assert.deepEqual(view.find('TableComponent',p=>p.rowKey==='BiographyId').props.rows.map(r=>r.BiographyId),[1,2]);
  view.close();
}

// 作品作成と共通情報は、利用者が選んだジャンルを公開ref経由で送信する。
{
  let payload;const view=mount('WorkCreateDialog',{modelValue:false},{onCreate:value=>payload=value});
  view.state.modelValue=true;await settle();
  set(view.field('作品名'),'新しい作品');set(view.find('SelectBoxComponent'),7);
  await click(view.buttons('SaveButton')[0]);assert.deepEqual(payload,{WorkTitle:'新しい作品',Genre:7});view.close();
}
{
  const writes=[];const request=requestFor({},writes);let failed=true;
  const view=mount('CommonInfo',{request:async(...args)=>args[0]==='/UpdateWorkInfo.php'&&failed?(writes.push({url:args[0],payload:args[2]}),{Success:false,Message:'競合'}):request(...args),dialogs,isAdmin:false});
  await settle();assert.equal(view.all().filter(item=>item.type.__name==='SelectBoxComponent'&&item.props.label==='ジャンル').length,1);
  const genre=view.find('SelectBoxComponent',props=>props.label==='ジャンル');assert.equal(get(genre),3);assert.ok(genre.props.options.length>1);set(genre,7);
  set(view.field('作品名'),'更新作品');view.nodes().find(el=>el.tag==='form').props.onSubmit({preventDefault(){}});await settle();
  assert.equal(writes[0].payload.Genre,7);assert.equal(writes[0].payload.UpdateDate,'work-v1');assert.equal(get(view.field('作品名')),'更新作品');assert.equal(get(genre),7);
  failed=false;view.close();
}

// タグマスタへの移動は未保存入力を退避し、戻ったときに最新マスタで復元する。
{
  let tagName='旧タグ';const navigation=[];
  const request=async url=>{
    if(url==='/GetWorkInfo.php')return ok({WorkId:'tag-work',WorkTitle:'作品',SettingDate:'',UpdateDate:'work-v1'});
    if(url==='/GetUserPermission.php')return ok({IsCreator:true});
    if(url==='/GetCharacterList.php')return ok([]);
    const match=url.match(/^\/Get(.+)List.php$/);assert.ok(match,url);
    return ok({[match[1]+'List']:match[1]==='Tag'?[{TagId:'tag1',TagName:tagName,TagColor:'#123456'}]:[]});
  };
  let view=mount('CharacterList',{request,dialogs,isAdmin:false},{onNavigate:menu=>navigation.push(menu)});await settle();await click(view.buttons('SuccessButton')[0]);
  set(view.field('キャラ名'),'未保存キャラ');set(view.find('EntryTableEditor',p=>p.definition.key==='Likes'),[{Content:'読書',Reason:'落ち着く'}]);
  set(view.find('ImageListEditor'),[{Path:'saved.png',Data:null,Size:0,Caption:'保持'}]);set(view.find('TagEditor'),[{TagId:'tag1',TagName:tagName,TagColor:'#123456'}]);
  view.find('TagEditor').emit('manage');await settle();assert.deepEqual(navigation,['MenuTag']);view.close();
  tagName='新タグ';view=mount('CharacterList',{request,dialogs,isAdmin:false});await settle();
  assert.equal(get(view.field('キャラ名')),'未保存キャラ');assert.equal(get(view.find('TagEditor'))[0].TagName,'新タグ');assert.equal(get(view.find('ImageListEditor'))[0].Caption,'保持');
  assert.equal(get(view.find('EntryTableEditor',p=>p.definition.key==='Likes'))[0].Reason,'落ち着く');assert.equal(states.get('CharacterTagReturn').value,null);view.close();
}

// ページから対象IDを伝え、同一メニューの別行への移動でも対象行を開き直す。
{
  auth.request=requestFor({'/GetTermList.php':{TermList:[{TermId:9,TermName:'一件目',Description:'説明',UpdateDate:'v1'},{TermId:10,TermName:'二件目',UpdateDate:'v2'}]},'/GetNotificationSummary.php':{TotalCnt:0}});
  route.query={menu:'MenuTerm',row:'9',parent:'5'};const view=mount('WorkPage');await settle();assert.equal(get(view.field('用語名')),'一件目');
  const first=view.find('TermSetting');assert.equal(first.props.targetParentId,'5');
  route.query={menu:'MenuTerm',row:'10'};await settle();assert.equal(get(view.field('用語名')),'二件目');assert.notEqual(view.find('TermSetting'),first);view.close();
}

// 年表詳細の反映・削除はローカルだけを変更し、本体保存で一括送信する。
{
  const writes=[];
  const request=requestFor({'/GetTimelineList.php':{TimelineList:[{TimeId:1,Title:'親',EventDate:'2000年',EndDate:'2001年',Content:'親内容',UpdateDate:'parent-v1'}],CalendarList:[]},'/GetTimelineEventList.php':{TimelineEventList:[{TimeEventId:2,TimeId:1,Title:'詳細',StartDate:'2000年',Content:'詳細内容',UpdateDate:'child-v1',CharaInfo:[],StageInfo:[],BuildInfo:[]}],CharacterList:[],StageList:[],BuildList:[]}},writes);
  const view=mount('TimelineSetting',{request,dialogs,isAdmin:false});await settle();await click(view.buttons('PrimaryButton ButtonSmall')[0]);
  const table=()=>view.find('TableComponent',p=>p.rowKey==='localKey');assert.equal(table().props.pageSize,5);assert.equal(table().props.rows.length,1);
  await click(view.buttons('PrimaryButton ButtonSmall').at(-1));set(view.all().filter(i=>i.type.__name==='TextFieldComponent'&&i.props.label==='内容').at(-1),'詳細変更');
  await click(view.buttons('SaveButton').at(-1));assert.equal(writes.length,0);assert.equal(table().props.rows[0].Content,'詳細変更');
  await click(view.buttons('SaveButton')[0]);assert.equal(writes.length,1);assert.equal(writes[0].url,'/SaveTimeline.php');assert.equal(writes[0].payload.Details[0].Content,'詳細変更');assert.deepEqual(writes[0].payload.DetailsSnapshot,[{TimeEventId:2,UpdateDate:'child-v1'}]);view.close();
}
// 編集権限の有無で非表示になる操作と、参照時も残る操作を区別する。
for (const [isAdmin, IsCreator] of [[true,false],[false,true],[false,false]]) {
  const editable = isAdmin || IsCreator;
  const read = requestFor({
    '/GetSearchScreens.php': [{ MenuId:'MenuTerm', ScreenName:'作中用語' }],
    '/RelationMaster.php?WorkId=work': [{ RelationMasterId:1, Basic:false }],
    '/GetStoryList.php': { StoryList:[{StoryId:1}], StoryRowList:[] },
    '/GetPlotList.php': { PlotList:[{PlotId:1}], PlotRowList:[] }
  });
  const request = async url => url === '/GetUserPermission.php' ? ok({IsCreator}) : read(url);
  const props = { request, dialogs, isAdmin };
  const search = mount('KeywordSearch', props);
  await settle();
  const toggles = search.all().filter(c => c.type.__name === 'ToogleComponent');
  assert.ok(toggles.some(c => c.props.label === '大文字小文字を区別する'));
  const mode = toggles.find(c => c.props.label === '置換モード');
  assert.equal(!!mode, editable);
  assert.equal(search.buttons('DangerButton').length, 0);
  if (mode) {
    set(mode,true);
    mode.emit('value-change');
    await settle();
    assert.equal(search.buttons('DangerButton').length, 1);
    assert.equal(search.buttons('PrimaryButton').length, 0);
  }
  search.close();
  const master = mount('RelationMasterSetting', props);
  await settle();
  assert.equal(master.buttons('SuccessButton').length, Number(editable));
  assert.equal(master.find('TableComponent').props.columns.some(c => c.key === 'Detail'), editable);
  master.close();
  for (const name of ['StoryCreation','PlotCreation']) {
    const view = mount(name, props);
    await settle();
    assert.equal(view.buttons('PrimaryButton ButtonSmall').length, 1, name + ' 詳細');
    assert.equal(view.buttons('SecondaryButton ButtonSmall').length, Number(editable), name + ' コピー');
    view.close();
  }
}
// 前回修正した検索アコーディオンと担当者ラベルも統合後のソースで確認する。
{
  const request=requestFor({'/GetSearchScreens.php':[{MenuId:'MenuTerm',ScreenName:'作中用語'}]});
  const view=mount('KeywordSearch',{request,dialogs,isAdmin:false});await settle();
  const header=()=>view.nodes().find(el=>el.props.class==='AccordionHeader');
  assert.equal(header().tag,'div');assert.equal(header().props['aria-expanded'],true);
  header().props.onClick();await settle();assert.equal(header().props['aria-expanded'],false);
  for(const handler of [header().props.onKeydown].flat())handler({key:'Enter',preventDefault(){}});
  await settle();assert.equal(header().props['aria-expanded'],true);view.close();
}
{
  const folder={WbsId:1,WbsName:'制作',StartDate:'2026-01-01',EndDate:'2026-12-31',UpdateDate:'folder-v1'};
  const task={TaskId:2,TaskName:'執筆',StartDate:'2026-01-01',EndDate:'2026-02-01',Progress:10,AssigneeIds:['user'],UpdateDate:'task-v1'};
  const view=mount('Wbs',{request:requestFor({'/GetWbsTaskList.php':{WbsList:[folder],SelectedWbs:folder,TaskList:[task],AssigneeList:[{UserId:'user'}],ParentList:[],CanEdit:true,LoginUserId:'user'}}),dialogs,isAdmin:false});
  await settle();view.find('TableComponent',p=>p.rowKey==='TaskId').emit('row-click',task);await settle();
  assert.equal(view.all().filter(item=>item.type.__name==='FieldFrame'&&item.props.label==='担当者').length,1);
  assert.equal(view.find('RelatedItemsEditor',props=>props.label==='担当者').props.required,true);view.close();
}
// 行は子ダイアログで入力し、旧カードへ反映。番号指定・ドラッグも保存前のローカル操作。
for(const [kind,label] of [['Story','ストーリー'],['Plot','プロット'],['Exchange','掛け合い']]) {
  const writes=[];const parent={[kind+'Id']:1,[kind+'Name']:'登録済み',Description:'概要',ProductionType:1,UpdateDate:'parent-v1'};
  const child={[kind+'RowId']:2,Content:'保存済みの行',StructureType:1,UpdateDate:'child-v1'};
  const api=requestFor({});let fail=false;
  const request=async(url,method,payload)=>{
    if(url.startsWith('/Get'+kind+'List.php'))return ok({PlotList:[],[kind+'List']:[parent],['Selected'+kind]:url.includes('?')?parent:null,[kind+'RowList']:url.includes('?')?[child]:[],CharacterList:[],SerifList:[]});
    if(url.startsWith('/Save')){writes.push({url,payload});return fail?{Success:false,Message:'競合'}:ok({[kind+'Id']:1,UpdateDate:'parent-v1'});}
    return api(url,method,payload);
  };
  let allowDrop=false;
  const rowDialogs={...dialogs,confirm:async message=>!message.includes('並び順を変更') || allowDrop};
  const view=mount(kind==='Exchange'?'ExchangeSetting':kind+'Creation',{request,dialogs:rowDialogs,isAdmin:false});await settle();
  const metadata=view.find('TableComponent').props.columns.filter(column=>column.meta);
  assert.deepEqual(metadata.map(column=>column.key),['RegistDate','RowUpdateDate','RegistUser','RowUpdateUser']);
  const preview=mount('TableComponent',{columns:metadata,rows:[{id:1,RegistUser:'作成者',RowUpdateUser:'行更新者',UpdateUser:'親更新者'}]});
  await settle();
  assert.equal(preview.nodes().filter(el=>el.tag==='th').length,4);
  preview.state.hideMeta=true;await settle();
  assert.equal(preview.nodes().filter(el=>el.tag==='th').length,0);
  preview.close();
  const cards=()=>view.nodes().filter(el=>el.tag==='div'&&String(el.props.class).split(/\s+/).includes('StoryItem'));
  const text=el=>el.text+el.children.map(text).join('');
  const editCard=async(index)=>{cards()[index].props.onClick();await settle();};
  const commit=()=>click(view.buttons('SaveButton').at(-1));
  const add=()=>click(view.buttons('PrimaryButton').at(-1) || view.buttons('PrimaryButton ButtonSmall').at(-1));
  if(kind!=='Exchange')assert.ok(!view.find('TableComponent').props.columns.some(column=>column.key==='Description'));
  await click(view.buttons('SuccessButton')[0]);set(view.field(label+'名'),'新規'+label);
  assert.equal(cards().length,0);await add();assert.equal(cards().length,0,'追加時点では一覧を変更しない');
  if(kind==='Plot'){const structure=view.find('SelectBoxComponent',p=>p.label==='起承転結');set(structure,'1');structure.emit('value-change');await settle();}
  else {const action=view.find('ToogleComponent',p=>p.label==='動詞を入力する');assert.equal(get(action),false);set(action,true);action.emit('value-change');await settle();}
  set(view.find('TextAreaComponent',p=>p.label==='内容'),'最初の行');set(view.field('並び順'),'1');await commit();assert.equal(cards().length,1);
  assert.deepEqual(view.nodes().filter(el=>el.tag==='h3'&&el.props.class==='FormSectionTitle').map(text),['基本',label+'行'],'行ごとの見出しをパンくずに入れない');
  await add();if(kind==='Plot'){const structure=view.find('SelectBoxComponent',p=>p.label==='起承転結');set(structure,'1');structure.emit('value-change');await settle();}
  set(view.find('TextAreaComponent',p=>p.label==='内容'),'二番目の行');set(view.field('並び順'),'2');await commit();assert.equal(cards().length,2);
  const handle=view.nodes(cards()[0]).find(el=>el.tag==='button'&&el.props.class==='StoryDragHandle');
  handle.props.onDragstart({dataTransfer:{setData(){}},preventDefault(){}});await settle();cards()[1].props.onDrop({preventDefault(){}});await settle();
  if(kind!=='Exchange'){
    assert.ok(text(cards()[0]).includes('最初の行'),'確認を取り消すと順序を維持');
    allowDrop=true;
    handle.props.onDragstart({dataTransfer:{setData(){}},preventDefault(){}});await settle();
    cards()[1].props.onDrop({preventDefault(){}});await settle();
  }
  assert.ok(text(cards()[0]).includes('二番目の行'),'ドラッグで順序を変更');
  await editCard(1);set(view.field('並び順'),'1');await commit();assert.ok(text(cards()[0]).includes('最初の行'),'番号で順序を変更');
  await editCard(0);set(view.find('TextAreaComponent',p=>p.label==='内容'),'破棄する編集');await click(view.buttons('CloseButton').at(-1));assert.ok(text(cards()[0]).includes('最初の行'),'閉じた編集は反映しない');
  assert.equal(writes.length,0,'保存前にDBへ書き込まない');
  fail=true;await click(view.buttons('SaveButton')[0]);assert.equal(writes[0].payload.Mode,'bundle');assert.equal(writes[0].payload.Rows.length,2);assert.deepEqual(writes[0].payload.RowsSnapshot,[]);
  if(kind!=='Plot')assert.equal(writes[0].payload.Rows[0].ActionLine,true);
  assert.equal(new Set(writes[0].payload.Rows.map(row=>row.localKey)).size,2,'既存行を編集した後もキーを重複させない');
  assert.equal(get(view.field(label+'名')),'新規'+label,'保存失敗時は入力を保持');
  fail=false;await click(view.buttons('SaveButton')[0]);
  assert.equal(get(view.field(label+'名')), '登録済み', '保存後も同じダイアログで採番済みデータを編集できる');
  await editCard(0);
  if(kind!=='Plot') {
    assert.deepEqual(view.nodes().filter(el=>el.tag==='h3' && el.props.class==='FormSectionTitle').map(el=>el.text).slice(-3),['基本','発言者','内容']);
    assert.ok(view.find('ToogleComponent',p=>p.label==='モノローグ'));
    set(view.find('ToogleComponent',p=>p.label==='回想内のセリフとして扱う'),true);
  }
  set(view.find('TextAreaComponent',p=>p.label==='内容'),'行変更');await commit();await click(view.buttons('SaveButton')[0]);
  if(kind!=='Plot')assert.equal(writes.at(-1).payload.Rows[0].Flashback,true);
  assert.equal(writes.at(-1).payload[kind+'Id'],1);
  assert.equal(writes.at(-1).payload.UpdateDate,'parent-v1');assert.equal(writes.at(-1).payload.Rows[0].UpdateDate,'child-v1');assert.deepEqual(writes.at(-1).payload.RowsSnapshot,[{[kind+'RowId']:2,UpdateDate:'child-v1'}]);view.close();
  const searchView=mount(kind==='Exchange'?'ExchangeSetting':kind+'Creation',{request,dialogs,isAdmin:false,targetId:'2',targetParentId:'1'});await settle();await settle();assert.equal(get(searchView.find('TextAreaComponent',p=>p.label==='内容')),'保存済みの行');searchView.close();
}
// 所属履歴は親の保存まで仮登録とし、最新行だけを一覧フィルタへ供給する。
{
 const masters={Organization:[{OrgId:1,OrgName:'旧組織',FoundedDate:'2000年'},{OrgId:2,OrgName:'新組織',FoundedDate:'2010年'}],Team:[],Class:[]};
 const view=mount('AffiliationEditor',{masters,readonly:false,dialogs});await settle();
 const editor=view.find('AffiliationEditor');
 const add=view.buttons('PrimaryButton ButtonSmall')[0];await click(add);
 const org=view.find('SelectBoxComponent',p=>p.label==='組織');set(org,'1');org.emit('value-change');await settle();
 assert.equal(view.field('加入年月日').props.required,false);
 set(view.field('加入年月日'),'1999年');view.field('加入年月日').emit('value-change');await settle();
 assert.ok(view.nodes().some(el=>el.tag==='p' && String(el.props.class).includes('AffiliationWarning')));
 set(view.field('脱退年月日'),'2005年');set(view.find('TextAreaComponent',p=>p.label==='備考'),'旧所属の備考');
 await click(view.buttons('SaveButton')[0]);assert.equal(get(editor)[0].Note,'旧所属の備考');
 await click(add);set(view.find('SelectBoxComponent',p=>p.label==='組織'),'2');set(view.field('加入年月日'),'2020年');
 await click(view.buttons('CloseButton')[0]);assert.equal(get(editor).length,1);
 await click(add);set(view.find('SelectBoxComponent',p=>p.label==='組織'),'2');set(view.field('加入年月日'),'2020年');
 await click(view.buttons('SaveButton')[0]);assert.deepEqual(get(editor).map(row=>row.OrgId),['2','1']);
 const saved=get(editor);view.close();
 const readonly=mount('AffiliationEditor',{masters,readonly:true,dialogs});await settle();set(readonly.find('AffiliationEditor'),saved);await settle();
 readonly.find('TableComponent').emit('row-click',{_index:0});await settle();assert.equal(readonly.find('SelectBoxComponent',p=>p.label==='組織').props.readonly,true);assert.equal(readonly.buttons('SaveButton').length,0);readonly.close();
 const row={CharaId:'affiliation-character',WorkId:'work',CharaName:'所属のあるキャラ',UpdateDate:'v1',Affiliations:JSON.stringify({Affiliations:saved}),OrgName:'新組織'};
 const writes=[];const request=async(url,method,payload)=>{
  if(url==='/GetWorkInfo.php')return ok({WorkId:'work',WorkTitle:'作品',SettingDate:'',UpdateDate:'work-v1'});
  if(url==='/GetUserPermission.php')return ok({IsCreator:true});
  if(url==='/GetCharacterList.php')return ok([row]);
  const match=url.match(/^\/Get(.+)List.php$/);if(match)return ok({[match[1]+'List']:masters[match[1]]||[]});
  writes.push({url,payload});return ok({});
 };
 const parent=mount('CharacterList',{request,dialogs,isAdmin:false});await settle();
 const table=parent.find('TableComponent',p=>p.rowKey==='CharaId');const column=table.props.columns.find(column=>column.key==='OrgName');
 assert.equal(column.label,'所属');assert.equal(column.format(row.OrgName,row),'新組織');
 await click(parent.buttons('PrimaryButton ButtonSmall')[0]);
 assert.equal(get(parent.find('AffiliationEditor')).length,2);
 const migrated=get(parent.find('AffiliationEditor')).map((row,i)=>({...row,JoinedDate:i===0?'':row.JoinedDate}));
 set(parent.find('AffiliationEditor'),migrated);
 await click(parent.buttons('SaveButton')[0]);assert.equal(writes.length,1);assert.equal(JSON.parse(writes[0].payload.Affiliations).Affiliations[0].JoinedDate,'');
 await click(parent.buttons('SaveButton')[0]);assert.equal(writes[0].url,'/SaveCharacter.php');assert.equal(JSON.parse(writes[0].payload.Affiliations).Affiliations.length,2);assert.equal(writes[0].payload.UpdateDate,'v1');parent.close();
}
// 保存後の連続更新では保存済みID・更新日時を使い、削除後はダイアログを閉じる。
for (const [screen,kind,id,label] of [
 ['PowerSetting','Power','PowerId','能力名'],['CalendarSetting','Calendar','CaleId','元号名'],
 ['RaceSetting','Race','RaceId','種族名'],['ClassSetting','Class','ClassId','階級名'],
 ['OrganizationSetting','Organization','OrgId','組織名'],['TeamSetting','Team','TeamId','チーム名'],
 ['StageSetting','Stage','StageId','舞台名'],['BuildSetting','Build','BuildId','建物名'],
 ['WeaponSetting','Weapon','WeaponId','武器名'],['ItemSetting','Item','ItemId','道具名'],
 ['ClueSetting','Clue','ClueId','タイトル'],['WorkMemoSetting','WorkMemo','MemoId','タイトル'],
 ['TermSetting','Term','TermId','用語名'],['ReviewSetting','Review','ReviewId','レビュー内容'],
 ['TagSetting','Tag','TagId','タグ名'],['ChapterSetting','Chapter','ChapterId','チャプター名']
]) {
 let stored=[];const writes=[];const problems=[];
 const testDialogs={...dialogs,error:async(...args)=>problems.push(args)};
 const base=requestFor({});
 const request=async(url,method,payload)=>{
  if(url.startsWith('/Get'+kind+'List.php'))return ok({MemoList:kind==='WorkMemo'?stored:[],OrganizationList:[],CharacterList:[],CharaList:[],TeamList:[],StageList:[],BuildList:[],PowerList:kind==='Power'?stored:[],TimelineList:[],CalendarList:kind==='Calendar'?stored:[],RaceList:kind==='Race'?stored:[],ParentList:[],TagList:kind==='Tag'?stored:[],[kind+'List']:stored});
  if(url==='/GetEraMasterOptions.php')return ok([]);
  if(url==='/Save'+kind+'.php'){
   writes.push({...payload});stored=[{...payload,[id]:1,UpdateDate:'saved-'+writes.length,RegistUser:'user'}];
   return ok({[id]:1,UpdateDate:stored[0].UpdateDate});
  }
  if(url==='/Delete'+kind+'.php'){stored=[];return ok({});}
  return base(url,method,payload);
 };
 const view=mount(screen,{request,dialogs:testDialogs,isAdmin:screen==='ReviewSetting'});await settle();
 assert.ok(view.buttons('SuccessButton')[0],screen+' 追加 '+JSON.stringify(problems));
 await click(view.buttons('SuccessButton')[0]);
 const nameField=view.all().find(item=>item.type.__name==='TextFieldComponent'&&item.props.label===label);
 assert.ok(nameField,screen+' name '+label);set(nameField,'保存した名称');
 if(screen==='ChapterSetting')assert.equal(get(view.field('並び順')),'1');
 if(screen==='ReviewSetting')set(view.find('SelectBoxComponent',p=>p.label==='評価'),'1');
 if(screen==='CalendarSetting'){assert.ok(view.find('ToogleComponent',p=>p.label==='実元号を使用'));set(view.field('開始年'),'2000年');set(view.field('終了年'),'2001年');}
 await click(view.buttons('SaveButton')[0]);assert.equal(writes.length,1,screen+' first save '+JSON.stringify(problems));
 assert.ok(view.buttons('SaveButton').length,screen+' 保存後も表示');
 await click(view.buttons('SaveButton')[0]);assert.equal(writes.length,2,screen+' second save '+JSON.stringify(problems));
 assert.equal(writes[1][id],1,screen+' saved ID');assert.equal(writes[1].UpdateDate,'saved-1',screen+' saved version');
 if(screen==='CalendarSetting'){assert.equal(writes[0].StartYear,2000);assert.equal(writes[0].EndYear,2001);}
 await click(view.buttons('DeleteButton')[0]);assert.equal(view.buttons('SaveButton').length,0,screen+' 削除後は閉じる');
 view.close();
}
// マスタセリフにも独白区分を保存し、次に開いたときに復元する。
{
 const writes=[];const row={SerifId:1,Content:'セリフ',Monologue:true,UpdateDate:'serif-v1'};
 const view=mount('SerifSetting',{request:requestFor({'/GetSerifList.php':{SerifList:[row],CharacterList:[]}},writes),dialogs,isAdmin:false});await settle();await click(view.buttons('PrimaryButton ButtonSmall')[0]);
 assert.deepEqual(view.nodes().filter(el=>el.tag==="section" && el.props.class==="FormSection").map(el=>el.props["aria-label"]),["基本","発言者","内容"]);
 set(view.find('CheckBoxComponent',p=>p.label==='回想内のセリフとして扱う'),true);
 const monologue=view.find('CheckBoxComponent',p=>p.label==='モノローグ');assert.equal(get(monologue),true);set(monologue,false);await click(view.buttons('SaveButton')[0]);assert.equal(writes[0].payload.Flashback,true);assert.equal(writes[0].payload.Monologue,false);assert.equal(writes[0].payload.UpdateDate,'serif-v1');view.close();
}
// リサイズした幅は見出しと本文セルの両方へ反映する。本文に200pxの上限を持たせない。
{
 const view=mount('TableComponent',{rows:[{id:1,UpdateDate:'2026年11月15日（日）12時00分00秒'}],columns:[{key:'UpdateDate',label:'更新年月日',width:310,minWidth:110}]});await settle();
 const th=view.nodes().find(el=>el.tag==='th'),td=view.nodes().find(el=>el.tag==='td');assert.equal(th.props.style.width,'310px');assert.equal(td.props.style.width,'310px');
 const resizer=view.nodes().find(el=>String(el.props.class).includes('ColumnResizer'));
 const events={};const handle={parentElement:{getBoundingClientRect:()=>({width:310})},setPointerCapture(){},classList:{add(){},remove(){}},addEventListener:(key,handler)=>events[key]=handler,removeEventListener(){}};
 resizer.props.onPointerdown({currentTarget:handle,clientX:0,pointerId:1,stopPropagation(){},preventDefault(){}});events.pointermove({clientX:200});await settle();assert.equal(th.props.style.width,'510px');assert.equal(td.props.style.width,'510px');events.pointermove({clientX:-1000});await settle();assert.equal(th.props.style.width,'110px');assert.equal(td.props.style.width,'110px');view.close();
}
// 見出し文字と両方のアイコンを実測し、拡大後でも文字幅を基準に縮められる。
{
 const view=mount('TableComponent',{rows:[{id:1,name:'値'}],columns:[{key:'name',label:'項目名',width:310,sortable:true,filterable:true}]});await settle();
 const events={};
 const label={scrollWidth:240,getBoundingClientRect:()=>({width:240}),classList:{contains:()=>true}};
 const icon=width=>({scrollWidth:width,getBoundingClientRect:()=>({width}),classList:{contains:()=>false}});
 const content={children:[label,icon(16),icon(28)]};
 const header={querySelector:()=>content,getBoundingClientRect:()=>({width:310})};
 const handle={parentElement:header,setPointerCapture(){},classList:{add(){},remove(){}},addEventListener:(key,handler)=>events[key]=handler,removeEventListener(){}};
 window.getComputedStyle=element=>({paddingLeft:'12px',paddingRight:'12px',columnGap:element===content?'8px':'0px',marginLeft:'0px',marginRight:'0px'});
 document.createRange=()=>({selectNodeContents(){},getBoundingClientRect:()=>({width:48})});
 try {
  const resizer=view.nodes().find(el=>String(el.props.class).includes('ColumnResizer'));
  resizer.props.onPointerdown({currentTarget:handle,clientX:0,pointerId:1,stopPropagation(){},preventDefault(){}});
  events.pointermove({clientX:-1000});await settle();
  const th=view.nodes().find(el=>el.tag==='th'),td=view.nodes().find(el=>el.tag==='td');
  assert.equal(th.props.style.width,'140px');assert.equal(td.props.style.width,'140px');
  events.pointermove({clientX:100});await settle();assert.equal(th.props.style.width,'410px');
 } finally {delete window.getComputedStyle;delete document.createRange;view.close();}
}
// 出力帳票ごとに、チェックボックスとリスト選択を切り替える。
{
 let payload;
 const view=mount('ExportSettingsDialog',{modelValue:false,workId:'work',request:requestFor({'/GetNarrativeExportOptions.php?WorkId=work':{StoryList:[{StoryId:1,StoryName:'本文'}],PlotList:[{PlotId:2,PlotName:'構成'}]}}),dialogs},{onExport:value=>payload=value});
 view.state.modelValue=true;await settle();
 const report=view.find('SelectBoxComponent',p=>p.options.some(option=>option.value==='Document'));
 set(report,'Story');report.emit('value-change');await settle();
 assert.equal(view.all().filter(i=>i.type.__name==='CheckBoxComponent').length,2);
 assert.equal(view.all().some(c=>c.props.modelValue && c.props.guardChanges),false,'出力設定は変更破棄確認の対象外');
 const story=view.find('SelectBoxComponent',p=>p.label==='ストーリー');assert.equal(story.props.hideListButton,false);
 assert.equal(story.props.required,true);
 await click(view.buttons('SuccessButton')[0]);assert.equal(payload,undefined);assert.ok(story.props.error);
 set(story,'1');await click(view.buttons('SuccessButton')[0]);assert.equal(payload.ReportType,'Story');assert.equal(payload.StoryId,'1');
 set(report,'Plot');report.emit('value-change');await settle();const plot=view.find('SelectBoxComponent',p=>p.label==='プロット');assert.equal(plot.props.hideListButton,false);
 assert.equal(plot.props.required,true);
 await click(view.buttons('SuccessButton')[0]);assert.equal(payload.ReportType,'Story');assert.ok(plot.props.error);
 set(plot,'2');await click(view.buttons('SuccessButton')[0]);assert.equal(payload.PlotId,'2');
 view.close();
}
// 読み取り専用の選択値は非活性selectではなく、コピー可能なreadonly入力で表示する。
{
 const view=mount('SelectBoxComponent',{readonly:true,label:'性別',options:[{value:'1',label:'男性'}]});
 const instance=view.find('SelectBoxComponent');set(instance,'1');await settle();
 const input=view.nodes().find(el=>el.tag==='input');assert.ok(input.props.readonly!==undefined);assert.equal(input.props.value,'男性');assert.ok(!view.nodes().some(el=>el.tag==='select'));view.close();
}
// 能力詳細は同じ能力設定ダイアログを読み取り専用で開く。
{
 const power={PowerId:1,PowerName:'能力',Description:'説明',Conditions:'条件',Risk:'代償',UpdateDate:'power-v1'};
 const move={MoveId:2,MoveName:'技',PowerId:1,UpdateDate:'move-v1'};
 const request=requestFor({'/GetMoveList.php':{MoveList:[move],PowerList:[power]},'/GetPowerList.php':{PowerList:[power]}});
 const view=mount('MoveSetting',{request,dialogs,isAdmin:false});await settle();await click(view.buttons('PrimaryButton ButtonSmall')[0]);
 await click(view.buttons('SecondaryButton')[0]);
 assert.equal(view.find('PowerSetting').props.readonly,true);assert.equal(view.field('能力名').props.readonly,true);
 assert.equal(view.all().filter(item=>item.type.__name==='EntryTableEditor'&&item.props.readonly).length,2);
 view.close();
}
// セクション移動は対象本文だけをスクロールする。
{
 let moved;let focused=false;
 const heading={textContent:'明細',getBoundingClientRect:()=>({top:150}),setAttribute(){},focus(){focused=true;}};
 let onScroll;
 const first={...heading,textContent:'基本',getBoundingClientRect:()=>({top:50})};
 const target={querySelectorAll:()=>[first,heading],getBoundingClientRect:()=>({top:50}),scrollTop:20,scrollHeight:420,clientHeight:300,
   addEventListener:(name,fn)=>onScroll=fn,removeEventListener:()=>onScroll=undefined,scrollTo:options=>moved=options};
 const view=mount('DialogSectionNavigation',{target});await settle();
 const buttons=view.nodes().filter(el=>el.tag==='button');
 assert.equal(buttons[0].props['aria-current'],'location');
 buttons[1].props.onClick();await settle();assert.equal(moved.top,120);assert.equal(focused,true);
 target.scrollTop=120;onScroll();await settle();
 assert.equal(buttons[1].props['aria-current'],'location');
 view.close();assert.equal(onScroll,undefined);
}
assert.equal(states.get('BackendOperations').value,0,'画面を閉じた後にスピナーを残さない');

// 並び順の移動、対象切替のキャンセル、空欄を含む保存。
{
 const Rows=['A','B','C'].map((Id,i)=>({Id,Name:Id,NameRank:i+1,CreatedRank:3-i,DisplayOrder:null}));
 const reads=requestFor({'/DisplayOrder.php?WorkId=work&Master=Character':{Rows,Version:'v1'}});
 let payload, confirms=0;
 const request=async(url,method,data)=>{
   if(method!=='POST')return reads(url);
   payload=data;
   return ok({Rows:data.Orders,Version:'v2'});
 };
 const view=mount('DisplayOrderSetting',{request,isAdmin:false,dialogs:{...dialogs,confirm:async()=>{confirms++;return false;}}});
 await settle();
 async function drag(from,to) {
   const handles=view.nodes().filter(el=>el.tag==='td' && el.props.draggable);
   handles[from].props.onDragstart();
   handles[to].parent.props.onDrop({preventDefault(){}});
   handles[from].props.onDragend();
   await settle();
 }
 await drag(0,1);
 assert.deepEqual(view.all().filter(item=>item.type.__name==='TextFieldComponent' && item.props.numericOnly).map(get),['1','2','']);
 const target=view.find('SelectBoxComponent');
 set(target,'Team');target.emit('value-change');await settle();
 assert.equal(confirms,1);assert.equal(get(target),'Character');
 const inputs=()=>view.all().filter(item=>item.type.__name==='TextFieldComponent' && item.props.numericOnly);
 async function editOrder(i,value,blur=true) {
   const field=inputs()[i];
   set(field,value);field.emit('value-change');await settle();
   if(blur)field.attrs.onBlur();
   await settle();
 }
 const names=()=>view.nodes().filter(el=>el.tag==='td' && el.props.draggable).map(el=>el.text);
 await editOrder(0,'10');
 assert.deepEqual(names(),['A','B','C']);
 assert.deepEqual(inputs().map(get),['1','2','']);
 await editOrder(2,'1');
 assert.deepEqual(names(),['C','A','B']);
 await editOrder(1,'');
 assert.deepEqual(names(),['C','B','A']);
 await editOrder(1,'');
 assert.deepEqual(names(),['C','A','B']);
 assert.deepEqual(inputs().map(get),['1','','']);
 await editOrder(0,'');
 await editOrder(2,'999');
 assert.deepEqual(inputs().map(get),['1','','']);
 await editOrder(1,'1',false);
 await click(view.buttons('SuccessButton')[0]);
 assert.equal(payload.Version,'v1');
 assert.deepEqual(payload.Orders.map(r=>[r.Id,r.DisplayOrder]),[['A',1],['C',2],['B',null]]);
 assert.equal(view.buttons('SuccessButton')[0].props.disabled,false);
 view.close();
}

// 関係マスタは同一区分で重複不可。別区分での追加と更新時の版を確認。
{
 const basic={Basic:true,RelationMasterId:'basic',LineType:1,RelationType:'好意',Color:'#ff0a23'};
 const custom={Basic:false,RelationMasterId:'custom',LineType:2,RelationType:'好意',Color:'#abcdef',UpdateDate:'v1'};
 const read=requestFor({'/RelationMaster.php?WorkId=work':[basic]});
 const writes=[];
 const request=async(url,method,body)=>{
   if(method!=='POST')return read(url);
   writes.push(body);
   return ok(body.Operation==='delete'?[basic]:[basic,custom]);
 };
 const view=mount('RelationMasterSetting',{request,dialogs,isAdmin:false});await settle();
 assert.equal(view.find('TableComponent').props.rows.length,0);
 assert.equal(view.buttons('PrimaryButton ButtonSmall').length,0);
 await click(view.buttons('SuccessButton')[0]);
 set(view.field('関係名'),'好意');
 await click(view.buttons('SaveButton')[0]);assert.equal(writes.length,0);
 const line=view.all().filter(x=>x.type.__name==='SelectBoxComponent').at(-1);
 set(line,'2');set(view.field('カラー'),'#abcdef');
 await click(view.buttons('SaveButton')[0]);assert.equal(writes[0].LineType,2);
 assert.deepEqual(view.find('TableComponent').props.rows.map(row=>row.RelationMasterId),['custom']);
 await click(view.buttons('PrimaryButton ButtonSmall')[0]);
 assert.equal(get(view.field('関係名')),'好意');
 set(view.field('関係名'),'戦友');
 await click(view.buttons('SaveButton')[0]);assert.equal(writes[1].UpdateDate,'v1');assert.equal(writes[1].RelationType,'戦友');
 await click(view.buttons('PrimaryButton ButtonSmall')[0]);await click(view.buttons('DeleteButton')[0]);
 assert.equal(writes[2].Operation,'delete');assert.equal(view.find('TableComponent').props.rows.length,0);view.close();
}

// 相関図の区分切替と、図を開いたままのマスタ再読込。
{
 const { navigation } = await modules({navigation:'app/utils/workNavigation.ts'});
 assert.equal(navigation.notificationMenu('経歴設定'),'MenuBiography');
 assert.equal(navigation.notificationMenu('年表詳細'),'MenuTimeline');
 assert.equal(navigation.notificationMenu('プロット作成'),'MenuPlot');
 assert.equal(navigation.notificationMenu('旧画面'),'MenuHistory');
 const { diagram } = await modules({diagram:'app/utils/relationMermaid.ts'});
 const group = {ObjType:2, x:0,y:0,width:20,height:20};
 const source = diagram.relationMermaid([
   {...group,ObjId:'a',Label:'甲'}, {...group,x:12,ObjId:'b',Label:'乙'},
   {...group,x:16,ObjType:1,ObjId:'c',Label:'人物'},
   {...group,x:40,ObjType:1,ObjId:'d',Label:'枠外'}
 ],[{SourceObjId:'c',TargetObjId:'d',LineType:1,RelationType:'友人',Color:'#123456'}],row=>row,row=>row.Label);
 assert.match(source,/node3\["枠外"\][\s\S]*subgraph node0[\s\S]*node0_empty[\s\S]*subgraph node1 \["乙"\]\n    node2\["人物"\]/);
 assert.equal(source.split('人物').length,2);
 assert.ok(source.includes('node2 -->|"友人"| node3'));
}
{
 const row={RelationMapId:'1',RelationMapName:'初期',UpdateDate:'v1'};
 const copy={...row,RelationMapId:'2',RelationMapName:'初期（コピー）'};
 const base=requestFor({'/RelationMap.php?WorkId=work':[row],
   '/GetRelationList.php?WorkId=work&RelationMapId=2':{Map:copy,RelationMasterList:[],ObjectList:[],RelationList:[],CharacterList:[]}});
 let saved;
 const request=async(url,method,payload)=>{
   if(url!=='/RelationMap.php') return base(url,method,payload);
   saved=payload;
   if(payload.Operation==='diagram') return ok({UpdateDate:'v2',ObjectList:{},RelationList:{}});
   return ok({Maps:[row,copy],RelationMapId:'2'});
 };
 let warning='',allow=false;
 const view=mount('RelationMapList',{request,dialogs:{...dialogs,confirm:async msg=>{warning=msg;return allow;}},isAdmin:false});await settle();
 assert.equal(view.buttons('DeleteButton ButtonSmall').length,0);
 await click(view.buttons('SecondaryButton ButtonSmall ButtonFull')[0]);
 assert.equal(get(view.field('相関図名')),copy.RelationMapName);
 await click(view.buttons('SaveButton')[0]);await settle();
 assert.equal(saved.Operation,'copy');
 assert.equal(saved.RelationMapId,'1');
 assert.equal(view.find('RelationDiagram').props.mapId,'2');
 const area=view.nodes().find(n=>n.props.class==='RelationCanvas');
 const grid=view.nodes().find(n=>n.props.class==='RelationCanvasContent');
 Object.assign(area,{scrollLeft:100,scrollTop:200});
 let captured=0;
 grid.setPointerCapture=id=>{captured=id;};
 const mouse={target:grid,currentTarget:grid,pointerType:'mouse',pointerId:5,button:0,buttons:1,clientX:50,clientY:80,preventDefault(){}};
 grid.props.onPointerdown({...mouse,button:2});
 grid.props.onPointerdown({...mouse,target:{}});
 assert.equal(captured,0);
 grid.props.onPointerdown(mouse);
 assert.equal(captured,5);
 grid.props.onPointermove({...mouse,clientX:80,clientY:60});
 assert.deepEqual([area.scrollLeft,area.scrollTop],[70,220]);
 grid.props.onPointerup(mouse);
 grid.props.onPointermove(mouse);
 assert.deepEqual([area.scrollLeft,area.scrollTop],[70,220]);
 await settle();
 assert.equal(view.buttons('PrimaryButton')[0].props.disabled,false);
 const description=view.field('説明');
 assert.equal(description.props.textAreaFlg,true);
 await click(view.buttons('SecondaryButton ButtonSmall')[0]);await settle();
 const editor=view.find('TextAreaComponent');
 set(editor,'一行目\n二行目');
 await click(view.buttons('SaveButton')[0]);await settle();
 assert.equal(get(description),'一行目\n二行目');
 assert.equal(view.buttons('PrimaryButton')[0].props.disabled,false);
 const name=view.field('相関図名');
 set(name,'最新');name.emit('value-change');await settle();
 await click(view.buttons('PrimaryButton')[0]);await settle();
 assert.equal(saved.Operation,'diagram');
 assert.equal(saved.RelationMapName,'最新');
 assert.equal(saved.Description,'一行目\n二行目');
 assert.equal(view.buttons('PrimaryButton')[0].props.disabled,false);
 set(name,'変更中');name.emit('value-change');await settle();
 await click(view.buttons('DeleteButton')[0]);await settle();
 assert.match(warning,/最新.*未保存/);
 assert.equal(saved.Operation,'diagram');
 allow=true;
 await click(view.buttons('DeleteButton')[0]);await settle();
 assert.equal(saved.Operation,'delete');
 assert.equal(saved.UpdateDate,'v2');
 assert.equal(saved.RelationMapId,'2');
 assert.equal(view.buttons('SuccessButton').length,1);
 view.close();
}
{
 const basic=[{RelationMasterId:'a',LineType:1,RelationType:'好意'},{RelationMasterId:'b',LineType:2,RelationType:'友人'}];
 const request=requestFor({
   '/GetRelationList.php?WorkId=work&RelationMapId=1':{Map:{RelationMapName:'初期',UpdateDate:'v1'},RelationMasterList:basic,ObjectList:[],RelationList:[],CharacterList:[]},
   '/RelationMaster.php?WorkId=work':[...basic,{RelationMasterId:'c',LineType:2,RelationType:'戦友'}]
 });
 const view=mount('RelationDiagram',{request,dialogs,isAdmin:false,workId:'work',mapId:'1'});await settle();
 const [line,relation]=view.all().filter(x=>x.type.__name==='SelectBoxComponent');
 assert.equal(get(relation),'好意');
 set(line,'2');line.emit('value-change');await settle();
 assert.equal(get(relation),'友人');
 await click(view.buttons('SecondaryButton')[2]);
 assert.deepEqual(relation.props.options.map(o=>o.label),['友人','戦友']);
 assert.equal(get(relation),'友人');
 view.close();
}

// サイドバーの分類・順序と管理者権限を、実際の共通レイアウトで確認する。
{
 const groups = view => view.nodes().filter(el=>el.tag==='section' && el.props.class==='SidebarGroup').map(section=>({
   label:section.children.find(el=>el.tag==='h2').text,
   ids:section.children.filter(el=>el.tag==='button').map(el=>el.props.id)
 }));
 let view=mount('UtilLayout',{menuType:'main',session:{IsAdmin:false}});await settle();
 assert.deepEqual(groups(view).map(group=>group.label),['管理','システム']);
 assert.deepEqual(groups(view).flatMap(group=>group.ids),['MenuWorkManagement','MenuSystemNotificationList']);view.close();
 view=mount('UtilLayout',{menuType:'main',session:{IsAdmin:true}});await settle();
 assert.deepEqual(groups(view).map(group=>group.label),['管理','システム','ユーザー管理','マスタ管理']);
 assert.equal(groups(view)[0].ids.length,3);assert.equal(groups(view)[2].ids.length,2);assert.equal(groups(view)[3].ids.length,1);view.close();
 view=mount('UtilLayout',{menuType:'work'});await settle();
 assert.deepEqual(groups(view).map(group=>group.label),['設定管理','執筆管理','制作管理']);
 assert.deepEqual(groups(view).map(group=>group.ids.length),[18,10,5]);
 const ids=groups(view).flatMap(group=>group.ids);assert.ok(groups(view)[1].ids.includes('MenuDisplayOrder'));assert.ok(groups(view)[1].ids.includes('MenuRelationMaster'));assert.equal(new Set(ids).size,33);view.close();
}
console.log('Input ref regressions passed (genre, tag return, search, timeline, row dialogs/numbering/drag/cancel, narrative bundle/conflicts, serif monologue, column resizing, exports, readonly details, section navigation).');

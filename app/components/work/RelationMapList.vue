<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import RelationDiagram from './RelationDiagram.vue';
import { metadataColumns, type TableColumn } from '../../composables/tableData';
import { useInputFields } from '../../composables/useInputFields';
import { useOperationSpinner } from '../../composables/useOperationSpinner';
import type { PageDialogs } from '../../composables/usePageDialogs';
import type { BackendRequest } from '../../types/backend';
import type { RelationMapRow } from '../../types/relation';
import { readWorkAccess } from '../../utils/workAccess';
import { requireSuccess, reportBackendError } from '../../utils/backend';
import { messageFormat } from '../../utils/messages';

const props = defineProps<{ request: BackendRequest; dialogs: PageDialogs; isAdmin: boolean; hideMeta?: boolean }>();
const fields = useInputFields();
const spinner = useOperationSpinner();
const access = ref<Awaited<ReturnType<typeof readWorkAccess>>>();
const canEdit = computed(() => !!access.value && (props.isAdmin || access.value.isCreator));
const role = computed(() => props.isAdmin ? '管理者' : access.value?.isCreator ? '作成者' : 'アシスタント');
const rows = ref<RelationMapRow[]>([]);
const active = ref<RelationMapRow>();
const selected = ref<RelationMapRow>();
const mode = ref<'create' | 'copy'>('create');
const title = computed(() => '相関図（' + ({create:'新規登録',copy:'コピー'})[mode.value] + '）');
const opened = ref(false);
const busy = ref(false);
const revision = ref(0);
const errors = ref<Record<string,string>>({});
const columns = computed<TableColumn[]>(() => [
  { key:'Detail', label:'詳細', width:110 },
  ...(canEdit.value ? [{ key:'Action', label:'操作', width:110 }] : []),
  { key:'RelationMapName', label:'相関図名', sortable:true, filterable:true },
  { key:'Description', label:'説明', sortable:true },
  { key:'CharacterCount', label:'配置キャラ数', sortable:true, type:'number' },
  { key:'LineCount', label:'関係線数', sortable:true, type:'number' },
  ...metadataColumns()
]);
let disposed = false;
onBeforeUnmount(() => { disposed = true; });
async function load() {
  busy.value = true;
  try {
    await spinner.run(async () => {
      const verified = await readWorkAccess(props.request, access.value?.work.WorkId);
      const maps = requireSuccess(await props.request<RelationMapRow[]>('/RelationMap.php?WorkId=' + encodeURIComponent(verified.work.WorkId)), '相関図一覧の取得に失敗しました');
      if (disposed) return;
      access.value = verified;
      rows.value = maps;
    });
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs,error,'相関図一覧の取得に失敗しました');
  } finally { busy.value = false; }
}
onMounted(load);
function edit(action: 'create' | 'copy', row?: RelationMapRow) {
  if (busy.value || !canEdit.value) return;
  mode.value = action;
  selected.value = row;
  errors.value = {};
  revision.value++;
  opened.value = true;
}
function back() {
  active.value = undefined;
  void load();
}
async function persist() {
  const WorkId = access.value?.work.WorkId;
  if (!WorkId || !canEdit.value || busy.value) return;
  const row = selected.value;
  const RelationMapName = fields.getValue('RelationMapName','').trim();
  const Description = fields.getValue('Description','');
  errors.value = {};
  if (!RelationMapName || RelationMapName.length > 50) {
    errors.value.RelationMapName = '相関図名は1～50文字で入力してください。';
    fields.focus('RelationMapName');
    return;
  }
  if (disposed) return;
  busy.value = true;
  try {
    const result = await spinner.run(async () => requireSuccess(await props.request<{Maps:RelationMapRow[]; RelationMapId:string}>('/RelationMap.php','POST',{
      WorkId, Operation:mode.value, RelationMapId:row?.RelationMapId,
      UpdateDate:row?.UpdateDate, RelationMapName, Description
    }), '相関図の更新に失敗しました'));
    if (disposed) return;
    rows.value = result.Maps;
    opened.value = false;
    active.value = rows.value.find(item => item.RelationMapId === result.RelationMapId);
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs,error,'相関図の更新に失敗しました');
  } finally { busy.value = false; }
}
</script>

<template>
  <div>
    <RelationDiagram v-if="active && access" :key="active.RelationMapId" :map-id="active.RelationMapId"
      :work-id="access.work.WorkId" :is-admin="isAdmin" :request="request" :dialogs="dialogs" :hide-meta="hideMeta" @back="back" />
    <div v-else>
      <WorkContentHeader title="相関図作成" icon="fa-project-diagram" :work-title="access?.work.WorkTitle" :role="role" />
      <div v-if="canEdit" class="ButtonGroup">
        <ButtonComponent variant="SuccessButton" :disabled="busy" @click="edit('create')">追加</ButtonComponent>
      </div>
      <TableComponent :rows="rows" :columns="columns" row-key="RelationMapId" :loading="busy" :hide-meta="hideMeta">
        <template #cell-Detail="{row}">
          <ButtonComponent variant="PrimaryButton ButtonSmall" :disabled="busy" @click="active = row as RelationMapRow">詳細</ButtonComponent>
        </template>
        <template #cell-Action="{row}">
          <ButtonComponent v-if="canEdit" variant="SecondaryButton ButtonSmall ButtonFull" :disabled="busy" @click="edit('copy', row as RelationMapRow)">コピー</ButtonComponent>
        </template>
      </TableComponent>
      <BaseDialog v-model="opened" guard-changes :title="title" :close-on-escape="!busy" size="DialogMedium">
        <section :key="revision" class="FormSection">
          <h3 class="FormSectionTitle">基本</h3>
          <TextFieldComponent :ref="el => fields.register('RelationMapName', el, mode === 'copy' ? (selected?.RelationMapName || '').slice(0,45) + '（コピー）' : selected?.RelationMapName || '')"
            label="相関図名" required :maxlength="50" :readonly="busy" :error="errors.RelationMapName" />
          <TextFieldComponent text-area-flg input-readonly :ref="el => fields.register('Description', el, selected?.Description || '')" label="説明" :readonly="busy" />
        </section>
        <template #actions>
          <ButtonComponent variant="CloseButton" :disabled="busy" @click="opened = false">閉じる</ButtonComponent>
          <ButtonComponent variant="ClearButton" :disabled="busy" @click="edit(mode,selected)">クリア</ButtonComponent>
          <ButtonComponent variant="SaveButton" :disabled="busy" @click="persist()">{{ mode === 'copy' ? 'コピー' : '保存' }}</ButtonComponent>
        </template>
      </BaseDialog>
    </div>
  </div>
</template>

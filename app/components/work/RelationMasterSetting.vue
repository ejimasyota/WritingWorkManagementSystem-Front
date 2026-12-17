<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useInputFields } from '../../composables/useInputFields';
import { useOperationSpinner } from '../../composables/useOperationSpinner';
import { metadataColumns, type TableColumn } from '../../composables/tableData';
import type { PageDialogs } from '../../composables/usePageDialogs';
import type { BackendRequest } from '../../types/backend';
import type { RelationMasterRow } from '../../types/relation';
import { requireSuccess, reportBackendError } from '../../utils/backend';
import { readWorkAccess } from '../../utils/workAccess';
import { lineOptions, relationCandidates } from '../../utils/relationMaster';
import { messageFormat } from '../../utils/messages';
import { safeTagColor } from '../../utils/tagStyle';
import { CONST_VARIABLE } from '../../config/Const';

const props = defineProps<{
  request: BackendRequest;
  dialogs: PageDialogs;
  isAdmin: boolean;
  hideMeta?: boolean;
  embeddedWorkId?: string;
  initialLine?: string;
}>();
const emit = defineEmits<{ changed: [rows: RelationMasterRow[]] }>();
const fields = useInputFields();
const spinner = useOperationSpinner();
const access = ref<Awaited<ReturnType<typeof readWorkAccess>>>();
const rows = ref<RelationMasterRow[]>([]);
const filter = ref(props.initialLine || '');
const visible = computed(() => (filter.value ? relationCandidates(rows.value, filter.value) : rows.value)
  .filter(row => !row.Basic));
const role = computed(() => props.isAdmin ? '管理者' : access.value?.isCreator ? '作成者' : 'アシスタント');
const canEdit = computed(() => !!access.value && (props.isAdmin || access.value.isCreator));
const selected = ref<RelationMasterRow>();
const opened = ref(false);
const busy = ref(false);
const revision = ref(0);
const errors = ref<Record<string, string>>({});
const columns: TableColumn[] = [
  { key: 'Detail', label: '詳細', width: 110 },
  { key: 'LineType', label: '矢印区分', sortable: true, format: v => lineOptions.find(o => o.value === String(v))?.label || '' },
  { key: 'RelationType', label: '関係名', sortable: true, filterable: true },
  { key: 'Color', label: 'カラー' },
  ...metadataColumns()
];
let disposed = false;
onBeforeUnmount(() => { disposed = true; });

async function load() {
  busy.value = true;
  try {
    await spinner.run(async () => {
      const verified = await readWorkAccess(props.request, props.embeddedWorkId);
      const result = requireSuccess(await props.request<RelationMasterRow[]>('/RelationMaster.php?WorkId=' + encodeURIComponent(verified.work.WorkId)), '関係マスタの取得に失敗しました');
      if (!Array.isArray(result)) throw new Error(messageFormat('ERROR','E_0026'));
      if (disposed) return;
      access.value = verified;
      rows.value = result;
      emit('changed', result);
    });
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs, error, '関係マスタの取得に失敗しました');
  } finally {
    busy.value = false;
  }
}
onMounted(load);

function open(row?: RelationMasterRow) {
  if (busy.value || !canEdit.value || row?.Basic) return;
  selected.value = row;
  errors.value = {};
  revision.value++;
  opened.value = true;
}

async function persist(operation: 'save' | 'delete') {
  const WorkId = access.value?.work.WorkId;
  if (!WorkId || busy.value || !canEdit.value || selected.value?.Basic) return;
  const current = selected.value;
  const LineType = Number(fields.getValue('LineType', ''));
  const RelationType = fields.getValue('RelationType', '').trim();
  const Color = fields.getValue('Color', '').trim();
  errors.value = {};
  if (operation === 'save') {
    if (![1, 2].includes(LineType)) errors.value.LineType = '矢印区分を選択してください。';
    if (!RelationType || RelationType.length > 100) errors.value.RelationType = '関係名は1～100文字で入力してください。';
    else if (rows.value.some(row => row.LineType === LineType && row.RelationType === RelationType && row.RelationMasterId !== current?.RelationMasterId)) {
      errors.value.RelationType = '同じ矢印区分に同名の関係が登録されています。';
    }
    if (!/^#[0-9a-f]{6}$/i.test(Color)) errors.value.Color = 'カラーは#と6桁の16進数で入力してください。';
    const invalid = Object.keys(errors.value)[0];
    if (invalid) { fields.focus(invalid); return; }
  } else if (!current || !await props.dialogs.confirm(messageFormat('CONFIRM', 'C_0001', '「' + current.RelationType + '」を削除'))) return;
  if (disposed) return;
  busy.value = true;
  try {
    const result = await spinner.run(async () => requireSuccess(await props.request<RelationMasterRow[]>('/RelationMaster.php', 'POST', {
      WorkId, Operation: operation, RelationMasterId: current?.RelationMasterId ?? null,
      UpdateDate: current?.UpdateDate, LineType, RelationType, Color
    }), '関係マスタの更新に失敗しました'));
    if (disposed) return;
    rows.value = result;
    if (filter.value && operation === 'save') {
      filter.value = String(LineType);
      fields.setValue('filter', filter.value);
    }
    opened.value = false;
    emit('changed', result);
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs, error, '関係マスタの更新に失敗しました');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div>
    <WorkContentHeader v-if="!embeddedWorkId" title="関係マスタ" icon="fa-project-diagram" :work-title="access?.work.WorkTitle" :role="role" />
    <div class="RelationMasterTools">
      <SelectBoxComponent :ref="el => fields.register('filter', el, filter)" label="矢印区分"
        :options="[{value:'',label:'すべて'}, ...lineOptions]" hide-list-button
        @value-change="filter = fields.getValue('filter', '')" />
      <ButtonComponent v-if="canEdit" variant="SuccessButton" :disabled="busy" @click="open()">追加</ButtonComponent>
    </div>
    <TableComponent :rows="visible" :columns="canEdit ? columns : columns.slice(1)" row-key="RelationMasterId" :hide-meta="hideMeta" :loading="busy" :page-reset-key="filter">
      <template #cell-Detail="{ row }">
        <ButtonComponent v-if="canEdit" variant="PrimaryButton ButtonSmall" :disabled="busy" @click="open(row as RelationMasterRow)">詳細</ButtonComponent>
      </template>
      <template #cell-Color="{ row }">
        <span class="TagMasterColor" :style="{background:safeTagColor(row.Color)}" />{{ row.Color }}
      </template>
    </TableComponent>
    <BaseDialog v-model="opened" guard-changes :close-on-escape="!busy" :title="selected ? '関係マスタ（編集）' : '関係マスタ（新規登録）'" size="DialogMedium">
      <section :key="revision" class="FormSection">
        <h3 class="FormSectionTitle">基本</h3>
        <SelectBoxComponent :ref="el => fields.register('LineType', el, String(selected?.LineType || filter || '1'))"
          label="矢印区分" :options="lineOptions" hide-list-button required :readonly="busy" :error="errors.LineType" />
        <TextFieldComponent :ref="el => fields.register('RelationType', el, selected?.RelationType || '')"
          label="関係名" :maxlength="100" required :readonly="busy" :error="errors.RelationType" />
        <TextFieldComponent :ref="el => fields.register('Color', el, selected?.Color || CONST_VARIABLE.COLOR_PICKER_INITIAL_VALUE)"
          label="カラー" :maxlength="7" color-picker-flg required :readonly="busy" :error="errors.Color" />
      </section>
      <template #actions>
        <ButtonComponent variant="CloseButton" :disabled="busy" @click="opened = false">閉じる</ButtonComponent>
        <ButtonComponent variant="ClearButton" :disabled="busy" @click="open()">クリア</ButtonComponent>
        <ButtonComponent v-if="selected" variant="DeleteButton" :disabled="busy" @click="persist('delete')">削除</ButtonComponent>
        <ButtonComponent variant="SaveButton" :disabled="busy" @click="persist('save')">保存</ButtonComponent>
      </template>
    </BaseDialog>
  </div>
</template>

<style scoped>
.RelationMasterTools { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; margin-bottom: 12px; }
.RelationMasterTools :deep(.FormGroup) { width: min(100%, 320px); margin: 0; }
.RelationMasterTools > .ButtonClass { height: 36px; padding-block: 0; }
</style>

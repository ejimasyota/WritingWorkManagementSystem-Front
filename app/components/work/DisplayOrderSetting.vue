<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue';
import { useInputFields } from '../../composables/useInputFields';
import { useOperationSpinner } from '../../composables/useOperationSpinner';
import { trackNavigation } from '../../composables/useDiscardGuard';
import type { PageDialogs } from '../../composables/usePageDialogs';
import type { BackendRequest } from '../../types/backend';
import { readWorkAccess } from '../../utils/workAccess';
import { requireSuccess, reportBackendError } from '../../utils/backend';
import { messageFormat } from '../../utils/messages';

type Row = { Id: string; Name: string | null; DisplayOrder: number | null; NameRank: number; CreatedRank: number };
type Snapshot = { Rows: Row[]; Version: string };
const props = defineProps<{ request: BackendRequest; dialogs: PageDialogs; isAdmin: boolean }>();
const options = [
  { value: 'Character', label: 'キャラ' },
  { value: 'SpeakerPreset', label: '汎用キャラ' },
  { value: 'Organization', label: '組織' },
  { value: 'Team', label: 'チーム' },
  { value: 'Race', label: '種族' },
  { value: 'Power', label: '能力' },
  { value: 'Move', label: '技' },
  { value: 'Weapon', label: '武器' },
  { value: 'Item', label: 'アイテム' },
  { value: 'Stage', label: '舞台' },
  { value: 'Build', label: '建物' },
  { value: 'Tag', label: 'タグ' },
  { value: 'Term', label: '作中用語' },
  { value: 'Plot', label: 'プロット' },
  { value: 'Story', label: 'ストーリー' },
];
const fields = useInputFields();
const spinner = useOperationSpinner();
const access = ref<Awaited<ReturnType<typeof readWorkAccess>>>();
const master = ref('Character');
const saved = ref<Snapshot>();
const rows = ref<Row[]>([]);
const busy = ref(false);
const role = computed(() => props.isAdmin ? '管理者' : access.value?.isCreator ? '作成者' : 'アシスタント');
const editable = computed(() => !busy.value && (props.isAdmin || access.value?.isCreator === true));
const dirty = computed(() => rows.value.some((r, i) => {
  const original = saved.value?.Rows[i];
  return r.Id !== original?.Id || r.DisplayOrder !== original.DisplayOrder;
}));
trackNavigation(() => dirty.value);
let disposed = false;
let pending: Row | undefined;
let dragging: number | null = null;
onBeforeUnmount(() => { disposed = true; });

function sync() {
  for (const row of rows.value) fields.setValue('order-' + row.Id, String(row.DisplayOrder ?? ''));
}
function restore() {
  pending = undefined;
  rows.value = (saved.value?.Rows ?? []).map(row => ({ ...row }));
  sync();
}
async function discard() {
  return !dirty.value || await props.dialogs.confirm(messageFormat('CONFIRM', 'C_0027'));
}
async function clear() {
  if (await discard()) restore();
}
async function requestOrder(next: string, save = false) {
  if (busy.value) return;
  busy.value = true;
  try {
    if (!save && !await discard()) return;
    const result = await spinner.run(async () => {
      access.value ??= await readWorkAccess(props.request);
      const WorkId = access.value.work.WorkId;
      const response = save
        ? await props.request<Snapshot>('/DisplayOrder.php', 'POST', {
            WorkId, Master: next, Version: saved.value?.Version,
            Orders: rows.value.map(({ Id, DisplayOrder }) => ({ Id, DisplayOrder }))
          })
        : await props.request<Snapshot>('/DisplayOrder.php?WorkId=' + encodeURIComponent(WorkId) + '&Master=' + next);
      return requireSuccess(response, '並び順の処理に失敗しました');
    });
    if (disposed) return;
    master.value = next;
    saved.value = result;
    restore();
    if (save) await props.dialogs.info('並び順設定', '表示順を保存しました。');
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs, error, '並び順の処理に失敗しました');
  } finally {
    fields.setValue('master', master.value);
    busy.value = false;
  }
}
onMounted(() => requestOrder(master.value));

function edit(row: Row) {
  const value = fields.getValue('order-' + row.Id, '');
  row.DisplayOrder = value === '' ? null : Number(value);
  pending = row;
}

// 指定済みの行は現在の並びを保ち、未指定の行だけ名前順に戻す。
function renumber(ordered: Row[]) {
  const assigned = new Set(ordered);
  const remaining = rows.value.filter(row => !assigned.has(row))
    .sort((a, b) => a.NameRank - b.NameRank);
  ordered.forEach((row, index) => { row.DisplayOrder = index + 1; });
  rows.value = [...ordered, ...remaining];
  pending = undefined;
  sync();
}
function commit(row: Row) {
  if (pending !== row || row.DisplayOrder === 0) return;
  const ordered = rows.value.filter(item => item !== row && !!item.DisplayOrder);
  if (row.DisplayOrder !== null) {
    ordered.splice(Math.min(row.DisplayOrder - 1, ordered.length), 0, row);
  }
  renumber(ordered);
}
function saveOrder() {
  const invalid = rows.value.find(row => row.DisplayOrder === 0);
  if (invalid) {
    fields.focus('order-' + invalid.Id);
    return props.dialogs.error('表示順には1以上の整数を入力してください。');
  }
  if (pending) commit(pending);
  else renumber(rows.value.filter(row => row.DisplayOrder !== null));
  if (dirty.value) return requestOrder(master.value, true);
}
function sortBy(key: 'NameRank' | 'CreatedRank') {
  pending = undefined;
  rows.value.sort((a, b) => a[key] - b[key]);
  rows.value.forEach((r, i) => { r.DisplayOrder = key === 'NameRank' ? null : i + 1; });
  sync();
}
function move(from: number | null, to: number) {
  if (!editable.value || rows.value.some(item => item.DisplayOrder === 0) || from === null || from === to || to < 0 || to >= rows.value.length) return;
  const [row] = rows.value.splice(from, 1);
  if (!row) return;
  rows.value.splice(to, 0, row);
  // 未指定の範囲にドロップした場合も、その位置までは番号を付ける。
  const ordered = rows.value.filter((item, index) => index <= to || item.DisplayOrder !== null);
  renumber(ordered);
}
</script>

<template>
  <div>
    <WorkContentHeader title="並び順設定" icon="fa-sort" :work-title="access?.work.WorkTitle" :role="role" />
    <div class="OrderTools">
      <SelectBoxComponent :ref="el => fields.register('master', el, master)" label="対象" :options="options"
        :readonly="busy" @value-change="requestOrder(fields.getValue('master', master))" />
      <div v-if="isAdmin || access?.isCreator" class="ButtonGroup">
        <ButtonComponent variant="SecondaryButton" :disabled="busy" @click="sortBy('NameRank')">名前順に戻す</ButtonComponent>
        <ButtonComponent v-if="master !== 'SpeakerPreset'" variant="SecondaryButton" :disabled="busy" @click="sortBy('CreatedRank')">登録順</ButtonComponent>
        <ButtonComponent variant="SecondaryButton" :disabled="busy || !dirty" @click="clear">クリア</ButtonComponent>
        <ButtonComponent variant="SuccessButton" :disabled="busy || !dirty" @click="saveOrder">保存</ButtonComponent>
      </div>
    </div>
    <div class="TableContainer OrderTable">
      <table class="DataTable">
        <thead><tr><th>表示順</th><th>名前</th></tr></thead>
        <tbody :key="master">
          <tr v-for="(row, i) in rows" :key="row.Id" @dragover.prevent @drop.prevent="move(dragging, i)">
            <td data-label="表示順">
              <TextFieldComponent :ref="el => fields.register('order-' + row.Id, el, String(row.DisplayOrder ?? ''))"
                inline numeric-only :aria-label="row.Name + 'の表示順'" :maxlength="10" :readonly="!editable" @value-change="edit(row)" @blur="commit(row)"
                :error="row.DisplayOrder === 0 ? '1以上の整数を入力してください。' : ''" />
            </td>
            <td data-label="名前" :draggable="editable" @dragstart="dragging = i" @dragend="dragging = null">{{ row.Name || row.Id }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!busy && !rows.length">表示するデータがありません。</p>
    </div>
  </div>
</template>

<style scoped>
.OrderTools { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
.OrderTools > :first-child { width: min(100%, 320px); }
.OrderTable { margin-top: 12px; max-height: 60vh; overflow: auto; }
.OrderTable th { position: sticky; top: 0; z-index: 1; }
.OrderTable th:first-child { width: 9rem; }
.OrderTable td[draggable=true] { cursor: grab; }
.OrderTools > .ButtonGroup { margin: 0; flex-wrap: wrap; }
.OrderTools :deep(.FormGroup) { margin: 0; }
.OrderTools { --control-height: 36px; }
.OrderTable { --control-height: 32px; }
.OrderTools :deep(:is(.SelectForm, .InputForm, .ButtonClass)),
.OrderTable :deep(.InputForm) {
  box-sizing: border-box;
  height: var(--control-height);
  min-height: var(--control-height);
  padding-block: 0;
}
@media (max-width: 768px) {
  .OrderTools, .OrderTable { --control-height: 44px; }
}
</style>

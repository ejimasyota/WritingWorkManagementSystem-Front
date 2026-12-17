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
let dragging: number | null = null;
onBeforeUnmount(() => { disposed = true; });

function sync() {
  for (const row of rows.value) fields.setValue('order-' + row.Id, String(row.DisplayOrder ?? ''));
}
function restore() {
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
}
function saveOrder() {
  const invalid = rows.value.find(row => row.DisplayOrder !== null && (row.DisplayOrder < 1 || row.DisplayOrder > 2147483647));
  if (invalid) {
    fields.focus('order-' + invalid.Id);
    return props.dialogs.error('表示順には1～2147483647の整数を入力してください。');
  }
  return requestOrder(master.value, true);
}
function sortBy(key: 'NameRank' | 'CreatedRank') {
  rows.value.sort((a, b) => a[key] - b[key]);
  rows.value.forEach((r, i) => { r.DisplayOrder = key === 'NameRank' ? null : i + 1; });
  sync();
}
function move(from: number | null, to: number) {
  if (!editable.value || from === null || from === to || to < 0 || to >= rows.value.length) return;
  const [row] = rows.value.splice(from, 1);
  if (!row) return;
  rows.value.splice(to, 0, row);
  // 移動後も末尾の未指定行は名前順に追従させる。
  let last = Math.max(from, to);
  rows.value.forEach((r, i) => { if (r.DisplayOrder !== null) last = Math.max(last, i); });
  rows.value.forEach((r, i) => { if (i <= last) r.DisplayOrder = i + 1; });
  sync();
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
    <p>保存すると、表示順の小さいものから先に表示します。同じ番号と空欄はそれぞれ名前順で、空欄は最後に並びます。</p>
    <p v-if="editable">上下ボタンやドラッグで移動すると、移動範囲までと番号指定済みの行に連番を振り直します。</p>
    <div class="TableContainer OrderTable">
      <table class="DataTable">
        <thead><tr><th>表示順</th><th>名前</th><th v-if="isAdmin || access?.isCreator">移動</th></tr></thead>
        <tbody :key="master">
          <tr v-for="(row, i) in rows" :key="row.Id" @dragover.prevent @drop.prevent="move(dragging, i)">
            <td data-label="表示順">
              <TextFieldComponent :ref="el => fields.register('order-' + row.Id, el, String(row.DisplayOrder ?? ''))"
                inline numeric-only :aria-label="row.Name + 'の表示順'" :maxlength="10" :readonly="!editable" @value-change="edit(row)" />
            </td>
            <td data-label="名前" :draggable="editable" @dragstart="dragging = i" @dragend="dragging = null">{{ row.Name || row.Id }}</td>
            <td v-if="isAdmin || access?.isCreator" data-label="移動">
              <ButtonComponent variant="SecondaryButton ButtonSmall" :disabled="busy || i === 0" @click="move(i, i - 1)">上へ</ButtonComponent>
              <ButtonComponent variant="SecondaryButton ButtonSmall" :disabled="busy || i === rows.length - 1" @click="move(i, i + 1)">下へ</ButtonComponent>
            </td>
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
.OrderTable { max-height: 60vh; overflow: auto; }
.OrderTable th { position: sticky; top: 0; z-index: 1; }
.OrderTable th:first-child { width: 9rem; }
.OrderTable th:nth-child(3) { width: 11rem; }
.OrderTable td[draggable=true] { cursor: grab; }
.OrderTools > .ButtonGroup { margin: 0; flex-wrap: wrap; }
.OrderTools :deep(.FormGroup) { margin: 0; }
.OrderTools { --control-height: 36px; }
.OrderTable { --control-height: 32px; }
.OrderTools :deep(:is(.SelectForm, .InputForm, .ButtonClass)),
.OrderTable :deep(:is(.InputForm, .ButtonClass.ButtonSmall)) {
  box-sizing: border-box;
  height: var(--control-height);
  min-height: var(--control-height);
  padding-block: 0;
}
@media (max-width: 768px) {
  .OrderTools, .OrderTable { --control-height: 44px; }
}
</style>

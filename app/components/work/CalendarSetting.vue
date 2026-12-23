<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, reactive, ref } from 'vue';
import { useOperationSpinner } from '../../composables/useOperationSpinner';
import { useInputFields } from '../../composables/useInputFields';
import { metadataColumns, type TableColumn } from '../../composables/tableData';
import type { BackendRequest } from '../../types/backend';
import type { WorkInfo } from '../../types/work';
import type { WorkSettingRow } from '../../types/workSettings';
import type { PageDialogs } from '../../composables/usePageDialogs';
import { readWorkAccess } from '../../utils/workAccess';
import { requireSuccess, reportBackendError } from '../../utils/backend';
import { messageFormat } from '../../utils/messages';
import { compareFlexibleDates } from '../../utils/dates';
const props = defineProps<{
  request: BackendRequest;
  dialogs: PageDialogs;
  isAdmin: boolean;
  hideMeta?: boolean;
  targetId?: string;
  targetParentId?: string;
}>();
const spinner = useOperationSpinner();
const fields = useInputFields();
const work = ref<WorkInfo>();
const isCreator = ref(false);
const initialized = ref(false);
const loading = ref(false);
const saving = ref(false);
const opened = ref(false);
const revision = ref(0);
const rows = ref<WorkSettingRow[]>([]);
const selected = ref<WorkSettingRow | null>(null);
const errors = ref<Record<string, string>>({});
let disposed = false;
onBeforeUnmount(() => {
  disposed = true;
});
const form = reactive({
  "EraName": "",
  "StartYear": "",
  "EndYear": "",
  "Description": ""
});
const canAdd = computed(() => initialized.value && !!work.value && (props.isAdmin || isCreator.value));
const canEdit = canAdd;
const dialogTitle = computed(() => '元号設定（' + (selected.value ? canEdit.value ? '編集' : '詳細' : '新規登録') + '）');
const role = computed(() => props.isAdmin ? '管理者' : isCreator.value ? '作成者' : 'アシスタント');
const eras = ref<WorkSettingRow[]>([]);
const useRealEra = ref(false);
const eraOptions = computed(() => [{
  value: '',
  label: ''
}, ...eras.value.map(row => ({
  value: String(row.EraMasterId),
  label: String(row.EraName)
}))]);

function changeRealEra() {
  useRealEra.value = fields.getValue('UseRealEra', false);
}

function applyRealEra() {
  const row = eras.value.find(era => String(era.EraMasterId) === fields.getValue('RealEraId', ''));
  if (!row) return;
  for (const key of ['EraName', 'StartYear', 'EndYear']) fields.setValue(key, String(row[key] ?? ''), 'draft');
}
const columns: TableColumn[] = [{
  "key": "Detail",
  "label": "詳細",
  "width": 110,
  minWidth: 110
}, {
  "key": "EraName",
  width: 240,
  "label": "元号名",
  "sortable": true,
  "filterable": true
}, {
  "key": "StartYear",
  width: 180,
  "label": "開始年",
  "sortable": true,
  "filterable": false
}, {
  "key": "EndYear",
  width: 180,
  "label": "終了年",
  "sortable": true,
  "filterable": false
}, {
  "key": "Description",
  "label": "概要",
  "sortable": true,
  "filterable": false
}, ...metadataColumns().map(column => ({
  ...column,
  filterable: !column.key.endsWith('Date')
}))];

/** 初期化と保存直前の権限確認は、この画面の作品IDに照合する。 */


async function verifyAccess() {
  try {
    const access = await readWorkAccess(props.request, work.value?.WorkId);
    if (disposed) return false;
    work.value = access.work;
    isCreator.value = access.isCreator;
    return props.isAdmin || access.isCreator;
  } catch (error) {
    initialized.value = false;
    isCreator.value = false;
    throw error;
  }
}

async function load() {
  if (disposed || loading.value || saving.value) return;
  loading.value = true;
  try {
    await spinner.run(async () => {
      await verifyAccess();
      if (disposed) return;
      const data = requireSuccess(await props.request<Record<string, WorkSettingRow[]>>('/GetCalendarList.php'), messageFormat('ERROR', 'E_0003', '元号設定の取得'));
      if (!Array.isArray(data?.CalendarList)) throw new Error(messageFormat('ERROR', 'E_0026'));
      const master = requireSuccess(await props.request<WorkSettingRow[]>('/GetEraMasterOptions.php'), messageFormat('ERROR', 'E_0003', '実元号の取得'));
      if (!Array.isArray(master)) throw new Error(messageFormat('ERROR', 'E_0026'));
      if (disposed) return;
      eras.value = master;
      if (disposed) return;
      rows.value = data.CalendarList;
      initialized.value = true;
    });
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs, error, messageFormat('ERROR', 'E_0004', '元号設定の取得'));
  } finally {
    if (!disposed) loading.value = false;
  }
}

/** 行の更新日時を保持し、入力部品の公開メソッドへ初期値を渡す。 */


function selectRow(row: WorkSettingRow) {
  if (saving.value || loading.value) return;
  selected.value = {
    ...row
  };
  form.EraName = String(row.EraName ?? '');
  form.StartYear = String(row.StartYear ?? '');
  form.EndYear = String(row.EndYear ?? '');
  form.Description = String(row.Description ?? '');
  useRealEra.value = false;
  fields.setValue('UseRealEra', false);
  fields.setValue('RealEraId', '');
  fields.setValues(form);
  errors.value = {};
  revision.value++;
  opened.value = true;
}

function clear() {
  if (saving.value) return;
  selected.value = null;
  Object.assign(form, {
    "EraName": "",
    "StartYear": "",
    "EndYear": "",
    "Description": ""
  });
  useRealEra.value = false;
  fields.setValue('UseRealEra', false);
  fields.setValue('RealEraId', '');
  fields.setValues(form);
  errors.value = {};
  revision.value++;
}

function openNew() {
  if (!canAdd.value || saving.value || loading.value) return;
  clear();
  opened.value = true;
}

function close() {
  if (saving.value) return;
  opened.value = false;
  clear();
}

async function save() {
  if (!canEdit.value || saving.value || loading.value) return;
  const values = fields.getValues(form);
  errors.value = {};
  if (!values.EraName.trim()) errors.value.EraName = messageFormat('ERROR', 'E_0001', '元号名');
  if (values.EraName.length > 30) errors.value.EraName = messageFormat('ERROR', 'E_0002', '元号名', 30);
  const start = Number.parseInt(values.StartYear, 10),
    end = Number.parseInt(values.EndYear, 10);
  if (values.EndYear && (Number.isNaN(start) || Number.isNaN(end))) errors.value.EndYear = messageFormat('ERROR', 'E_0068');else if (values.EndYear && end < start) errors.value.EndYear = messageFormat('ERROR', 'E_0069');
  if (rows.value.some(row => String(row.CaleId) !== String(selected.value?.CaleId) && start <= Number(row.EndYear) && Number(row.StartYear) <= end)) errors.value.EndYear = messageFormat('ERROR', 'E_0070');
  const first = Object.keys(errors.value)[0];
  if (first) {
    await nextTick();
    fields.focus(first);
    return;
  }
  const payload: Record<string, unknown> = {
    ...values,
    StartYear: Number.isNaN(start) ? null : start,
    EndYear: Number.isNaN(end) ? null : end,
    CaleId: selected.value?.CaleId ?? null,
    UpdateDate: selected.value?.UpdateDate ?? null
  };
  await persist('/SaveCalendar.php', payload, '保存');
}

async function remove() {
  const row = selected.value;
  if (!row || !canEdit.value || saving.value || loading.value) return;
  if (!(await props.dialogs.confirm(messageFormat('CONFIRM', 'C_0001', 'この元号設定を削除'))) || disposed) return;
  await persist('/DeleteCalendar.php', {
    CaleId: row.CaleId,
    UpdateDate: row.UpdateDate
  }, '削除');
}
/** 1操作につき1回のスピナー。保存失敗時は入力と選択行を保持する。 */


async function persist(endpoint: string, payload: Record<string, unknown>, operation: string) {
  if (saving.value || disposed || !canEdit.value) return;
  saving.value = true;
  let completed = false;
  let saved: Record<string, unknown> = {};
  try {
    await spinner.run(async () => {
      if (!(await verifyAccess()) || disposed || !canEdit.value) return;
      saved = requireSuccess(await props.request<Record<string, unknown>>(endpoint, 'POST', payload), messageFormat('ERROR', 'E_0003', '元号設定の' + operation));
      if (!disposed) {
        if (operation === '保存') selected.value = { ...selected.value, ...payload, CaleId: saved.CaleId ?? payload.CaleId, UpdateDate: String(saved.UpdateDate ?? payload.UpdateDate ?? '') };
        completed = true;
      }
    });
    if (completed && !disposed) await props.dialogs.info(messageFormat('INFO', 'I_0011', operation), messageFormat('INFO', 'I_0001', '元号設定の' + operation));
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs, error, messageFormat('ERROR', 'E_0004', '元号設定の' + operation));
  } finally {
    if (!disposed) saving.value = false;
  }
  if (completed && !disposed) {
    if (operation === '削除') close();
    await load();
    if (operation === '保存' && selected.value) {
      const latest = rows.value.find(row => String(row.CaleId) === String(selected.value?.CaleId));
      if (latest) selectRow(latest);
    }
  }
}
onMounted(async () => {
  await load();
  if (!disposed && props.targetId) {
    const target = rows.value.find(row => String(row.CaleId) === props.targetId);
    if (target) selectRow(target);
  }
});
</script>

<template>
  <div>
    <WorkContentHeader
      title="元号設定"
      icon="fa-calendar-alt"
      :work-title="work?.WorkTitle"
      :role="work ? role : undefined"
    />
    <div
      v-if="canAdd"
      class="ButtonGroup"
    >
      <ButtonComponent
        type="button"
        variant="SuccessButton"
        @click="openNew"
      >
        <i
          class="fas fa-plus"
          aria-hidden="true"
        />
        追加
      </ButtonComponent>
    </div>
    <TableComponent
      :rows="rows"
      :columns="columns"
      row-key="CaleId"
      :hide-meta="hideMeta"
      :loading="loading"
    >
      <template #cell-Detail="{ row }">
        <ButtonComponent
          type="button"
          variant="PrimaryButton ButtonSmall"
          @click.stop="selectRow(row as WorkSettingRow)"
        >
          詳細
        </ButtonComponent>
      </template>
    </TableComponent>
    <BaseDialog guard-changes
      v-model="opened"
      :title="dialogTitle"
      size="DialogLarge"
    >
      <section
        :key="revision"
        class="FormSection"
      >
        <h3 class="FormSectionTitle">基本</h3>
        <ToogleComponent
          :ref="el => fields.register('UseRealEra', el, useRealEra)"
          label="実元号を使用"
          :readonly="!canEdit"
          @value-change="changeRealEra"
        />
        <SelectBoxComponent
          v-if="useRealEra"
          :ref="el => fields.register('RealEraId', el, '')"
          label="実元号"
          :options="eraOptions"
          :readonly="!canEdit"
          @value-change="applyRealEra"
        />
        <div class="FormGrid">
          <div class="FormGridFullWidth">
            <TextFieldComponent
              :ref="el => fields.register('EraName', el, form.EraName)"
              label="元号名"
              :readonly="!canEdit"
              :error="errors.EraName"
              :maxlength="30"
              required
            />
          </div>
          <TextFieldComponent
            :ref="el => fields.register('StartYear', el, form.StartYear)"
            label="開始年"
            date-mode="year"
            :readonly="!canEdit"
            :error="errors.StartYear"
            input-readonly
            :date-picker-flg="canEdit"
          />
          <TextFieldComponent
            :ref="el => fields.register('EndYear', el, form.EndYear)"
            label="終了年"
            date-mode="year"
            :readonly="!canEdit"
            :error="errors.EndYear"
            input-readonly
            :date-picker-flg="canEdit"
          />
          <div class="FormGridFullWidth">
            <TextFieldComponent
              :ref="el => fields.register('Description', el, form.Description)"
              label="説明"
              :readonly="!canEdit"
              :error="errors.Description"
              text-area-flg
            />
          </div>
        </div>
      </section>
      <template #actions>
        <ButtonComponent
          type="button"
          variant="CloseButton"
          @click="close"
        >
          <i
            class="fas fa-times"
            aria-hidden="true"
          />
          閉じる
        </ButtonComponent>
        <template v-if="canEdit">
          <ButtonComponent
            type="button"
            variant="ClearButton"
            @click="clear"
          >
            <i
              class="fas fa-sync"
              aria-hidden="true"
            />
            クリア
          </ButtonComponent>
          <ButtonComponent
            v-if="selected"
            type="button"
            variant="DeleteButton"
            @click="remove"
          >
            <i
              class="fas fa-trash"
              aria-hidden="true"
            />
            削除
          </ButtonComponent>
          <ButtonComponent
            type="button"
            variant="SaveButton"
            @click="save"
          >
            <i
              class="fas fa-save"
              aria-hidden="true"
            />
            保存
          </ButtonComponent>
        </template>
      </template>
    </BaseDialog>
  </div>
</template>

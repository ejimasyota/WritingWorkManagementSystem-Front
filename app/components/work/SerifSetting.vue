<script setup lang="ts">
import NarrativeSpeakerField from './NarrativeSpeakerField.vue';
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
import { narrativeText } from '../../utils/narrativeRows';
const props = defineProps<{
  request: BackendRequest;
  dialogs: PageDialogs;
  isAdmin: boolean;
  hideMeta?: boolean;
  targetId?: string;
  targetParentId?: string;
}>();
const spinner = useOperationSpinner();
const speakerField = ref<InstanceType<typeof NarrativeSpeakerField>>();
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
  "CharaId": "",
  "Situation": "",
  "Content": "",
  Flashback: false,
  Monologue: false
});
const canAdd = computed(() => initialized.value && !!work.value && (props.isAdmin || isCreator.value));
const canEdit = canAdd;
const dialogTitle = computed(() => 'セリフ設定（' + (selected.value ? canEdit.value ? '編集' : '詳細' : '新規登録') + '）');
const role = computed(() => props.isAdmin ? '管理者' : isCreator.value ? '作成者' : 'アシスタント');
const options = ref<WorkSettingRow[]>([]);
const CharaIdOptions = computed(() => [{
  value: '',
  label: ''
}, ...options.value.map(row => ({
  value: String(row.CharaId),
  label: String(row.CharaName)
}))]);
const columns: TableColumn[] = [{
  "key": "Detail",
  "label": "詳細",
  "width": 110,
  minWidth: 110
}, {
  "key": "CharaName",
  format: (value, row) => row.Flashback && value ? '回想 : ' + value : value,
  "label": "発言者",
  "sortable": true,
  "filterable": true
}, {
  "key": "Situation",
  width: 300,
  "label": "場面",
  "sortable": true,
  "filterable": false
}, {
  "key": "Content",
  width: 400,
  format: (value, row) => narrativeText({
    Content: value,
    Monologue: row.Monologue
  }, 'Serif'),
  "label": "セリフ内容",
  "sortable": true,
  "filterable": false
}, ...metadataColumns()];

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
      const data = requireSuccess(await props.request<Record<string, WorkSettingRow[]>>('/GetSerifList.php'), messageFormat('ERROR', 'E_0003', 'セリフ設定の取得'));
      if (!Array.isArray(data?.SerifList)) throw new Error(messageFormat('ERROR', 'E_0026'));
      if (!Array.isArray(data.CharacterList)) throw new Error(messageFormat('ERROR', 'E_0026'));
      options.value = data.CharacterList;
      if (disposed) return;
      rows.value = data.SerifList;
      initialized.value = true;
    });
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs, error, messageFormat('ERROR', 'E_0004', 'セリフ設定の取得'));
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
  form.CharaId = String(row.CharaId ?? '');
  form.Situation = String(row.Situation ?? '');
  form.Content = String(row.Content ?? '');
  form.Flashback = !!row.Flashback;
  form.Monologue = !!row.Monologue;
  fields.setValues(form);
  errors.value = {};
  revision.value++;
  opened.value = true;
}

function clear() {
  if (saving.value) return;
  selected.value = null;
  Object.assign(form, {
    "CharaId": "",
    "Situation": "",
    "Content": "",
    Flashback: false,
    Monologue: false
  });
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
  if (!values.Content.trim()) errors.value.Content = messageFormat('ERROR', 'E_0001', 'セリフ内容');
  const first = Object.keys(errors.value)[0];
  if (first) {
    await nextTick();
    fields.focus(first);
    return;
  }
  const speaker = speakerField.value?.getSelection();
  if (!speaker?.valid) return;
  const payload: Record<string, unknown> = {
    ...values,
    CharaId: speaker.characterId || null,
    Speaker: speaker.name || null,
    Flashback: speaker.flashback,
    RegisterSpeaker: speaker.register,
    SerifId: selected.value?.SerifId ?? null,
    UpdateDate: selected.value?.UpdateDate ?? null
  };
  await persist('/SaveSerif.php', payload, '保存');
}

async function remove() {
  const row = selected.value;
  if (!row || !canEdit.value || saving.value || loading.value) return;
  if (!(await props.dialogs.confirm(messageFormat('CONFIRM', 'C_0001', 'このセリフ設定を削除'))) || disposed) return;
  await persist('/DeleteSerif.php', {
    SerifId: row.SerifId,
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
      saved = requireSuccess(await props.request<Record<string, unknown>>(endpoint, 'POST', payload), messageFormat('ERROR', 'E_0003', 'セリフ設定の' + operation));
      if (!disposed) {
        if (operation === '保存') selected.value = { ...selected.value, ...payload, SerifId: saved.SerifId ?? payload.SerifId, UpdateDate: String(saved.UpdateDate ?? payload.UpdateDate ?? '') };
        completed = true;
      }
    });
    if (completed && !disposed) await props.dialogs.info(messageFormat('INFO', 'I_0011', operation), messageFormat('INFO', 'I_0001', 'セリフ設定の' + operation));
  } catch (error) {
    if (!disposed) await reportBackendError(props.dialogs, error, messageFormat('ERROR', 'E_0004', 'セリフ設定の' + operation));
  } finally {
    if (!disposed) saving.value = false;
  }
  if (completed && !disposed) {
    if (operation === '削除') close();
    await load();
    if (operation === '保存' && selected.value) {
      const latest = rows.value.find(row => String(row.SerifId) === String(selected.value?.SerifId));
      if (latest) selectRow(latest);
    }
  }
}
onMounted(async () => {
  await load();
  if (!disposed && props.targetId) {
    const target = rows.value.find(row => String(row.SerifId) === props.targetId);
    if (target) selectRow(target);
  }
});
</script>

<template>
  <div>
    <WorkContentHeader
      title="セリフ設定"
      icon="fa-comment"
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
      row-key="SerifId"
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
      <div :key="revision">
        <section class="FormSection" aria-label="基本">
          <h3 class="FormSectionTitle">基本</h3>
          <TextFieldComponent
            :ref="el => fields.register('Situation', el, form.Situation)"
            label="場面"
            :readonly="!canEdit"
            :error="errors.Situation"
            text-area-flg
          />
        </section>
        <section class="FormSection" aria-label="発言者">
          <h3 class="FormSectionTitle">発言者</h3>
          <NarrativeSpeakerField
            ref="speakerField"
            hide-manage-button
            :request="request"
            :dialogs="dialogs"
            :work-id="work?.WorkId || ''"
            label="発言者"
            :characters="CharaIdOptions"
            :name="String(selected?.Speaker || '')"
            :character-id="form.CharaId"
            :flashback="form.Flashback"
            :readonly="!canEdit"
          />
        </section>
        <section class="FormSection" aria-label="内容">
          <h3 class="FormSectionTitle">内容</h3>
          <CheckBoxComponent
            :ref="el=>fields.register('Monologue',el,form.Monologue)"
            label="モノローグ"
            :readonly="!canEdit"
          />
          <TextFieldComponent
            :ref="el => fields.register('Content', el, form.Content)"
            label="セリフ内容"
            :readonly="!canEdit"
            :error="errors.Content"
            text-area-flg
            required
          />
        </section>
      </div>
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
            variant="SecondaryButton"
            :disabled="speakerField?.busy"
            @click="speakerField?.manage()"
          >汎用キャラの管理</ButtonComponent>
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

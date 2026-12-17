<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { trackInput } from '../../composables/useDiscardGuard';
import { useInputFields } from '../../composables/useInputFields';
import type { PageDialogs } from '../../composables/usePageDialogs';
import type { BackendRequest } from '../../types/backend';
import { reportBackendError, requireSuccess } from '../../utils/backend';

const props = defineProps<{
  request: BackendRequest;
  dialogs: PageDialogs;
  workId: string;
  label: string;
  characters: { value: string; label: string }[];
  name: string;
  characterId: string;
  flashback?: boolean;
  flashbackToggle?: boolean;
  hideManageButton?: boolean;
  register?: boolean;
  readonly?: boolean;
}>();

const fields = useInputFields();
const mode = ref(props.name && !props.characterId ? 'free' : 'character');
const initialMode = mode.value;
trackInput(() => mode.value !== initialMode);
const names = ref<string[]>([]);
const busy = ref(false);
const managing = ref(false);
const selected = ref('');
const error = ref('');
const invalid = ref('');
const options = computed(() => [{ value: '', label: '' }, ...names.value.map(name => ({ value: name, label: name }))]);
let disposed = false;
onBeforeUnmount(() => { disposed = true; });

async function loadNames() {
  if (busy.value || disposed) return;
  busy.value = true;
  try {
    const data = requireSuccess(await props.request<string[]>('/SpeakerPresets.php?WorkId=' + encodeURIComponent(props.workId)), '汎用キャラ一覧を取得できませんでした');
    if (!Array.isArray(data)) throw new Error('汎用キャラ一覧の形式が不正です');
    if (!disposed) names.value = data;
  } catch (cause) {
    if (!disposed) await reportBackendError(props.dialogs, cause, '汎用キャラ一覧を取得できませんでした');
  } finally {
    busy.value = false;
  }
}

function toggleMode(target: 'free' | 'preset') {
  mode.value = mode.value === target ? 'character' : target;
  fields.setValues({ free: mode.value === 'free', preset: mode.value === 'preset' });
  invalid.value = '';
  if (mode.value === 'preset') void loadNames();
}

function getSelection() {
  const name = mode.value === 'free' ? fields.getValue('name', '').trim() : fields.getValue('presetName', '');
  const register = mode.value === 'free' && fields.getValue('register', false);
  const characterId = mode.value === 'character' ? fields.getValue('characterId', '') : '';
  const missing = (mode.value === 'preset' && (!name || !names.value.includes(name))) || (register && !name);
  invalid.value = missing ? (mode.value === 'preset' ? '汎用キャラを選択してください' : '登録する名前を入力してください') : '';
  return { flashback: fields.getValue('flashback', false), name: mode.value === 'character' ? '' : name, characterId, register, valid: !missing };
}

async function manage() {
  if (busy.value) return;
  selected.value = '';
  error.value = '';
  managing.value = true;
  await loadNames();
}

function selectName() {
  selected.value = fields.getValue('selected', '');
  fields.setValue('rename', selected.value);
  error.value = '';
}

async function update(operation: 'rename' | 'delete') {
  if (busy.value || !selected.value) return;
  const previous = selected.value;
  const name = fields.getValue('rename', '').trim();
  error.value = '';
  if (operation === 'rename' && !name) {
    error.value = '名前を入力してください';
    return;
  }
  busy.value = true;
  try {
    if (operation === 'delete' && !(await props.dialogs.confirm('「' + previous + '」を候補から削除しますか？'))) return;
    if (disposed) return;
    const data = requireSuccess(await props.request<string[]>('/SpeakerPresets.php', 'POST', {
      WorkId: props.workId,
      Operation: operation,
      PreviousName: previous,
      Name: name
    }), '汎用キャラを更新できませんでした');
    if (!Array.isArray(data)) throw new Error('汎用キャラ一覧の形式が不正です');
    if (disposed) return;
    names.value = data;
    const next = operation === 'rename' ? name : '';
    if (fields.getValue('presetName', '') === previous) fields.setValue('presetName', next, 'draft');
    selected.value = next;
    fields.setValues({ selected: next, rename: next });
  } catch (cause) {
    if (!disposed) await reportBackendError(props.dialogs, cause, '汎用キャラを更新できませんでした');
  } finally {
    busy.value = false;
  }
}

defineExpose({ getSelection, manage, busy });
</script>

<template>
  <div>
    <div class="NarrativeContentControls">
      <ToogleComponent
        v-if="flashbackToggle"
        :ref="el => fields.register('flashback', el, !!flashback)"
        :label-width="196"
        label="回想内のセリフとして扱う"
        :readonly="readonly"
      />
      <CheckBoxComponent
        v-else
        :ref="el => fields.register('flashback', el, !!flashback)"
        :label-width="196"
        label="回想内のセリフとして扱う"
        :readonly="readonly"
      />
      <ToogleComponent
        :ref="el => fields.register('free', el, mode === 'free')"
        :label-width="136"
        label="発言者を自由入力"
        :readonly="readonly"
        @value-change="toggleMode('free')"
      />
      <ToogleComponent
        :ref="el => fields.register('preset', el, false)"
        :label-width="136"
        label="汎用キャラを使う"
        :readonly="readonly"
        @value-change="toggleMode('preset')"
      />
      <ButtonComponent v-if="!readonly && !hideManageButton" :disabled="busy" variant="SecondaryButton ButtonSmall" @click="manage">
        汎用キャラの管理
      </ButtonComponent>
    </div>
    <TextFieldComponent
      v-show="mode === 'free'"
      :ref="el => fields.register('name', el, name)"
      :label="label"
      :maxlength="255"
      :readonly="readonly"
      :error="invalid"
    />
    <CheckBoxComponent
      v-show="!readonly && mode === 'free'"
      :ref="el => fields.register('register', el, !!register)"
      :label-width="208"
      label="汎用キャラとして登録する"
    />
    <SelectBoxComponent
      v-show="mode === 'character'"
      :ref="el => fields.register('characterId', el, characterId)"
      :label="label"
      :options="characters"
      :readonly="readonly"
    />
    <SelectBoxComponent
      v-show="mode === 'preset'"
      :ref="el => fields.register('presetName', el, '')"
      label="汎用キャラ"
      :options="options"
      :readonly="readonly"
      :error="invalid"
      @value-change="invalid = ''"
    />

    <BaseDialog guard-changes
      v-if="!readonly"
      v-model="managing"
      title="汎用キャラの管理"
      :close-on-escape="!busy"
    >
      <SelectBoxComponent
        :ref="el => fields.register('selected', el, selected)"
        label="登録済みの名前"
        info-icon-flg
        info-title="汎用キャラの管理"
        info-message="ここで候補を変更・削除しても、保存済みの行の発言者名は変わりません。"
        :options="options"
        :disabled="busy"
        @value-change="selectName"
      />
      <TextFieldComponent
        :ref="el => fields.register('rename', el, selected)"
        label="名前"
        :disabled="busy || !selected"
        :maxlength="255"
        :error="error"
      />
      <template #actions>
        <ButtonComponent variant="CloseButton" :disabled="busy" @click="managing = false">閉じる</ButtonComponent>
        <ButtonComponent variant="DeleteButton" :disabled="busy || !selected" @click="update('delete')">削除</ButtonComponent>
        <ButtonComponent variant="SaveButton" :disabled="busy || !selected" @click="update('rename')">保存</ButtonComponent>
      </template>
    </BaseDialog>
  </div>
</template>

<script setup lang="ts">
import { ref, useId } from 'vue';
import { useInputFields } from '../../composables/useInputFields';

defineProps<{
  label: string;
  busy?: boolean;
}>();

const emit = defineEmits<{
  search: [name: string];
}>();
const collapsed = ref(true);
const draft = ref('');
const bodyId = useId();
const fields = useInputFields();

function toggle() {
  if (!collapsed.value) draft.value = fields.getValue('name', '');
  collapsed.value = !collapsed.value;
}

function submit() {
  emit('search', fields.getValue('name', '').trim());
}
</script>

<template>
  <div class="AccordionContainer" :class="{ Collapsed: collapsed }">
    <button
      type="button"
      class="AccordionHeader NameSearchHeader"
      :aria-expanded="!collapsed"
      :aria-controls="bodyId"
      @click="toggle"
    >
      <span class="AccordionTitle">検索条件</span>
      <i
        class="AccordionIcon fa-solid"
        :class="collapsed ? 'fa-angles-down' : 'fa-angles-up'"
        aria-hidden="true"
      />
    </button>
    <div :id="bodyId" class="AccordionBody">
      <form v-if="!collapsed" @submit.prevent="submit">
        <TextFieldComponent
          :ref="el => fields.register('name', el, draft)"
          :label="label"
          :disabled="busy"
        />
        <ButtonComponent type="submit" variant="PrimaryButton" :disabled="busy">検索</ButtonComponent>
      </form>
    </div>
  </div>
</template>

<style scoped>
.NameSearchHeader {
  width: 100%;
  border: 0;
  border-bottom: 1px solid #e0e0e0;
  font: inherit;
}
.NameSearchHeader:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
</style>

<template>
  <button
    :type="type"
    :class="unstyled ? undefined : ['ButtonClass', variant]"
    :disabled="disabled"
    @click="handleClick"
  >
    <slot>
      {{ value }}
    </slot>
  </button>
</template>
<script setup lang="ts">
import { useEditorGuard } from '../composables/useDiscardGuard';
import { useFieldValue } from '../composables/useFieldValue';

const props = withDefaults(defineProps<{
  disabled?: boolean;
  discard?: boolean;
  /** メニュー・表操作等は既存の専用CSSを適用する。 */
  unstyled?: boolean;
  variant?: string;
  type?: 'button' | 'submit' | 'reset';
}>(), {
  variant: 'PrimaryButton',
  type: 'button'
});
const emit = defineEmits<{
  click: [event: MouseEvent];
}>();
const guard = useEditorGuard();
function handleClick(event: MouseEvent) {
  const discard = props.discard || /\b(CloseButton|ClearButton)\b/.test(props.variant);
  if (discard && guard?.dirty()) {
    event.preventDefault();
    event.stopPropagation();
    void guard.run(() => emit('click', event));
    return;
  }
  emit('click', event);
}
const {
  value,
  setValue,
  getValue
} = useFieldValue<string>('');
defineExpose({
  setValue,
  getValue
});
</script>


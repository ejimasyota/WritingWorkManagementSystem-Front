<script setup lang="ts">
import { ref, watch } from 'vue';
import type { DialogSectionTarget } from '../types/dialog';
const props = defineProps<{
  target?: HTMLElement;
}>();
const sections = ref<DialogSectionTarget[]>([]);
const current = ref(0);
watch(() => props.target, (target, _, onCleanup) => {
  if (!target) return;
  const updateCurrent = () => {
    const top = target.getBoundingClientRect().top;
    const end = target.scrollHeight - target.clientHeight;
    let index = 0;
    for (const [i, section] of sections.value.entries()) {
      if (section.element.getBoundingClientRect().top > top + 32) break;
      index = i;
    }
    current.value = end > 1 && target.scrollTop >= end - 1 ? sections.value.length - 1 : index;
  };
  const refresh = () => {
    sections.value = [...target.querySelectorAll<HTMLElement>('.FormSectionTitle')].map(element => ({
      label: element.textContent?.trim() || '',
      element
    })).filter(item => item.label);
    updateCurrent();
  };
  refresh();
  target.addEventListener('scroll', updateCurrent, { passive: true });
  let observer: MutationObserver | undefined;
  onCleanup(() => {
    target.removeEventListener('scroll', updateCurrent);
    observer?.disconnect();
  });
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(refresh);
    observer.observe(target, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
}, {
  immediate: true,
  flush: 'post'
});


function move(section: DialogSectionTarget) {
  const target = props.target;
  if (!target) return;
  target.scrollTo({
    top: section.element.getBoundingClientRect().top - target.getBoundingClientRect().top + target.scrollTop,
    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  });
  section.element.setAttribute('tabindex', '-1');
  section.element.focus({
    preventScroll: true
  });
}
</script>
<template>
  <nav
    v-if="sections.length"
    class="DialogSectionNavigation"
    aria-label="入力セクション"
  >
    <button
      v-for="(section, index) in sections"
      :key="index"
      type="button"
      :aria-current="current === index ? 'location' : undefined"
      @click="move(section)"
    >{{ section.label }}</button>
  </nav>
</template>

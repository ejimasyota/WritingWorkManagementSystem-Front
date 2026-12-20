<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { TimelineEntry } from '../types/timeline';
import { useInputFields } from '../composables/useInputFields';
import { layoutTimeline, type TimelineUnit } from '../utils/timelineChart';
const props = defineProps<{
  entries: TimelineEntry[];
  showLegend?: boolean;
  emptyIcon?: string;
}>();
const emit = defineEmits<{
  select: [key: string];
}>();
const fields = useInputFields();
const unit = ref<TimelineUnit>('Year');
const scroll = ref<HTMLElement>();
const left = ref(0);
const viewport = ref(1200);
watch(scroll, (element, _, cleanup) => {
  if (!element) return;
  const observer = new ResizeObserver(() => { viewport.value = element.clientWidth; });
  observer.observe(element);
  cleanup(() => observer.disconnect());
});
function changeUnit() {
  unit.value = fields.getValue<TimelineUnit>('unit', 'Year');
  if (scroll.value) scroll.value.scrollLeft = 0;
  left.value = 0;
}
const collapsed = ref(new Set<string>());
const layout = computed(() => layoutTimeline(props.entries, unit.value));
const ticks = computed(() => layout.value?.ticks(left.value, viewport.value));
const rows = computed(() => layout.value?.rows.filter(row => row.parent == null || !collapsed.value.has(row.parent)));

function toggle(key: string) {
  if (collapsed.value.has(key)) collapsed.value.delete(key);
  else collapsed.value.add(key);
}
</script>

<template>
  <div class="TimelineChart">
    <div
      v-if="showLegend && layout"
      class="TimelineChartLegend"
    >
      <span class="TimelineChartLegendItem">
        <span class="TimelineChartLegendMark" />
        期間（発生時期〜終了時期）
      </span>
      <span class="TimelineChartLegendItem">
        <span class="TimelineChartLegendMark Point" />
        時点（終了時期なし）
      </span>
    </div>
    <div class="TimelineTools">
      <slot name="controls" />
      <div v-if="layout" class="TimelineUnit">
        <SelectBoxComponent
          :ref="el => fields.register('unit', el, unit)"
          inline
          hide-list-button
          aria-label="表示単位"
          :options="[{value:'Year',label:'年'}, {value:'Month',label:'月'}, {value:'Day',label:'日'}]"
          @value-change="changeUnit"
        />
      </div>
    </div>
    <div ref="scroll" class="TimelineChartScroll" :class="{ Events: showLegend }" @scroll="left = scroll?.scrollLeft || 0">
      <div
        v-if="layout"
        class="TimelineSheet"
        :style="{ '--sheet': layout.width + 'px', '--axis': layout.axisWidth + 'px', '--step': layout.tickWidth + 'px' }"
      >
        <div class="TimelineRow TimelineHead">
          <div class="TimelineName"><template v-if="!showLegend">キャラクター</template></div>
          <div class="TimelineTrack">
            <span v-for="tick in ticks" :key="tick.left" :style="{ left: tick.left + 'px' }">
              {{ tick.label }}
            </span>
          </div>
        </div>
        <div
          v-for="row in rows"
          :key="row.key"
          class="TimelineRow"
          :class="{ Detail: row.parent != null }"
          :style="{ height: row.height + 'px' }"
        >
          <div class="TimelineName">
            <button
              v-if="row.hasChildren"
              type="button"
              :aria-expanded="!collapsed.has(row.key)"
              :aria-label="row.title + 'の明細'"
              @click="toggle(row.key)"
            >{{ collapsed.has(row.key) ? '▶' : '▼' }}</button>
            <span v-if="!showLegend" :title="row.title">{{ row.title }}</span>
          </div>
          <div class="TimelineTrack">
            <button
              v-for="card in row.cards"
              :key="card.entry.Key"
              type="button"
              class="TimelineEvent"
              :class="{ Point: !card.entry.HasPeriod }"
              :style="{
                left: card.left + 'px', top: card.top + 'px',
                width: Math.max(card.width, card.caption) + 'px',
                '--duration': card.width + 'px'
              }"
              :title="card.entry.TooltipText"
              :aria-label="card.entry.TooltipText"
              @click="emit('select', String(card.entry.Key))"
            >
              <small>{{ card.entry.DateText }}</small>
              <strong>{{ card.entry.LabelText }}</strong>
            </button>
          </div>
        </div>
      </div>
      <div
        v-else
        class="TimelineChartEmpty"
      >
        <i
          class="fas"
          :class="emptyIcon || 'fa-address-book'"
          aria-hidden="true"
        />
        <p>
          <slot name="empty" />
        </p>
      </div>
    </div>
    <slot name="note" />
  </div>
</template>

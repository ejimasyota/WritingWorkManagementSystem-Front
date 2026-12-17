<script setup lang="ts">
import { CONST_VARIABLE } from '../config/Const';
import { messageFormat } from '../utils/messages';

defineProps<{ visible: boolean }>();
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="LoadingOverlay">
      <div class="LoadingWindow">
        <div class="LoadingTitle">{{ CONST_VARIABLE.SYSTEM_NAME }}</div>
        <div class="LoadingMessage" role="status">{{ messageFormat('INFO', 'I_0003') }}</div>
        <div class="LoadingTrack" role="progressbar" aria-label="処理中">
          <div class="LoadingBlocks" aria-hidden="true">
            <span v-for="index in 5" :key="index" />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.LoadingOverlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 18%);
  cursor: wait;
}
.LoadingWindow {
  width: min(340px, 92vw);
  padding: 3px;
  color: var(--ink);
  background: var(--surface);
  border: 2px solid;
  border-color: var(--raised);
}
.LoadingTitle {
  padding: 5px 8px;
  background: var(--title);
  color: white;
  font-weight: bold;
}
.LoadingMessage { margin: 16px 16px 8px; }
.LoadingTrack {
  margin: 0 16px 18px;
  border: 2px solid;
  border-color: var(--sunken);
  padding: 2px;
  background: var(--label);
}
.LoadingBlocks {
  display: flex;
  width: 20%;
  height: 16px;
  animation: loading-scan 1.6s steps(20) infinite alternate;
}
.LoadingBlocks span { flex: 1; margin-inline: 1px; background: var(--accent); }
@keyframes loading-scan {
  from { transform: translateX(0); }
  to { transform: translateX(400%); }
}
@media (prefers-reduced-motion: reduce) {
  .LoadingBlocks { animation: none; margin-inline: auto; }
}
</style>

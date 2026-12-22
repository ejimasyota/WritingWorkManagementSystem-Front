<script setup lang="ts">
import { useOperationSpinner } from '../composables/useOperationSpinner';

import { messageFormat } from '../utils/messages';

import { computed, ref, watch } from 'vue';
import type { BackendRequest } from '../types/backend';
import type { PageDialogs } from '../composables/usePageDialogs';
import { reportBackendError, requireSuccess } from '../utils/backend';
import { notificationMenu } from '../utils/workNavigation';
import { CONST_VARIABLE } from '../config/Const';
import { formatShortDate } from '../utils/utilMethod';
const spinner = useOperationSpinner();
interface SystemNotification {
  NotificationId: string;
  Title: string;
  Message: string;
  RegistDate: string;
}
interface WorkNotification {
  WorkId: string;
  WorkTitle: string;
  HistoryId: string;
  FunctionName: string;
  Operation: string;
}
interface NotificationData {
  SystemNotifications: SystemNotification[];
  WorkUpdateNotifications: WorkNotification[];
  SystemTotalCnt?: number;
  WorkUpdateTotalCnt?: number;
}
const props = defineProps<{
  modelValue: boolean;
  request: BackendRequest;
  dialogs: PageDialogs;
}>();
const emit = defineEmits(['update:modelValue', 'count', 'move', 'refresh']);
const loaded = ref(false);
const data = ref<NotificationData>({
  SystemNotifications: [],
  WorkUpdateNotifications: []
});
const systemCount = computed(() => data.value.SystemTotalCnt ?? data.value.SystemNotifications.length);
const workCount = computed(() => data.value.WorkUpdateTotalCnt ?? data.value.WorkUpdateNotifications.length);
watch(() => props.modelValue, async open => {
  if (!open) return;
  loaded.value = false;
  data.value = {
    SystemNotifications: [],
    WorkUpdateNotifications: []
  };
  try {
    data.value = requireSuccess(await spinner.run(() => props.request<NotificationData>('/GetNotificationList.php')), messageFormat('ERROR', 'E_0003', '通知の取得'));
  } catch {
    // 旧 ShowNotificationPanel と同じく、取得失敗時も空のリストを表示する。
  } finally {
    loaded.value = true;
    emit('count', Math.min(systemCount.value + workCount.value, 1000));
  }
});
function close() {
  emit('update:modelValue', false);
}
async function dismiss(notification: SystemNotification) {
  try {
    const finished = await spinner.run(async () => {
      requireSuccess(await props.request('/DismissSystemNotification.php', 'POST', {
        NotificationId: notification.NotificationId
      }), messageFormat('ERROR', 'E_0003', '削除'));
      const count = Math.max(0, systemCount.value - 1);
      data.value.SystemNotifications = data.value.SystemNotifications.filter(item => item.NotificationId !== notification.NotificationId);
      data.value.SystemTotalCnt = count;
      emit('count', Math.min(count + workCount.value, 1000));
      emit('refresh');
      return true;
    });
    if (!finished) return;
  } catch (error) {
    await reportBackendError(props.dialogs, error, messageFormat('ERROR', 'E_0003', '削除'));
  }
}
function screenName(work: WorkNotification) {
  const menu = notificationMenu(work.FunctionName);
  return menu === 'MenuHistory' && work.FunctionName ? work.FunctionName : CONST_VARIABLE.WORK_MENUS[menu].label;
}
function move(work: WorkNotification) {
  close();
  emit('move', work.WorkId, notificationMenu(work.FunctionName), work.HistoryId);
}
</script>

<template>
  <BaseDialog
    :close-on-escape="false"
    :model-value="modelValue && loaded"
    title="通知"
    title-icon="fas fa-bell"
    icon-color="#f39c12"
    size="DialogMedium NotificationDialog"
    centered-actions
    @update:model-value="close"
  >
    <div class="NotificationPanel">
      <div class="NotificationPanelSectionTitle">
        <i class="fas fa-bullhorn" />
        システムからのお知らせ ({{ systemCount }})
      </div>
      <div class="NotificationPanelSectionBody" role="region" aria-label="システムからのお知らせ" tabindex="0">
        <div
          v-for="notification in data.SystemNotifications"
          :key="notification.NotificationId"
          class="NotificationPanelItem"
        >
          <div
            class="NotificationPanelItemTitle"
            :title="notification.Title"
            role="button"
            tabindex="0"
            @click="dialogs.info(notification.Title, notification.Message, 'left')"
            @keydown.enter="dialogs.info(notification.Title, notification.Message, 'left')"
          >
            {{ notification.Title }}
          </div>
          <div class="NotificationPanelItemDate">
            {{ formatShortDate(notification.RegistDate) }}
          </div>
          <ButtonComponent unstyled
            type="button"
            class="NotificationPanelDismiss"
            title="削除"
            @click.stop="dismiss(notification)"
          >
            <i class="fas fa-times" />
          </ButtonComponent>
        </div>
        <div v-if="!systemCount" class="NotificationPanelEmpty">
          {{ messageFormat('INFO', 'I_0049') }}
        </div>
      </div>
      <div class="NotificationPanelSectionTitle">
        <i class="fas fa-history" />
        作品の更新 ({{ workCount }})
      </div>
      <div class="NotificationPanelSectionBody" role="region" aria-label="作品の更新" tabindex="0">
        <div
          v-for="work in data.WorkUpdateNotifications"
          :key="work.HistoryId"
          class="NotificationPanelItem"
          role="button"
          tabindex="0"
          @click="move(work)"
          @keydown.enter.prevent="move(work)"
          @keydown.space.prevent="move(work)"
        >
          <div class="NotificationPanelItemTitle" :title="work.WorkTitle">
            {{ work.WorkTitle }}
          </div>
          <span class="NotificationPanelItemDate">
            {{ screenName(work) }} · {{ work.Operation }}
          </span>
        </div>
        <div v-if="!workCount" class="NotificationPanelEmpty">
          {{ messageFormat('INFO', 'I_0050') }}
        </div>
      </div>
    </div>
    <template #actions>
      <ButtonComponent type="button" variant="CloseButton" @click="close">
        <i class="fas fa-times" />
        閉じる
      </ButtonComponent>
    </template>
  </BaseDialog>
</template>

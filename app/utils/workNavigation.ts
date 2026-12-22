import { CONST_VARIABLE } from '../config/Const';
import type { WorkMenuId } from '../types/workNavigation';

/** 未指定は作品共通情報。不正な指定は画面側で通知できるようnullで返す。 */
export function resolveWorkMenu(value: unknown): WorkMenuId | null {
  if (value === undefined || value === null || value === '') return 'MenuWorkInfo';
  if (typeof value !== 'string' || !Object.hasOwn(CONST_VARIABLE.WORK_MENUS, value)) return null;
  return value as WorkMenuId;
}

/** 個別画面による分岐を持たず、すべての作品内画面を同じ形式で遷移する。 */
export function workLocation(menu: WorkMenuId) {
  return { path: CONST_VARIABLE.DISPLAY_PATH.WORK, query: { menu } };
}

/** 履歴の機能名と現在の画面名が異なるものだけを変換する。 */
export function notificationMenu(name: string): WorkMenuId {
  const aliases = new Map<string, WorkMenuId>([
    ['経歴設定', 'MenuBiography'], ['年表設定', 'MenuTimeline'], ['年表詳細', 'MenuTimeline'],
    ['掛け合い', 'MenuExchange'], ['作中用語設定', 'MenuTerm'], ['作品情報更新', 'MenuWorkInfo'],
    ['プロジェクト参加', 'MenuParticipants'], ['参加URL発行', 'MenuParticipants'],
    ['ストーリー行', 'MenuStory'], ['プロット行', 'MenuPlot'], ['掛け合い行', 'MenuExchange'],
  ]);
  const menus = CONST_VARIABLE.WORK_MENUS;
  return aliases.get(name) ?? (Object.keys(menus) as WorkMenuId[]).find(id => menus[id].label === name) ?? 'MenuHistory';
}

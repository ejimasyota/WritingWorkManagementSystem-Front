/* ==========================================================
 * 認証管理共通処理
 * ----------------------------------------------------------
 * ・認証管理に関する共通機能を提供する
 * ----------------------------------------------------------
 * 更新履歴：
 *  - 2026-11-04 作成
 * ========================================================== */

/* ==========================================================
 * モジュールインポート
 * ========================================================== */
// 1. 定数
import { CONST_VARIABLE } from '../config/Const';

/** 
 * URLクエリの参加トークンをsessionStorageへ退避する
 */
export const stashPendingJoinToken = () => {
  /* ==========================================================
   * 事前定義
   * ========================================================== */
  // 1. URLクエリパラメータを解析
  const params = new URLSearchParams(window.location.search)
  // 2. 参加トークンを取得
  const token = params.get('token')

  /* ==========================================================
   * トークンが存在しない場合
   * ========================================================== */
  if (!token) {
    // 1. 処理終了
    return
  }

  /* ==========================================================
   * 参加トークンの退避処理
   * ========================================================== */
  // 1. sessionStorageへ参加トークンを退避
  sessionStorage.setItem('PendingJoinToken', token)

  /* ==========================================================
   * URLから参加トークンを削除
   * ========================================================== */
  // 1. クエリパラメータから参加トークンを削除
  params.delete('token')
  // 2. 残りのクエリパラメータを文字列に変換
  const query = params.toString()
  // 3. 参加トークンを除いたURLに置き換え
  window.history.replaceState(window.history.state, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash)
}

// 作品を開き直す場合も再ログイン後は作品一覧で選び直す。
// 任意のURLへの転送を許可せず、招待リンクは既存の参加処理に渡す。
export function loginDestination(lastPath: string | null, pendingJoin: boolean): string {
  const paths = CONST_VARIABLE.DISPLAY_PATH
  const path = lastPath?.replace(/\/$/, '')
  return pendingJoin || path === paths.MAIN || path === paths.WORK ? paths.MAIN : paths.PORTAL
}

export function consumeLoginDestination(): string {
  const key = CONST_VARIABLE.SESSION_KEY.LAST_PATH
  const destination = loginDestination(sessionStorage.getItem(key), !!sessionStorage.getItem('PendingJoinToken'))
  sessionStorage.removeItem(key)
  return destination
}

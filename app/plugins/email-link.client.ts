import { CONST_VARIABLE } from '../config/Const'
import { captureEmailLink } from '../utils/emailLink'

import { stashPendingJoinToken } from '../utils/auth'

export default defineNuxtPlugin({
  name: 'email-link',
  // Nuxtのルーターが初期URLを読み取る前に認証用フラグメントだけを取り出す。
  order: -100,
  setup() {
    // noopenerで起動された創作管理タブを識別。認証や作品選択には使用しない。
    if (window.location.pathname.replace(/\/$/, '') === CONST_VARIABLE.DISPLAY_PATH.MAIN
        && window.location.hash === '#portal') {
      sessionStorage.setItem(CONST_VARIABLE.SESSION_KEY.PORTAL_LAUNCH, '1')
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
    // 招待クエリも静的生成時のURL復元前に保存する。
    if (/^\/(login\/?)?$/.test(window.location.pathname)) stashPendingJoinToken()
    if (/\/login\/?$/.test(window.location.pathname)) captureEmailLink()
  },
})

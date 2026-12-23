import { captureEmailLink } from '../utils/emailLink'

export default defineNuxtPlugin({
  name: 'email-link',
  // Nuxtのルーターが初期URLを読み取る前に認証用フラグメントだけを取り出す。
  order: -100,
  setup() {
    if (/\/login\/?$/.test(window.location.pathname)) captureEmailLink()
  },
})

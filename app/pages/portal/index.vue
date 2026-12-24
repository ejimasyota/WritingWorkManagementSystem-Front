<template>
  <div class="desktop" @click="menu = false" @keydown.esc="menu = false">
    <template v-if="session">
      <main>

        <nav aria-label="デスクトップ">
          <button v-for="item in portalApps" :key="item.id" :aria-pressed="panel && !minimized && active.id === item.id"
            @click="choose(item)" @dblclick="launch">
            <img :src="item.icon" alt=""><span>{{ item.name }}</span>
          </button>
          <button @click="help = true"><img src="/images/portal/help.svg" alt=""><span>使い方</span></button>
        </nav>
        <section v-if="panel && !minimized" class="window raised" aria-labelledby="appTitle">
          <header>
            <img src="/images/portal/desk.svg" alt="">
            <h1>創作支援ポータル</h1>
            <button class="raised minimize" aria-label="最小化" @click="minimized = true"></button>
            <button class="raised close" aria-label="閉じる" @click="panel = false">×</button>
          </header>
          <div class="tabs">
            <button :aria-pressed="!instructions" @click="instructions = false">全般</button>
            <button :aria-pressed="instructions" @click="instructions = true">使い方</button>
          </div>
          <div class="sheet raised">
            <div class="intro">
              <img :src="active.icon" alt="">
              <h2 id="appTitle">{{ active.title }}</h2>
            </div>
            <ol v-if="instructions" class="guide">
              <li v-for="step in details" :key="step">{{ step }}</li>
            </ol>
            <template v-else>
              <dl>
                <dt>種類：</dt><dd>アプリケーション</dd>
                <dt>状態：</dt><dd>{{ active.path ? '利用可能' : '準備中' }}</dd>
              </dl>
              <p>{{ active.summary }}</p>
            </template>
          </div>
          <div class="commands">
            <button class="raised primary" :disabled="!active.path || auth.loggingOut.value" @click="launch">
              {{ active.path ? '起動' : '準備中' }}
            </button>
            <button class="raised" @click="panel = false">閉じる</button>
          </div>
        </section>
      </main>
      <footer>
        <div class="launcher" @click.stop>
          <button class="raised start" :aria-expanded="menu" @click="menu = !menu">
            <img src="/images/portal/desk.svg" alt="">スタート
          </button>
          <div v-if="menu" class="raised popup">
            <strong>創作支援ポータル</strong>
            <button v-for="item in portalApps" :key="item.id" @click="choose(item)">
              <img :src="item.icon" alt="">{{ item.name }}{{ item.path ? '' : '（準備中）' }}
            </button>
            <button @click="menu = false; help = true"><img src="/images/portal/help.svg" alt="">使い方</button>
          </div>
        </div>
        <button v-if="panel" class="raised task" :aria-pressed="!minimized" @click="minimized = !minimized"><img src="/images/portal/desk.svg" alt="">創作支援ポータル</button>
        <span class="account">{{ session.UserId }}</span>
        <button class="raised logout" :disabled="auth.loggingOut.value" @click="logout">ログアウト</button>
        <time>{{ time }}</time>
      </footer>
      <BaseDialog v-model="help" title="ポータルの使い方">
        <ol class="guide">
          <li>アイコンまたは「スタート」からアプリを選びます。</li>
          <li>「起動」で別のウィンドウやタブが開きます。アイコンのダブルクリックでも起動できます。</li>
          <li>創作管理の「終了」はログイン状態を維持します。全アプリからログアウトするには、各アプリで保存してからポータル下部の「ログアウト」を押してください。</li>
        </ol>
      </BaseDialog>
    </template>
    <PageDialogHost :dialogs="dialogs" />
  </div>
</template>

<script setup lang="ts">
/* ==========================================================
 * 1. モジュールインポート
 * ========================================================== */
/* ------------------------------
 * 1. vue関連
 * ------------------------------*/
// 1. vue関連
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

/* ------------------------------
 * 2. アプリケーション関連
 * ------------------------------*/
// 1.ポータル表示アプリケーション情報
import { portalApps } from '../../config/portalApps'
// 2. ダイアログ関連
import { usePageDialogs } from '../../composables/usePageDialogs'

/* ==========================================================
 * 2. ページ情報
 * ========================================================== */
/**
 * メタ情報を設定
 */
definePageMeta({ 
  // 1. ミドルウェア設定
  middleware: ['auth'], 
  requiresAuth: true 
})

/**
 * ヘッド情報を設定
 */
useHead({ title: '創作支援ポータル' })
const auth = useAuthSession()
const dialogs = usePageDialogs()
const active = ref<(typeof portalApps)[number]>(portalApps[0])
const panel = ref(true)
const menu = ref(false)
const instructions = ref(false)
const help = ref(false)
const minimized = ref(false)
const time = ref('')
const session = auth.user
const details = computed(() => active.value.steps)
let timer: ReturnType<typeof setInterval>
function updateClock() {
  time.value = new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', hour12: false })
}
onMounted(() => {
  updateClock()
  timer = setInterval(updateClock, 10000)
})
onBeforeUnmount(() => {
  clearInterval(timer)
})
watch(auth.identityVersion, () => {
  dialogs.cancelAll()
  menu.value = help.value = instructions.value = false
})
function choose(item: typeof active.value) {
  instructions.value = minimized.value = false
  active.value = item
  panel.value = true
  menu.value = false
}
function launch() {
  // アプリ側のauthミドルウェアが同一セッションを検証する。
  if (auth.authenticated.value && active.value.path) window.open(active.value.path + '/#portal', '_blank', 'noopener')
}
async function logout() {
  menu.value = false
  if (!await dialogs.confirm('開いているすべてのアプリからログアウトします。未保存の内容は失われます。よろしいですか？')) return
  try {
    await auth.logout()
  } catch {
    await dialogs.error('ログアウトできませんでした。接続を確認して、もう一度お試しください。')
  }
}
</script>



<style scoped>
/* デスクトップだけに適用する4色の立体枠。内外の境界を1pxずつ描く。 */
.desktop {
  --face:#c0c0c0; --hi:#fff; --mid:#dfdfdf; --shade:#808080; --lo:#000;
  --bar:#000080; --text:#000;
  height:100vh; height:100dvh; display:flex; flex-direction:column;
  color:var(--text); background:var(--desktop-background);
  font:13px/1.45 "MS UI Gothic","ＭＳ Ｐゴシック",Tahoma,sans-serif;
}
button {
  display:flex; align-items:center; justify-content:center; gap:4px;
  border:0; border-radius:0; font:inherit; color:inherit; background:none; cursor:pointer;
}
button:focus-visible { outline:1px dotted currentColor; outline-offset:-4px }
button:disabled { color:var(--shade); text-shadow:1px 1px var(--hi); cursor:default }
img { width:18px; image-rendering:pixelated }
.raised {
  color:var(--text); background:var(--face);
  box-shadow:inset 1px 1px var(--hi), inset -1px -1px var(--lo),
    inset 2px 2px var(--mid), inset -2px -2px var(--shade);
}
button.raised:active, .task[aria-pressed=true], .start[aria-expanded=true] {
  box-shadow:inset 1px 1px var(--lo), inset -1px -1px var(--hi),
    inset 2px 2px var(--shade), inset -2px -2px var(--mid);
}
main { flex:1; min-height:0; display:grid; place-items:center; position:relative; overflow:auto; padding:12px 98px }
nav { position:absolute; top:12px; left:4px; display:grid; gap:13px }
nav button { color:white; flex-direction:column; width:86px; min-height:66px; cursor:default }
nav img { width:40px }
nav span { border:1px solid transparent; padding:0 3px }
nav button:focus-visible span, nav button[aria-pressed=true] span { background:var(--bar); border:1px dotted white }
nav button:active img { filter:brightness(.7) }
.window { width:min(390px,100%); padding:4px; border:1px solid; border-color:var(--mid) var(--lo) var(--lo) var(--mid) }
header { display:flex; align-items:center; gap:3px; background:var(--bar); color:white; padding:3px }
h1 { font-size:14px; line-height:18px; margin-right:auto }
header button { width:19px; height:17px; font:bold 17px/1 Arial }
.minimize::before { content:''; width:9px; height:2px; background:var(--text); margin:7px 3px 0 0 }
.tabs { display:flex; align-items:flex-end; margin:13px 9px 0; height:25px }
.tabs button {
  height:23px; min-width:65px; padding:0 12px; background:var(--face);
  border:1px solid; border-color:var(--hi) var(--lo) transparent var(--hi);
  box-shadow:inset -1px 0 var(--shade); border-radius:3px 3px 0 0;
}
.tabs button[aria-pressed=true] { height:26px; position:relative; top:2px; padding-bottom:3px }
.sheet { margin:0 9px; padding:14px 18px; min-height:208px }
.intro { display:flex; align-items:center; gap:26px; padding-bottom:12px }
.intro img { width:40px; margin:0 7px }
h2 { font-size:14px; font-weight:normal; line-height:1.4 }
dl, .intro { border-bottom:1px solid var(--shade); box-shadow:0 1px var(--hi) }
dl { display:grid; grid-template-columns:80px 1fr; row-gap:4px; padding:14px 0 }
p,.guide { margin-top:14px; line-height:1.55 }
.guide { padding-left:20px }
.guide li+li { margin-top:5px }
.commands { padding:12px 9px 7px; display:flex; gap:8px; justify-content:flex-end }
.commands button { min-width:82px; min-height:26px }
.primary:enabled { outline:1px solid var(--lo) }
.primary:focus-visible { outline:1px dotted currentColor }
footer { display:flex; align-items:center; gap:5px; padding:4px 3px 3px; background:var(--face); box-shadow:inset 0 1px var(--mid),inset 0 2px var(--hi); position:relative }
footer button { height:27px; white-space:nowrap; padding:3px 8px }
.start, .task[aria-pressed=true] { font-weight:bold }
.launcher { position:relative }
.popup { position:absolute; bottom:calc(100% + 3px); left:0; min-width:238px; padding:4px 4px 4px 32px }
.popup strong { writing-mode:vertical-rl; position:absolute; inset:3px auto 3px 3px; background:var(--shade); color:white; padding:7px 5px; font-size:13px }
.popup button { width:100%; justify-content:flex-start; height:47px; gap:10px }
.popup img { width:32px }
.popup button:hover, .popup button:focus-visible { background:var(--bar); color:white }
.task { justify-content:flex-start; width:168px }
.task[aria-pressed=true] { background-image:repeating-conic-gradient(var(--mid) 0 25%,transparent 0 50%); background-size:2px 2px }
.account { margin-left:auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; padding:0 8px; font-size:12px }
time { border:1px solid; border-color:var(--shade) var(--hi) var(--hi) var(--shade); padding:4px 10px; min-width:65px; text-align:center }
@media(max-width:610px), (max-height:420px) {
  main { display:flex; flex-direction:column; justify-content:flex-start; padding:8px; gap:12px }
  nav { position:static; display:flex; gap:4px }
  .window { margin:auto 0 }
  .sheet { padding:12px }
  .task, .account { display:none }
  .logout { margin-left:auto }
  .minimize { display:none }
}
</style>

// 起動先は配布時に決めた同一サイト内のパスに限定。準備中はURLを持たない。
import { CONST_VARIABLE } from './Const'

export const portalApps = [
  {
    id: 'work', name: '創作管理', title: '創作管理システム',
    icon: '/images/portal/book.svg', path: CONST_VARIABLE.DISPLAY_PATH.MAIN,
    summary: '作品のアイデアから登場人物、世界観、プロットまで、ひとつの場所で整理できます。',
    steps: ['作品一覧で作品を選ぶか、新しい作品を登録します。', '作品を開き、左側のメニューから編集したい項目を選びます。', '設定やプロットを編集し、保存します。'],
  },
  {
    id: 'name', name: 'ネーム作成', title: 'ネームテンプレート作成',
    icon: '/images/portal/frames.svg', path: null,
    summary: '創作管理のプロットをページやコマに割り当て、漫画の構成を考えるためのツールです。',
    steps: ['作品とプロットの取り込み、コマ割りの編集、テンプレートの出力を予定しています。'],
  },
] as const

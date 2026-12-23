// 初回表示中にNuxtが静的HTMLのパスへ一時的に戻すため、ルーター起動前に退避する。
// トークンはこのページのメモリにだけ保持し、検証開始時に破棄する。
const pattern = /^#(register|reset)=([a-f0-9]{64})$/
let pending: RegExpMatchArray | null = null

export function captureEmailLink() {
  const match = window.location.hash.match(pattern)
  if (!match) return
  pending = match
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
}

export function hasEmailLink(hash: string) {
  return !!pending || pattern.test(hash)
}

export function takeEmailLink() {
  captureEmailLink()
  const match = pending
  pending = null
  return match
}

/** SVGを画像として埋め込み、図内の文字や画像をHTMLの要素として解釈させない。 */
export function relationHtml(title: string, svg: string) {
  const escaped = title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${escaped}</title>
<style>
body { margin: 0; color: #202733; background: white; font-family: sans-serif; }
h1 { margin: 0; padding: 16px 20px; font-size: 18px; border-bottom: 1px solid #ddd; overflow-wrap: anywhere; }
img { display: block; margin: 16px auto; }
@media print { img { max-width: 100%; height: auto; } }
</style>
</head>
<body>
<h1>${escaped}</h1>
<img alt="${escaped}の相関図" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">
</body>
</html>`;
}

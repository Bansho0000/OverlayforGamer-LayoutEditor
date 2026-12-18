<!-- SPDX-License-Identifier: GPL-2.0-or-later -->

# Overlay for Gamer カスタムレイアウトエディター（Web 版）

[English follows the Japanese.](#english)

OBS Studio 用プラグイン「Overlay for Gamer」の入力表示で使う**カスタムレイアウト**（`.ofg.json`）を、ブラウザで作るための画面です。

- ログイン不要。OBS が入っていない PC でも編集できます。
- 編集内容・開いたファイル・押したキーは**ブラウザの中だけ**で処理し、どこにも送信しません（ページを読み込んだ後は通信しません）。
- 公開先 URL：https://bansho0000.github.io/OverlayforGamer-LayoutEditor/（公開用リポジトリ `Bansho0000/OverlayforGamer-LayoutEditor` の GitHub Pages）

| 項目 | 内容 |
|---|---|
| エディターの版 | 0.3.0（`js/editor/version.js`） |
| 読み書きできるファイル | `.ofg.json` 形式版 1・2 を読み、形式版 2（スタイルとカラーを含む）で書き出します（詳しくは `Docs/custom-layout/format-v1.md` の第 12 章） |
| 読み込めるプラグイン | 形式版 2 に対応した版（v0.5.0 以降）。v0.4.0 は形式版 1 だけを読めます。v0.3.0 以前は読み込めません。パッドの追加ボタン（共有／マイク、タッチパッド押し込み、背面パドル。一覧に「（v0.6.0 以降）」と出る入力）を使った配置は v0.6.0 以降で読み込めます |
| 確認するブラウザ | PC 版の Chrome・Edge・Firefox（最新の安定版） |

## 使い方

1. 「はじめに」の画面で、新規作成（キーボード＋マウス／ゲームパッド）、テンプレート、ファイルを開く、のどれかを選びます。前回の下書きがあれば復元もできます。
2. 左の「部品一覧」の「部品を追加」で入力（キー・マウスボタン・ホイール・パッドのボタン）を並べます。同じ入力を複数の部品に使えます。
3. 部品をドラッグで動かします（グリッドに吸着。間隔は 1／4／8／16px、既定 8px）。四隅・辺の四角をドラッグすると大きさが変わります（16px 未満にはなりません）。右の欄で ID・入力・ラベル・文字サイズ・X・Y・幅・高さを直せます。「キーを押して割り当て」で、押したキーをそのまま入力にできます。
4. Shift／Ctrl を押しながらクリック、または空いている所をドラッグで複数選択し、上のボタンで整列・等間隔配置・複製・削除ができます。重なり順は左下のボタンで変えます。どの操作も「戻す」で 1 回ずつ戻せます。
5. 右の「見た目の確認」で通常版・透過版とカラー（53 色）、確認用背景（市松模様・白・黒）を切り替えます。「押下テスト」をオンにすると、実際のキーボード・マウス（ゲームパッド用のレイアウトではゲームパッド）で部品が光ります。スタイルとカラーは書き出すファイルに入り、OBS で読み込むとその見た目になります。確認用背景と押下テストは保存しません。
6. 「書き出す」で `.ofg.json` を保存します。初めて書き出したときに「OBS で読み込む手順」が出ます。

キーボードだけでも操作できます（「使い方・情報」に一覧があります）。主なもの：部品一覧で ↑↓、矢印キーで 1px 移動（Shift+矢印でグリッドの間隔）、Delete で削除、Ctrl+Z／Ctrl+Y、Ctrl+D で複製、Ctrl+S で書き出し、Ctrl+O で開く。

下書きはこの端末のブラウザ（`localStorage`）に自動保存します。別の端末には同期しません。ブラウザの設定で使えないときも、「開く」「書き出す」は使えます。

## 自分の PC で動かす（開発・確認用）

ES モジュールを使うので、`index.html` をダブルクリックで開くと動きません。簡単なサーバーを立てて開きます（Python が必要）。

**`web` フォルダで動かす場合**（プロジェクトのフォルダが `C:\Users\<名前>\Documents\OverlayforGamer` のとき）：

```powershell
cd C:\Users\<名前>\Documents\OverlayforGamer\web
python -m http.server 8000 --bind 127.0.0.1
```

ブラウザで `http://127.0.0.1:8000/` を開きます。止めるときは PowerShell で `Ctrl+C` を押します。

**サブパス（公開先のフォルダ名の下）で確かめる場合**：GitHub Pages ではリポジトリ名がサブパスになります（例：`/OFG-Editor/`）。公開するファイルだけを、その名前のフォルダに写してから、**1 つ上のフォルダ**でサーバーを立てます。

```powershell
cd C:\Users\<名前>\Documents\OverlayforGamer
New-Item -ItemType Directory -Force "$env:TEMP\ofg-site\OFG-Editor" | Out-Null
Copy-Item web\index.html, web\favicon.svg "$env:TEMP\ofg-site\OFG-Editor\"
Copy-Item web\css, web\js "$env:TEMP\ofg-site\OFG-Editor\" -Recurse -Force
cd "$env:TEMP\ofg-site"
python -m http.server 8000 --bind 127.0.0.1
```

ブラウザで `http://127.0.0.1:8000/OFG-Editor/` を開きます。ページの中の参照はすべて相対パスなので、どのサブパスでも動きます。

## テスト

Node.js（22 以降）が必要です。npm のパッケージは使いません。`web` フォルダで：

```powershell
cd C:\Users\<名前>\Documents\OverlayforGamer\web
node --test
```

| テスト | 確かめること |
|---|---|
| `tests/layout-format.test.js` | 共通サンプル（プラグインと同じ）の読み込み・書き出し |
| `tests/custom-data.test.js` | 入力表・テーマ・テンプレートの写しが元データと同じか |
| `tests/editor-state.test.js` | 戻す・やり直し、複製の ID、整列、等間隔、キャンバス縮小の拒否、ズームで保存値が変わらない |
| `tests/input-modes.test.js` | キー入力の 4 つの状態、IME、割り当て待ちの Delete、ホイール 120ms、US／JIS |
| `tests/render.test.js` | 通常版・透過版の形、小さい部品、ラベルの縮小・非表示、カラー ID |
| `tests/i18n.test.js` | 日英の文がそろっているか、エラー文に場所が入るか |
| `tests/roundtrip.test.js` | 開く → 何もしない → 書き出す を 10 回繰り返しても同じバイト列か、下書き |
| `tests/site.test.js` | 相対パスだけか、外部 URL・通信のコードがないか |
| `tests/version.test.js` | エディターの版、「（v0.6.0 以降）」の印、配置に必要なプラグインの版 |

## ファイルの構成

```text
web/
  index.html          画面
  favicon.svg
  css/editor.css
  js/app.js           画面と下の部品をつなぐ
  js/i18n.js          日英の文・エラー文
  js/ui/canvas-view.js  キャンバス（SVG）とドラッグ
  js/editor/          画面に依存しない部品（状態・キー入力・見た目・下書き・ファイル）
  js/format/          .ofg.json の読み書き（段階 1。プラグインと同じ判定）
  js/data/            入力表・テーマ・テンプレート（生成物。手で直さない）
  tests/              テスト（公開しない）
  package.json        テスト用（公開しない）
```

`js/data/` は `python dev/tools/custom-layout/make-custom-data.py` で作ります（プロジェクトのフォルダで実行）。

## 公開のしかた

公開先は、公開用リポジトリ `Bansho0000/OverlayforGamer-LayoutEditor` の GitHub Pages です（URL は上）。次の方針で公開します。

1. 公開する前に `node --test` がすべて合格することを確かめます。
2. **公開するのは `index.html`、`favicon.svg`、`css/`、`js/` だけ**です。`tests/`、`package.json`、`README.md`、テスト用のサンプルは入れません（上の「サブパスで確かめる場合」と同じ写し方で、写したフォルダの中身だけを公開します）。公開用リポジトリには、このほかに空のファイル `.nojekyll`（GitHub Pages に変換をさせず、そのまま公開させる目印）と、GitHub が作った `README.md` があります。
3. GitHub Pages の公開元（専用ブランチ、または GitHub Actions）に、そのフォルダの中身だけを置きます。
4. 公開したサブパスで日本語・英語の画面、テンプレート、開く・書き出すを確かめます（`Docs/custom-layout/stage3-manual-check.md`）。
5. 有料スキンの素材・利用者のファイル・テスト用の個人データが入っていないことを確かめます。

---

## English

The **custom layout editor** of the OBS Studio plugin "Overlay for Gamer". It makes `.ofg.json` layout files for the input overlay in your browser.

- No sign-in. Works on PCs without OBS.
- Your layout, the files you open and the keys you press are processed **only in your browser** and never sent anywhere (the page makes no connections after it has loaded).
- Public URL: https://bansho0000.github.io/OverlayforGamer-LayoutEditor/ (GitHub Pages of the public repository `Bansho0000/OverlayforGamer-LayoutEditor`).

| Item | Value |
|---|---|
| Editor version | 0.3.0 (`js/editor/version.js`) |
| Files | Reads `.ofg.json` format versions 1 and 2; exports format version 2, which includes the style and colour (see chapter 12 of `Docs/custom-layout/format-v1.md`) |
| Plugin | A version with format version 2 support (v0.5.0 or later). v0.4.0 reads format version 1 only. v0.3.0 and older cannot load these files. Layouts with the extra pad buttons (Share / Mic, touchpad click, back paddles; marked "(v0.6.0+)" in the lists) need v0.6.0 or later |
| Browsers | Current stable Chrome, Edge and Firefox on PC |

### How to use

1. In "Get started", choose a new layout (Keyboard + Mouse / Gamepad), a template or a file. A draft from last time can be restored there.
2. Use "Add element" to place inputs (keys, mouse buttons, wheel, gamepad buttons). One input can be used by several elements.
3. Drag elements to move them (snap to a 1 / 4 / 8 / 16 px grid, 8 px by default). Drag the squares on the corners and edges to resize (never below 16 px). On the right, change the ID, input, label, label size, X, Y, width and height. "Press a key to assign" uses the key you press.
4. Shift / Ctrl + click or drag on empty space to select several elements, then align, space evenly, duplicate or delete them. Change the drawing order with the buttons at the bottom left. Every operation is undone in one step.
5. Under "Preview", switch Standard / Liquid Glass, the colour (53 colours) and the preview background (checkerboard, white, black). Turn on "Press test" to light elements with your real keyboard and mouse (gamepad for gamepad layouts). The style and colour are saved in the exported file, and OBS shows that look when it loads the file. The preview background and the press test are not saved.
6. "Export" saves a `.ofg.json` file. The first export shows how to load it in OBS.

Keyboard only works too (see "Help & info"): Up/Down in the element list, arrow keys move by 1 px (Shift+arrows by the grid size), Delete, Ctrl+Z / Ctrl+Y, Ctrl+D, Ctrl+S to export, Ctrl+O to open.

A draft is saved automatically in this browser (`localStorage`) on this device only. If the browser blocks it, "Open" and "Export" still work.

### Running it locally

ES modules do not run from a double-clicked `index.html`. Start a small server (Python needed):

```powershell
cd C:\Users\<name>\Documents\OverlayforGamer\web
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/`. Press `Ctrl+C` to stop the server.

To check a sub path such as `/OFG-Editor/` (GitHub Pages uses the repository name), copy only the published files into a folder with that name and start the server one folder above it:

```powershell
cd C:\Users\<name>\Documents\OverlayforGamer
New-Item -ItemType Directory -Force "$env:TEMP\ofg-site\OFG-Editor" | Out-Null
Copy-Item web\index.html, web\favicon.svg "$env:TEMP\ofg-site\OFG-Editor\"
Copy-Item web\css, web\js "$env:TEMP\ofg-site\OFG-Editor\" -Recurse -Force
cd "$env:TEMP\ofg-site"
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/OFG-Editor/`. Every path in the page is relative, so any sub path works.

### Tests

Node.js 22 or later; no npm packages. In the `web` folder:

```powershell
node --test
```

### Publishing

The editor is published with GitHub Pages from the public repository `Bansho0000/OverlayforGamer-LayoutEditor` (URL above).

1. Make sure `node --test` passes.
2. Publish **only `index.html`, `favicon.svg`, `css/` and `js/`** — not `tests/`, `package.json`, `README.md` or test samples (copy them as in the sub path example above and publish that folder's contents). The public repository also holds an empty `.nojekyll` file (tells GitHub Pages to publish the files as they are) and the `README.md` that GitHub created.
3. Put that folder's contents on the GitHub Pages source (a dedicated branch or GitHub Actions).
4. Check both languages, the templates, opening and exporting under the published sub path (`Docs/custom-layout/stage3-manual-check.md`).
5. Make sure no paid skin material, user files or personal test data are included.

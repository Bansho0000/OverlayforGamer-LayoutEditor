// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Overlay for Gamer Contributors
//
// Japanese / English text of the editor (requirements W04) and the error
// messages built from error codes (Docs/custom-layout/format-v1.md 4.4).
// The parser returns only codes and locations, so switching the language
// never changes a result. No DOM here.

import { readJsonDocument } from './format/strict-json.js';
import { LIMITS } from './format/layout-format.js';

export const LANGUAGES = Object.freeze(['ja', 'en']);

const ja = {
  'app.title': 'Overlay for Gamer カスタムレイアウトエディター',
  'app.shortTitle': 'カスタムレイアウトエディター',
  'app.brandSub': 'カスタムレイアウト',
  'app.skip': '編集領域へ移動',
  'status.saved': '保存済み',
  'status.unsaved': '未保存',
  'status.unsavedHint': 'まだファイルに書き出していない変更があります',
  'tab.element': '選択部品',
  'tab.look': '見た目・設定',
  'mode.editShort': '編集',
  'mode.pressTestShort': '押下テスト',
  'quickAdd.title': 'クリックで追加',
  'quickAdd.all': 'すべてのキー一覧…',
  'quickAdd.allPad': 'すべてのボタン一覧…',
  'quickAdd.search': 'キーを検索して即追加…',
  'quickAdd.searchPad': 'ボタンを検索して即追加…',
  'quickAdd.noMatch': '一致する入力がありません',
  'btn.pressAdd': 'キーを押して追加',
  'btn.pressAddPad': 'ボタンを押して追加',
  'tip.pressAdd': 'キーボードやマウスを押した入力をそのまま追加',
  'tip.pressAddPad': 'ゲームパッドを押したボタンをそのまま追加',
  'addAssign.bannerKm': '追加したいキーを押してください（マウスはこの枠内でクリック・ホイール）',
  'addAssign.bannerPad': '追加したいゲームパッドのボタンを押してください',
  'addAssign.bannerNote': 'Esc で中止 · Esc や Windows キーは「すべてのキー一覧」から追加できます',
  'picker.title': 'すべてのキーから追加',
  'picker.titlePad': 'すべてのボタンから追加',
  'picker.sub': 'クリックしたキーをそのままキャンバスに追加します（続けていくつでも選べます）',
  'picker.allGroups': 'すべて',
  'picker.addedCount': '{n} 個追加しました',
  'picker.done': '完了',
  'start.title': 'レイアウトをはじめよう',
  'start.sub': 'テンプレートを選ぶか、好きなキーを並べて OBS 用の配置を作成します',
  'start.templates': 'テンプレートから始める',
  'start.blankKm': '空から作る（キーマウ）',
  'start.blankPad': '空から作る（ゲームパッド）',
  'start.openFile': '.ofg.json を開く',
  'start.dropHint': 'または .ofg.json ファイルを画面にドロップ',
  'start.draftTitle': '前回の続きから再開',
  'start.draftMeta': '{time} 保存 · 部品 {n} 個',
  'canvas.emptyTitle': '部品がありません',
  'canvas.emptyAction': 'テンプレートを選ぶ',
  'canvas.emptyOr': '左のキーを押して追加するか、.ofg.json をドロップ',
  'canvas.dropOverlay': '.ofg.json をドロップして開く',
  'zoom.fit': '画面に合わせる',
  'preview.badge': 'ファイルに保存',
  'preview.badgeTip': 'スタイルとカラーは書き出すファイルに入ります。OBS で読み込むとこの見た目になります（OBS で変えることもできます）',
  'field.gridShort': '吸着',
  'field.order': '重なり順',
  'field.align': '整列・等間隔',
  'field.position': '位置とサイズ',
  'field.advanced': '詳細',
  'field.auto': '自動',
  'field.exportDisabledTip': '部品を 1 つ以上追加すると書き出せます',
  'footer.local': 'ブラウザ内完結',
  'footer.localTip': '編集内容やキー入力はこのブラウザの中だけで処理し、外部に送信しません',
  'btn.sampleShort': '押して発光テスト',
  'btn.pressTestStop': 'テスト終了',
  'sel.noneShort': 'キャンバスか左の一覧から部品を選んでください',
  'sel.multiShort': '{n} 個を選択中',
  'device.short.keyboardMouse': 'キーマウ',
  'device.short.gamepad': 'パッド',
  'toolbar.label': 'ツールバー',
  'toolbar.file': 'ファイル',
  'toolbar.history': '履歴',
  'toolbar.edit': '編集',
  'toolbar.arrange': '整列',
  'toolbar.zoom': '表示倍率',
  'btn.new': '新規',
  'btn.template': 'テンプレート',
  'btn.open': '開く',
  'btn.export': '書き出す',
  'btn.undo': '戻す',
  'btn.redo': 'やり直し',
  'btn.duplicate': '複製',
  'btn.delete': '削除',
  'btn.help': '使い方・情報',
  'btn.close': '閉じる',
  'btn.cancel': 'キャンセル',
  'btn.create': '作成',
  'btn.add': '部品を追加',
  'btn.assign': 'キーを押して割り当て',
  'btn.assignPad': 'ボタンを押して割り当て',
  'btn.applyCanvas': 'サイズを変更',
  'btn.applyShort': '適用',
  'field.canvasSize': 'キャンバスサイズ',
  'btn.sample': '押している間、光り方を確認',
  'btn.pressTest': '押下テスト',
  'btn.restoreDraft': '下書きを復元',
  'btn.discardDraft': '下書きを捨てる',
  'btn.exportFirst': '書き出してから続ける',
  'btn.discard': '変更を捨てて続ける',
  'btn.obsSteps': 'OBS で読み込む手順',
  'tip.new': '新しいレイアウトを作る',
  'tip.template': '標準テンプレートから作る',
  'tip.open': '.ofg.json ファイルを開く (Ctrl+O)',
  'tip.export': '.ofg.json ファイルとして書き出す (Ctrl+S)',
  'tip.undo': '元に戻す (Ctrl+Z)',
  'tip.redo': 'やり直す (Ctrl+Y / Ctrl+Shift+Z)',
  'tip.duplicate': '選んだ部品を複製 (Ctrl+D)',
  'tip.delete': '選んだ部品を削除 (Delete)',
  'align.left': '左揃え',
  'align.hcenter': '左右中央',
  'align.right': '右揃え',
  'align.top': '上揃え',
  'align.vcenter': '上下中央',
  'align.bottom': '下揃え',
  'distribute.horizontal': '横に等間隔',
  'distribute.vertical': '縦に等間隔',
  'zoom.out': '縮小表示',
  'zoom.in': '拡大表示',
  'zoom.reset': '100% に戻す',
  'zoom.note': '表示倍率を変えても、保存する座標は変わりません。',
  'lang.label': '言語',
  'panel.layout': 'レイアウト',
  'panel.elements': '部品一覧',
  'panel.selection': '選択した部品',
  'panel.preview': '見た目の確認',
  'field.name': 'レイアウト名',
  'field.device': '機器',
  'field.canvasWidth': 'キャンバスの幅',
  'field.canvasHeight': 'キャンバスの高さ',
  'field.grid': 'グリッドに吸着',
  'field.gridSize': 'グリッドの間隔',
  'field.addInput': '追加する入力',
  'field.id': 'ID',
  'field.shape': '形状',
  'shape.rect': '四角',
  'shape.circle': '丸',
  'field.input': '入力',
  'field.label': 'ラベル',
  'field.labelSizeAuto': '文字サイズを自動にする',
  'field.labelSize': '文字サイズ (px)',
  'field.x': 'X',
  'field.y': 'Y',
  'field.width': '幅',
  'field.height': '高さ',
  'field.style': 'スタイル',
  'field.color': 'カラー',
  'field.background': '確認用背景',
  'field.keyboardLayout': 'キーボード配列',
  'field.layoutName': '名前',
  'bg.checker': '市松模様',
  'bg.white': '白',
  'bg.black': '黒',
  'elements.count': '{n} / 256 個',
  'elements.empty': '部品がありません。「部品を追加」か、テンプレートから始めてください。',
  'elements.orderHint': '番号が大きいほど手前に描かれます。',
  'elements.listLabel': '部品一覧（矢印キーで選択、Shift+矢印で追加選択、Space で切り替え）',
  'order.front': '最前面へ',
  'order.forward': '前面へ',
  'order.backward': '背面へ',
  'order.back': '最背面へ',
  'warn.labelHidden': 'ラベルが小さすぎて表示されません（100% 表示時）。部品を大きくするか、ラベルを短くするか、文字サイズを小さくしてください。',
  'warn.small': '推奨最小サイズ（16px）より小さい部品です。',
  'warn.labelHiddenShort': 'ラベル非表示',
  'warn.smallShort': '16px 未満',
  'sel.none': '部品を選ぶと、ここで設定を変えられます。キャンバスか部品一覧で選んでください。',
  'sel.multi': '{n} 個の部品を選択中です。整列・等間隔・複製・削除・重なり順の変更ができます。',
  'sel.inputNote': 'ブラウザで取れないキー（Windows キーなど）は一覧から選んでください。',
  'sel.inputNotePad': 'ブラウザで取れないボタン（HOME ボタンなど）は一覧から選んでください。',
  'sel.notCapturable': '（一覧からのみ）',
  'sel.minPlugin': '（v{v} 以降）',
  'sel.sampleNote': '同じ入力の部品はすべて一緒に光ります。',
  'preview.note': 'スタイルとカラーは書き出すファイルに入ります（OBS で変えることもできます）。確認用背景・押下状態は保存しません。',
  'preview.paidNote': '有料スキンは従来どおり固定レイアウトで利用できます。カスタム配置では無料の通常版・透過版を使用します。',
  'preview.kbNote': '押下テストと「キーを押して割り当て」で、押したキーをどの入力として扱うかに使います。',
  'preview.pressTestNote': 'オンの間、実際のキーボード・マウス（ゲームパッド用のレイアウトではゲームパッド）の入力で部品が光ります。',
  'mode.edit': '通常編集',
  'mode.assign': 'キー割り当て待ち',
  'mode.pressTest': '押下テスト中',
  'mode.text': '文字・数値の入力中',
  'mode.label': '状態',
  'assign.bannerKm': '割り当てる入力を押してください：キーボードのキー、またはこの枠の中でマウスのボタン・ホイール。',
  'assign.bannerPad': '割り当てるゲームパッドのボタンを押してください。',
  'assign.bannerNote': 'Esc か「キャンセル」で中止します。Esc や Windows キーなどは「入力」の一覧から選んでください。',
  'assign.zone': 'ここでマウスのボタンを押すか、ホイールを回す',
  'pressTest.bannerKm': '実キーボード・マウスを押して光り方を確認（Esc で終了）',
  'pressTest.bannerPad': 'ゲームパッドのボタンを押して光り方を確認（Esc で終了）',
  'pressTest.on': 'オン',
  'pressTest.off': 'オフ',
  'msg.assigned': '部品「{id}」に「{input}」を割り当てました。',
  'msg.unmapped': 'このキーは識別できないため割り当てません。「入力」の一覧から選んでください。',
  'msg.jisUnsupported': '「{legend}」キーはプラグインが判別できないため使えません。ほかのキーを選んでください。',
  'msg.needPad': 'このレイアウトはゲームパッド用です。ゲームパッドのボタンを押してください。',
  'msg.assignCancelled': 'キーの割り当てを中止しました。',
  'msg.assignNeedsOne': '割り当てる部品を 1 つだけ選んでください。',
  'msg.pressTestStarted': '押下テストを始めました。',
  'msg.pressTestStopped': '押下テストを終了しました。',
  'msg.modeEndedByFocus': '入力欄を選んだので「{mode}」を終了しました。',
  'msg.modeEndedByBlur': 'ウィンドウから離れたので、キーの割り当てを中止しました。',
  'msg.exported': '「{file}」を書き出しました。',
  'msg.opened': '「{file}」を開きました。',
  'msg.openedLookMissing': '「{file}」を開きました。ファイルの見た目（{style}・{color}）の一部はこのエディターにないため、使える見た目で表示しています。',
  'msg.templateLoaded': 'テンプレート「{name}」から作成しました。',
  'msg.newCreated': '新しいレイアウトを作成しました。',
  'msg.draftRestored': '下書きを復元しました。',
  'msg.draftDiscarded': '下書きを捨てました。',
  'msg.added': '部品「{id}」を追加しました。',
  'msg.deleted': '{n} 個の部品を削除しました。',
  'msg.duplicated': '{n} 個の部品を複製しました。',
  'msg.undone': '元に戻しました。',
  'msg.redone': 'やり直しました。',
  'msg.nothingToUndo': '元に戻せる操作はありません。',
  'msg.nothingToRedo': 'やり直せる操作はありません。',
  'msg.belowRecommended': '部品が推奨最小サイズ（16px）より小さくなりました。',
  'msg.draftUnavailable': 'このブラウザでは下書きの自動保存が使えません。こまめに「書き出す」でファイルに保存してください。',
  'msg.draftSaved': '下書きをこの端末に自動保存しました（{time}）。',
  'msg.draftOff': '下書きの自動保存：使えません（ファイルへの書き出しは使えます）',
  'msg.draftBroken': '前回の下書きは読めなかったため使いません。',
  'msg.languageChanged': '表示言語を日本語にしました。',
  'error.title.open': 'ファイルを開けませんでした',
  'error.title.export': '書き出せませんでした',
  'error.title.edit': '変更できませんでした',
  'dlg.start.title': 'はじめに',
  'dlg.start.lead': '作り方を選んでください。ログインは不要です。編集内容はこのブラウザの中だけで処理し、どこにも送信しません。',
  'dlg.start.draft': '前回の下書き（{time} 保存、部品 {n} 個）がこの端末に残っています。',
  'dlg.start.newKm': 'キーボード＋マウスで新規作成',
  'dlg.start.newPad': 'ゲームパッドで新規作成',
  'dlg.start.close': 'このまま空のレイアウトで始める',
  'dlg.new.title': '新規作成',
  'dlg.new.lead': '1 つのレイアウトでは「キーボード＋マウス」か「ゲームパッド」のどちらかを使います。両方を映すときは、OBS で入力表示ソースを 2 つ使います。',
  'dlg.template.title': 'テンプレートから作成',
  'dlg.template.item': '{device}・部品 {n} 個・{w}×{h}',
  'dlg.confirm.title': '保存していない変更があります',
  'dlg.confirm.body': '今の配置はまだファイルに書き出していません。このまま続けると、今の変更は失われます（端末内の下書きも新しい内容で上書きされます）。',
  'dlg.obs.title': 'OBS で読み込む手順',
  'dlg.obs.step1': 'OBS で「Overlay for Gamer（入力表示）」ソースのプロパティを開きます（ソースをダブルクリック）。',
  'dlg.obs.step2': '表示モードを「カスタム」に切り替えます。',
  'dlg.obs.step3': '「ファイルを読み込む」で、書き出した .ofg.json ファイルを選びます。',
  'dlg.obs.step4': 'スタイルとカラーは、ファイルに入っている見た目に切り替わります。OBS で変えることもできます。',
  'dlg.obs.step5': '「OK」を押して確定します。通常の表示を確かめてから配信・録画を始めてください。',
  'dlg.obs.requires': 'カスタム配置の読み込みには、対応したプラグイン（{plugin}）が必要です。v{old} 以前のプラグインでは読み込めないので、プラグインを更新してください。',
  'dlg.obs.offline': 'OBS での読み込み・表示・配信に、このサイトへの接続は必要ありません。',
  'dlg.help.title': '使い方と情報',
  'help.basics': '基本の流れ',
  'help.basics1': '「新規」か「テンプレート」で始め、「部品を追加」で入力を並べます。',
  'help.basics2': '部品をドラッグで動かし、右の欄で位置・大きさ・ラベル・入力を数値や一覧で直します。角の四角をドラッグすると大きさが変わります。',
  'help.basics3': '「見た目の確認」で通常版・透過版とカラーを切り替え、押下テストで光り方を確かめます。',
  'help.basics4': '「書き出す」で .ofg.json ファイルを保存し、OBS で読み込みます。',
  'help.keys': 'キーボード操作',
  'help.key1': 'Tab で各欄を移動します。部品一覧では ↑↓ で選択、Shift+↑↓ で追加選択、Space で選択の切り替え。',
  'help.key2': '部品を選んだ状態で：矢印キーで 1px 移動（Shift+矢印でグリッドの間隔）、Delete で削除、Ctrl+D で複製、Esc で選択解除、Ctrl+A ですべて選択。',
  'help.key3': 'Ctrl+Z で戻す、Ctrl+Y（または Ctrl+Shift+Z）でやり直し、Ctrl+S で書き出し、Ctrl+O でファイルを開く。',
  'help.about': 'この画面について',
  'help.privacy': '編集内容・開いたファイル・押したキーは、このブラウザの中だけで処理し、どこにも送信・記録しません。下書きはこの端末のブラウザにだけ保存されます（別の端末には同期しません）。',
  'help.compat': '形式版 1 の .ofg.json だけを読み書きします。新しい形式版のファイルは開けないので、新しいエディターを使ってください。',
  'help.draft': 'ブラウザの設定によっては下書きの自動保存が使えません。その場合も「開く」「書き出す」は使えます。',
  'version.editor': 'エディター v{v}',
  'version.format': '形式版 {v}',
  'version.plugin': '対応プラグイン：{p}',
  'version.pluginPlanned': 'v{v} 以降（予定・未公開）',
  'version.pluginReleased': 'v{v} 以降',
  'footer.privacy': '編集内容はこのブラウザの中だけで処理し、送信しません。',
  'canvas.label': '編集領域（キャンバス）',
  'device.keyboardMouse': 'キーボード＋マウス',
  'device.gamepad': 'ゲームパッド',
  'group.letter': '英字',
  'group.digit': '数字（上段）',
  'group.function': 'ファンクションキー',
  'group.main': '主要キー',
  'group.modifier': '修飾キー',
  'group.navigation': '移動・編集キー',
  'group.system': 'システムキー',
  'group.numpad': 'テンキー',
  'group.symbol': '記号キー',
  'group.japanese': '日本語キー',
  'group.mouseButton': 'マウスボタン',
  'group.mouseWheel': 'マウスホイール',
  'group.padFace': '右側のボタン',
  'group.padShoulder': 'ショルダー',
  'group.padTrigger': 'トリガー',
  'group.padCenter': '中央のボタン',
  'group.padStick': 'スティック押し込み',
  'group.padDpad': '十字キー',
  'group.padArcadeStick': 'アケコンレバー',
  'group.padExtra': '追加ボタン',
  // Locations in error messages
  'where.root': 'ファイル全体',
  'where.formatVersion': '形式版（formatVersion）',
  'where.name': 'レイアウト名（name）',
  'where.device': '機器（device）',
  'where.style': 'スタイル（style）',
  'where.color': 'カラー（color）',
  'where.canvasWidth': 'キャンバスの幅（width）',
  'where.canvasHeight': 'キャンバスの高さ（height）',
  'where.elements': '部品の一覧（elements）',
  'where.element': '{n} 番目の部品',
  'where.elementWithId': '{n} 番目の部品（ID：{id}）',
  'where.member': '項目「{name}」',
  'where.join': '{element}の{field}',
  'where.offset': '{line} 行 {col} 列目',
  'field.member.id': 'ID（id）',
  'field.member.type': '種類（type）',
  'field.member.shape': '形状（shape）',
  'field.member.input': '入力（input）',
  'field.member.label': 'ラベル（label）',
  'field.member.labelSize': 'ラベルの文字サイズ（labelSize）',
  'field.member.x': 'X 座標（x）',
  'field.member.y': 'Y 座標（y）',
  'field.member.width': '幅（width）',
  'field.member.height': '高さ（height）',
  'type.integer': '整数',
  'type.string': '文字列',
  'type.array': '配列',
  'type.object': 'オブジェクト',
  'error.tail.file': '元のファイル、今の配置、保存していない編集はそのままです。',
  'error.tail.edit': '入力した値は反映していません。',
  // Error messages (format-v1.md 4.4; editor-only codes at the end)
  'error.FILE_TOO_LARGE': 'ファイルが大きすぎます（1 MiB まで）。正しい .ofg.json か確かめてください。',
  'error.BOM_DUPLICATE': 'ファイルの先頭に BOM が 2 個以上あります。UTF-8 で保存し直してください。',
  'error.UTF8_INVALID': '{where}に UTF-8 として読めない文字があります。UTF-8 で保存し直してください。',
  'error.JSON_SYNTAX': '{where}の JSON の書き方が正しくありません。',
  'error.JSON_UNEXPECTED_END': 'ファイルが途中で終わっています。保存が最後まで終わっているか確かめてください。',
  'error.JSON_TRAILING_DATA': '{where}の後ろに余分な文字があります。',
  'error.JSON_INVALID_NUMBER': '{where}の数値の書き方が正しくありません。',
  'error.JSON_INVALID_ESCAPE': '{where}の文字列で「\\」の使い方が正しくありません。',
  'error.JSON_LONE_SURROGATE': '{where}の文字列に、対になっていない \\u の文字があります。',
  'error.JSON_CONTROL_CHAR': '{where}の文字列に、改行やタブがそのまま入っています。',
  'error.JSON_TOO_DEEP': '{where}の入れ子が深すぎます。',
  'error.MISSING_FIELD': '{where}がありません。',
  'error.TYPE_MISMATCH': '{where}の種類が違います（{type}で書いてください）。',
  'error.NUMBER_FORMAT': '{where}は半角の整数で書いてください（小数・指数・マイナスは使えません）。',
  'error.UNSUPPORTED_VERSION': 'このファイルは形式版 {value} です。この版が読めるのは形式版 1・2 です。新しいエディター／プラグインで開いてください。',
  'error.UNKNOWN_FIELD': '{where}はこの形式版にない項目です。',
  'error.UNKNOWN_DEVICE': '機器「{value}」には対応していません（キーボード＋マウス／ゲームパッド）。',
  'error.UNKNOWN_ELEMENT_TYPE': '{where}の部品の種類「{value}」には対応していません。',
  'error.UNKNOWN_SHAPE': '{where}の形状「{value}」には対応していません（rect／circle）。',
  'error.UNKNOWN_INPUT': '{where}の入力「{value}」は登録されていません。一覧から選び直してください。',
  'error.DUPLICATE_KEY': '{where}が 2 回書かれています。',
  'error.DUPLICATE_ID': '{where}の ID「{value}」がほかの部品と同じです。',
  'error.OUT_OF_RANGE': '{where}は {min}〜{max} にしてください。',
  'error.OUT_OF_CANVAS.right': '{where}が右端を超えています。位置か幅を小さくしてください。',
  'error.OUT_OF_CANVAS.bottom': '{where}が下端を超えています。位置か高さを小さくしてください。',
  'error.STRING_LENGTH': '{where}は {min}〜{max} 文字にしてください。',
  'error.CONTROL_CHAR': '{where}に改行・タブなどは使えません。',
  'error.INVALID_ID': '{where}の ID には半角英数字・「-」・「_」だけを使えます。',
  'error.INPUT_DEVICE_MISMATCH': '{where}の入力「{value}」はこのレイアウトの機器では使えません。',
  'error.ELEMENTS_EMPTY': '部品が 1 つもありません。部品を追加してから適用・書き出してください。',
  'error.TOO_MANY_ELEMENTS': '部品が多すぎます（256 個まで）。',
  'error.RENDER_LIMIT_EXCEEDED': '表示に必要なメモリが上限を超えます。大きさ (%) を下げるか、部品を小さくしてください。',
  'error.RENDER_FAILED': '表示の準備に失敗しました。大きさ (%) を下げてもう一度試してください。',
  'error.IO_READ_FAILED': 'ファイルを読めませんでした。場所と権限を確かめてください。',
  'error.IO_WRITE_FAILED': 'ファイルを保存できませんでした。保存先と空き容量を確かめてください。元のファイルは変わっていません。',
  'error.CANVAS_SHRINK_BLOCKED.right': 'キャンバスを {width}×{height} にすると、{where}が右端からはみ出します。先にその部品を動かすか小さくしてください。',
  'error.CANVAS_SHRINK_BLOCKED.bottom': 'キャンバスを {width}×{height} にすると、{where}が下端からはみ出します。先にその部品を動かすか小さくしてください。',
  'error.NOTHING_SELECTED': '部品を選んでください。',
  'error.NEED_TWO': '整列するには部品を 2 つ以上選んでください。',
  'error.NEED_THREE': '等間隔に並べるには部品を 3 つ以上選んでください。',
};

const en = {
  'app.title': 'Overlay for Gamer Custom Layout Editor',
  'app.shortTitle': 'Custom Layout Editor',
  'app.brandSub': 'Custom Layout',
  'app.skip': 'Skip to the editing area',
  'status.saved': 'Saved',
  'status.unsaved': 'Unsaved',
  'status.unsavedHint': 'Some changes are not exported to a file yet',
  'tab.element': 'Element',
  'tab.look': 'Style & Canvas',
  'mode.editShort': 'Edit',
  'mode.pressTestShort': 'Press test',
  'quickAdd.title': 'Quick add',
  'quickAdd.all': 'Browse all keys…',
  'quickAdd.allPad': 'Browse all buttons…',
  'quickAdd.search': 'Search & click to add…',
  'quickAdd.searchPad': 'Search & click to add…',
  'quickAdd.noMatch': 'No matching inputs',
  'btn.pressAdd': 'Press a key to add',
  'btn.pressAddPad': 'Press a button to add',
  'tip.pressAdd': 'Press any real key or mouse button to add it right away',
  'tip.pressAddPad': 'Press any gamepad button to add it right away',
  'addAssign.bannerKm': 'Press the key to add (or click / scroll inside the box below for mouse)',
  'addAssign.bannerPad': 'Press the gamepad button to add',
  'addAssign.bannerNote': 'Esc to cancel · Choose Esc or Windows keys from "Browse all keys"',
  'picker.title': 'Add from all keys',
  'picker.titlePad': 'Add from all buttons',
  'picker.sub': 'Click any keycap to add it straight to the canvas — add as many as you like',
  'picker.allGroups': 'All',
  'picker.addedCount': 'Added {n}',
  'picker.done': 'Done',
  'start.title': 'Start a layout',
  'start.sub': 'Pick a template or place your own keys to build an OBS overlay',
  'start.templates': 'Start from a template',
  'start.blankKm': 'Blank (Keyboard + Mouse)',
  'start.blankPad': 'Blank (Gamepad)',
  'start.openFile': 'Open .ofg.json',
  'start.dropHint': 'or drop a .ofg.json file anywhere on the window',
  'start.draftTitle': 'Resume your last draft',
  'start.draftMeta': 'Saved {time} · {n} elements',
  'canvas.emptyTitle': 'No elements yet',
  'canvas.emptyAction': 'Choose a template',
  'canvas.emptyOr': 'Click a key on the left or drop a .ofg.json file',
  'canvas.dropOverlay': 'Drop .ofg.json to open',
  'zoom.fit': 'Fit to view',
  'preview.badge': 'Saved in the file',
  'preview.badgeTip': 'The style and colour are saved in the exported file. OBS shows this look when it loads the file (you can still change it in OBS)',
  'field.gridShort': 'Snap',
  'field.order': 'Order',
  'field.align': 'Align & distribute',
  'field.position': 'Position & size',
  'field.advanced': 'Advanced',
  'field.auto': 'Auto',
  'field.exportDisabledTip': 'Add at least one element to export',
  'footer.local': 'Local only',
  'footer.localTip': 'Your layout and key presses stay in this browser and are never sent anywhere',
  'btn.sampleShort': 'Hold to test glow',
  'btn.pressTestStop': 'Stop test',
  'sel.noneShort': 'Select an element on the canvas or list',
  'sel.multiShort': '{n} selected',
  'device.short.keyboardMouse': 'KB + Mouse',
  'device.short.gamepad': 'Gamepad',
  'toolbar.label': 'Toolbar',
  'toolbar.file': 'File',
  'toolbar.history': 'History',
  'toolbar.edit': 'Edit',
  'toolbar.arrange': 'Arrange',
  'toolbar.zoom': 'Zoom',
  'btn.new': 'New',
  'btn.template': 'Template',
  'btn.open': 'Open',
  'btn.export': 'Export',
  'btn.undo': 'Undo',
  'btn.redo': 'Redo',
  'btn.duplicate': 'Duplicate',
  'btn.delete': 'Delete',
  'btn.help': 'Help & info',
  'btn.close': 'Close',
  'btn.cancel': 'Cancel',
  'btn.create': 'Create',
  'btn.add': 'Add element',
  'btn.assign': 'Press a key to assign',
  'btn.assignPad': 'Press a button to assign',
  'btn.applyCanvas': 'Resize canvas',
  'btn.applyShort': 'Apply',
  'field.canvasSize': 'Canvas size',
  'btn.sample': 'Hold to preview pressed',
  'btn.pressTest': 'Press test',
  'btn.restoreDraft': 'Restore draft',
  'btn.discardDraft': 'Discard draft',
  'btn.exportFirst': 'Export, then continue',
  'btn.discard': 'Discard changes and continue',
  'btn.obsSteps': 'How to load it in OBS',
  'tip.new': 'Create a new layout',
  'tip.template': 'Start from a standard template',
  'tip.open': 'Open a .ofg.json file (Ctrl+O)',
  'tip.export': 'Export as a .ofg.json file (Ctrl+S)',
  'tip.undo': 'Undo (Ctrl+Z)',
  'tip.redo': 'Redo (Ctrl+Y / Ctrl+Shift+Z)',
  'tip.duplicate': 'Duplicate the selected elements (Ctrl+D)',
  'tip.delete': 'Delete the selected elements (Delete)',
  'align.left': 'Align left',
  'align.hcenter': 'Align centres horizontally',
  'align.right': 'Align right',
  'align.top': 'Align top',
  'align.vcenter': 'Align centres vertically',
  'align.bottom': 'Align bottom',
  'distribute.horizontal': 'Space evenly across',
  'distribute.vertical': 'Space evenly down',
  'zoom.out': 'Zoom out',
  'zoom.in': 'Zoom in',
  'zoom.reset': 'Back to 100%',
  'zoom.note': 'Zooming never changes the saved coordinates.',
  'lang.label': 'Language',
  'panel.layout': 'Layout',
  'panel.elements': 'Elements',
  'panel.selection': 'Selected element',
  'panel.preview': 'Preview',
  'field.name': 'Layout name',
  'field.device': 'Device',
  'field.canvasWidth': 'Canvas width',
  'field.canvasHeight': 'Canvas height',
  'field.grid': 'Snap to grid',
  'field.gridSize': 'Grid size',
  'field.addInput': 'Input to add',
  'field.id': 'ID',
  'field.shape': 'Shape',
  'shape.rect': 'Square',
  'shape.circle': 'Circle',
  'field.input': 'Input',
  'field.label': 'Label',
  'field.labelSizeAuto': 'Automatic label size',
  'field.labelSize': 'Label size (px)',
  'field.x': 'X',
  'field.y': 'Y',
  'field.width': 'Width',
  'field.height': 'Height',
  'field.style': 'Style',
  'field.color': 'Colour',
  'field.background': 'Preview background',
  'field.keyboardLayout': 'Keyboard layout',
  'field.layoutName': 'Name',
  'bg.checker': 'Checkerboard',
  'bg.white': 'White',
  'bg.black': 'Black',
  'elements.count': '{n} / 256',
  'elements.empty': 'No elements yet. Use "Add element" or start from a template.',
  'elements.orderHint': 'Higher numbers are drawn in front.',
  'elements.listLabel': 'Elements (arrow keys select, Shift+arrows add to the selection, Space toggles)',
  'order.front': 'Bring to front',
  'order.forward': 'Bring forward',
  'order.backward': 'Send backward',
  'order.back': 'Send to back',
  'warn.labelHidden': 'The label is too small to show (at 100%). Make the element bigger, the label shorter or the label size smaller.',
  'warn.small': 'Smaller than the recommended minimum size (16 px).',
  'warn.labelHiddenShort': 'label hidden',
  'warn.smallShort': 'under 16 px',
  'sel.none': 'Select an element on the canvas or in the element list to change its settings here.',
  'sel.multi': '{n} elements selected. You can align, space evenly, duplicate, delete or change the drawing order.',
  'sel.inputNote': 'Keys the browser cannot read (such as the Windows keys) are chosen from the list.',
  'sel.inputNotePad': 'Buttons the browser cannot read (such as the Home / Guide button) are chosen from the list.',
  'sel.notCapturable': '(list only)',
  'sel.minPlugin': '(v{v}+)',
  'sel.sampleNote': 'All elements with the same input light together.',
  'preview.note': 'The style and colour are saved in the exported file (you can still change them in OBS). The preview background and pressed state are not saved.',
  'preview.paidNote': 'Paid skins keep working with their fixed layouts. Custom layouts use the free Standard and Liquid Glass styles.',
  'preview.kbNote': 'Used by the press test and "Press a key to assign" to tell which input a key is.',
  'preview.pressTestNote': 'While on, real keyboard and mouse input (gamepad input for gamepad layouts) lights the elements.',
  'mode.edit': 'Editing',
  'mode.assign': 'Waiting for a key',
  'mode.pressTest': 'Press test',
  'mode.text': 'Typing in a field',
  'mode.label': 'Mode',
  'assign.bannerKm': 'Press the input to assign: a keyboard key, or a mouse button / the wheel inside this box.',
  'assign.bannerPad': 'Press the gamepad button to assign.',
  'assign.bannerNote': 'Esc or "Cancel" stops. Choose Esc, the Windows keys and similar keys from the "Input" list.',
  'assign.zone': 'Click a mouse button or turn the wheel here',
  'pressTest.bannerKm': 'Press real keys or mouse buttons to test glow (Esc to stop)',
  'pressTest.bannerPad': 'Press gamepad buttons to test glow (Esc to stop)',
  'pressTest.on': 'On',
  'pressTest.off': 'Off',
  'msg.assigned': 'Assigned "{input}" to element "{id}".',
  'msg.unmapped': 'This key cannot be identified, so it is not assigned. Choose it from the "Input" list.',
  'msg.jisUnsupported': 'The "{legend}" key cannot be told apart by the plugin, so it cannot be used. Choose another key.',
  'msg.needPad': 'This is a gamepad layout. Press a gamepad button.',
  'msg.assignCancelled': 'Key assignment cancelled.',
  'msg.assignNeedsOne': 'Select exactly one element to assign an input to.',
  'msg.pressTestStarted': 'Press test started.',
  'msg.pressTestStopped': 'Press test ended.',
  'msg.modeEndedByFocus': 'A field got the focus, so "{mode}" ended.',
  'msg.modeEndedByBlur': 'The window lost the focus, so the key assignment was cancelled.',
  'msg.exported': 'Exported "{file}".',
  'msg.opened': 'Opened "{file}".',
  'msg.openedLookMissing': 'Opened "{file}". Part of its look ({style}, {color}) is not in this editor, so the nearest available look is shown.',
  'msg.templateLoaded': 'Created from the template "{name}".',
  'msg.newCreated': 'Created a new layout.',
  'msg.draftRestored': 'Draft restored.',
  'msg.draftDiscarded': 'Draft discarded.',
  'msg.added': 'Added element "{id}".',
  'msg.deleted': 'Deleted {n} element(s).',
  'msg.duplicated': 'Duplicated {n} element(s).',
  'msg.undone': 'Undone.',
  'msg.redone': 'Redone.',
  'msg.nothingToUndo': 'Nothing to undo.',
  'msg.nothingToRedo': 'Nothing to redo.',
  'msg.belowRecommended': 'The element is now smaller than the recommended minimum size (16 px).',
  'msg.draftUnavailable': 'This browser cannot keep an automatic draft. Export to a file often.',
  'msg.draftSaved': 'Draft saved on this device ({time}).',
  'msg.draftOff': 'Automatic draft: not available (exporting to a file still works)',
  'msg.draftBroken': 'The previous draft could not be read, so it is not used.',
  'msg.languageChanged': 'The language is now English.',
  'error.title.open': 'The file could not be opened',
  'error.title.export': 'The layout could not be exported',
  'error.title.edit': 'The change was not made',
  'dlg.start.title': 'Get started',
  'dlg.start.lead': 'Choose how to start. No sign-in is needed. Your layout is processed only in this browser and is never sent anywhere.',
  'dlg.start.draft': 'A draft from last time (saved {time}, {n} elements) is on this device.',
  'dlg.start.newKm': 'New Keyboard + Mouse layout',
  'dlg.start.newPad': 'New Gamepad layout',
  'dlg.start.close': 'Start with an empty layout',
  'dlg.new.title': 'New layout',
  'dlg.new.lead': 'One layout uses either "Keyboard + Mouse" or "Gamepad". To show both, use two input overlay sources in OBS.',
  'dlg.template.title': 'Start from a template',
  'dlg.template.item': '{device} · {n} elements · {w}×{h}',
  'dlg.confirm.title': 'You have unsaved changes',
  'dlg.confirm.body': 'The current layout is not exported to a file yet. If you continue, these changes are lost (the draft on this device is replaced as well).',
  'dlg.obs.title': 'Load it in OBS',
  'dlg.obs.step1': 'In OBS, open the properties of the "Overlay for Gamer (Input Overlay)" source (double-click the source).',
  'dlg.obs.step2': 'Set the display mode to "Custom".',
  'dlg.obs.step3': 'Use "Load file" and choose the exported .ofg.json file.',
  'dlg.obs.step4': 'The style and colour switch to the look saved in the file. You can still change them in OBS.',
  'dlg.obs.step5': 'Press "OK" to confirm. Check the normal display before you start streaming or recording.',
  'dlg.obs.requires': 'Loading custom layouts needs a plugin that supports them ({plugin}). Plugin v{old} and older cannot load them, so update the plugin.',
  'dlg.obs.offline': 'Loading, showing and streaming in OBS do not need this site.',
  'dlg.help.title': 'Help & info',
  'help.basics': 'Basic steps',
  'help.basics1': 'Start with "New" or "Template", then place inputs with "Add element".',
  'help.basics2': 'Drag elements to move them. Fix the position, size, label and input with numbers and lists on the right. Drag the corner squares to resize.',
  'help.basics3': 'Under "Preview", switch Standard / Liquid Glass and the colour, and check the pressed look with the press test.',
  'help.basics4': 'Use "Export" to save a .ofg.json file and load it in OBS.',
  'help.keys': 'Keyboard use',
  'help.key1': 'Tab moves between fields. In the element list, Up/Down select, Shift+Up/Down add to the selection, Space toggles.',
  'help.key2': 'With elements selected: arrow keys move by 1 px (Shift+arrows by the grid size), Delete deletes, Ctrl+D duplicates, Esc clears the selection, Ctrl+A selects all.',
  'help.key3': 'Ctrl+Z undoes, Ctrl+Y (or Ctrl+Shift+Z) redoes, Ctrl+S exports, Ctrl+O opens a file.',
  'help.about': 'About this editor',
  'help.privacy': 'Your layout, the files you open and the keys you press are processed only in this browser. Nothing is sent or recorded. The draft is kept only in this browser on this device (it is not synced to other devices).',
  'help.compat': 'Reads and writes .ofg.json files of format version 1 only. Files of a newer format version need a newer editor.',
  'help.draft': 'Some browser settings block the automatic draft. "Open" and "Export" still work.',
  'version.editor': 'Editor v{v}',
  'version.format': 'Format version {v}',
  'version.plugin': 'Plugin: {p}',
  'version.pluginPlanned': 'v{v} or later (planned, not released yet)',
  'version.pluginReleased': 'v{v} or later',
  'footer.privacy': 'Your layout stays in this browser and is never sent anywhere.',
  'canvas.label': 'Editing area (canvas)',
  'device.keyboardMouse': 'Keyboard + Mouse',
  'device.gamepad': 'Gamepad',
  'group.letter': 'Letters',
  'group.digit': 'Digits (top row)',
  'group.function': 'Function keys',
  'group.main': 'Main keys',
  'group.modifier': 'Modifiers',
  'group.navigation': 'Navigation and editing',
  'group.system': 'System keys',
  'group.numpad': 'Numpad',
  'group.symbol': 'Symbols',
  'group.japanese': 'Japanese keys',
  'group.mouseButton': 'Mouse buttons',
  'group.mouseWheel': 'Mouse wheel',
  'group.padFace': 'Face buttons',
  'group.padShoulder': 'Shoulder buttons',
  'group.padTrigger': 'Triggers',
  'group.padCenter': 'Centre buttons',
  'group.padStick': 'Stick clicks',
  'group.padDpad': 'D-pad',
  'group.padArcadeStick': 'Arcade stick',
  'group.padExtra': 'Extra buttons',
  'where.root': 'the file',
  'where.formatVersion': 'the format version (formatVersion)',
  'where.name': 'the layout name (name)',
  'where.device': 'the device (device)',
  'where.style': 'the style (style)',
  'where.color': 'the colour (color)',
  'where.canvasWidth': 'the canvas width (width)',
  'where.canvasHeight': 'the canvas height (height)',
  'where.elements': 'the element list (elements)',
  'where.element': 'element {n}',
  'where.elementWithId': 'element {n} (ID: {id})',
  'where.member': 'the member "{name}"',
  'where.join': '{field} of {element}',
  'where.offset': 'line {line}, column {col}',
  'field.member.id': 'the ID (id)',
  'field.member.type': 'the type (type)',
  'field.member.shape': 'the shape (shape)',
  'field.member.input': 'the input (input)',
  'field.member.label': 'the label (label)',
  'field.member.labelSize': 'the label size (labelSize)',
  'field.member.x': 'the X position (x)',
  'field.member.y': 'the Y position (y)',
  'field.member.width': 'the width (width)',
  'field.member.height': 'the height (height)',
  'type.integer': 'a whole number',
  'type.string': 'text',
  'type.array': 'a list (array)',
  'type.object': 'an object',
  'error.tail.file': 'The original file, the current layout and your unsaved edits are unchanged.',
  'error.tail.edit': 'The value was not applied.',
  'error.FILE_TOO_LARGE': 'The file is too large (limit: 1 MiB). Check that it is a valid .ofg.json file.',
  'error.BOM_DUPLICATE': 'The file starts with more than one BOM. Save it again as UTF-8.',
  'error.UTF8_INVALID': '{where} contains bytes that are not valid UTF-8. Save the file again as UTF-8.',
  'error.JSON_SYNTAX': 'JSON syntax error at {where}.',
  'error.JSON_UNEXPECTED_END': 'The file ends too early. Check that it was saved completely.',
  'error.JSON_TRAILING_DATA': 'Extra characters after the data at {where}.',
  'error.JSON_INVALID_NUMBER': 'Invalid number at {where}.',
  'error.JSON_INVALID_ESCAPE': 'Invalid escape sequence at {where}.',
  'error.JSON_LONE_SURROGATE': 'Unpaired surrogate escape at {where}.',
  'error.JSON_CONTROL_CHAR': 'A line break or tab is written directly inside a string at {where}.',
  'error.JSON_TOO_DEEP': 'Nesting is too deep at {where}.',
  'error.MISSING_FIELD': '{where} is missing.',
  'error.TYPE_MISMATCH': '{where} has the wrong type (expected: {type}).',
  'error.NUMBER_FORMAT': '{where} must be a plain whole number (no decimals, exponents or minus signs).',
  'error.UNSUPPORTED_VERSION': 'This file uses format version {value}. This version reads format versions 1 and 2. Open it with a newer editor / plugin.',
  'error.UNKNOWN_FIELD': '{where} is not part of this format version.',
  'error.UNKNOWN_DEVICE': 'Device "{value}" is not supported (Keyboard + Mouse / Gamepad).',
  'error.UNKNOWN_ELEMENT_TYPE': 'Element type "{value}" at {where} is not supported.',
  'error.UNKNOWN_SHAPE': 'Shape "{value}" at {where} is not supported (rect / circle).',
  'error.UNKNOWN_INPUT': 'Input "{value}" at {where} is not known. Choose it again from the list.',
  'error.DUPLICATE_KEY': '{where} is written twice.',
  'error.DUPLICATE_ID': 'ID "{value}" at {where} is used by another element.',
  'error.OUT_OF_RANGE': '{where} must be between {min} and {max}.',
  'error.OUT_OF_CANVAS.right': '{where} goes past the right edge. Move it or make it narrower.',
  'error.OUT_OF_CANVAS.bottom': '{where} goes past the bottom edge. Move it or make it shorter.',
  'error.STRING_LENGTH': '{where} must be {min} to {max} characters long.',
  'error.CONTROL_CHAR': '{where} cannot contain line breaks, tabs or other control characters.',
  'error.INVALID_ID': 'IDs at {where} can only use letters, digits, "-" and "_".',
  'error.INPUT_DEVICE_MISMATCH': 'Input "{value}" at {where} does not belong to this layout\'s device.',
  'error.ELEMENTS_EMPTY': 'There are no elements. Add one before applying or exporting.',
  'error.TOO_MANY_ELEMENTS': 'Too many elements (limit: 256).',
  'error.RENDER_LIMIT_EXCEEDED': 'Drawing needs more memory than allowed. Lower the size (%) or make the elements smaller.',
  'error.RENDER_FAILED': 'Preparing the display failed. Lower the size (%) and try again.',
  'error.IO_READ_FAILED': 'The file could not be read. Check its location and permissions.',
  'error.IO_WRITE_FAILED': 'The file could not be saved. Check the folder and free space. The original file is unchanged.',
  'error.CANVAS_SHRINK_BLOCKED.right': 'With a {width}×{height} canvas, {where} would go past the right edge. Move it or make it smaller first.',
  'error.CANVAS_SHRINK_BLOCKED.bottom': 'With a {width}×{height} canvas, {where} would go past the bottom edge. Move it or make it smaller first.',
  'error.NOTHING_SELECTED': 'Select an element first.',
  'error.NEED_TWO': 'Select two or more elements to align them.',
  'error.NEED_THREE': 'Select three or more elements to space them evenly.',
};

export const MESSAGES = Object.freeze({ ja, en });

/** Text for a key, with {name} placeholders filled in. Unknown keys return the key itself. */
export function t(lang, key, params = {}) {
  const table = MESSAGES[lang] ?? MESSAGES.ja;
  const text = table[key] ?? MESSAGES.ja[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, name) => (params[name] !== undefined ? String(params[name]) : m));
}

/**
 * Marker after an input's name in the input lists: "(list only)" when the
 * browser cannot detect it, "(v0.6.0+)" when it needs a newer plugin
 * (`minPlugin`). Empty for ordinary inputs; otherwise starts with a space.
 */
export function inputMarker(lang, input) {
  let out = '';
  if (input?.browser && !input.browser.capturable) out += ` ${t(lang, 'sel.notCapturable')}`;
  if (typeof input?.minPlugin === 'string') out += ` ${t(lang, 'sel.minPlugin', { v: input.minPlugin })}`;
  return out;
}

/** Language from the browser's preferred languages: Japanese for "ja*", otherwise English. */
export function detectLanguage(languages = []) {
  for (const l of languages) {
    if (typeof l === 'string' && l.toLowerCase().startsWith('ja')) return 'ja';
    if (typeof l === 'string' && l.toLowerCase().startsWith('en')) return 'en';
  }
  return 'en';
}

// ---------------------------------------------------------------------------
// Error messages
// ---------------------------------------------------------------------------

/** Text from the file shown in a message: at most 32 characters, control characters made visible. */
export function quoteFileText(text) {
  const chars = [...String(text)];
  const cut = chars.length > 32;
  const shown = chars.slice(0, 32).map((ch) => {
    const c = ch.codePointAt(0);
    if (ch === '\n') return '\\n';
    if (ch === '\r') return '\\r';
    if (ch === '\t') return '\\t';
    if (c < 0x20 || c === 0x7f) return `\\u${c.toString(16).padStart(4, '0')}`;
    return ch;
  });
  return shown.join('') + (cut ? '…' : '');
}

function decodePointer(path) {
  if (path === '' || path === null || path === undefined) return [];
  return path
    .split('/')
    .slice(1)
    .map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'));
}

/** Line (LF counted) and column (code points) of a byte offset; a leading BOM is not counted. */
export function lineColumn(bytes, offset) {
  let start = 0;
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3;
  const end = Math.max(start, Math.min(offset, bytes.length));
  let line = 1;
  let lineStart = start;
  for (let i = start; i < end; i += 1) {
    if (bytes[i] === 0x0a) {
      line += 1;
      lineStart = i + 1;
    }
  }
  let col = 1;
  for (let i = lineStart; i < end; i += 1) {
    if ((bytes[i] & 0xc0) !== 0x80) col += 1; // count lead bytes only
  }
  return { line, col };
}

function nodeAt(root, tokens) {
  let node = root;
  for (const token of tokens) {
    if (!node) return null;
    if (node.kind === 'object') {
      const i = node.keys.indexOf(token);
      node = i < 0 ? null : node.values[i];
    } else if (node.kind === 'array') {
      node = node.items[Number(token)] ?? null;
    } else {
      return null;
    }
  }
  return node;
}

/** Context for messages about a file: the parsed tree when the JSON itself is readable. */
export function fileContext(bytes) {
  const json = readJsonDocument(bytes, { limitSize: false });
  return { bytes, root: json.ok ? json.root : null };
}

/** Context for messages about the layout being edited. */
export function layoutContext(layout) {
  return { layout };
}

function elementIdAt(ctx, index) {
  if (ctx.layout) {
    const e = ctx.layout.elements[index];
    return e && typeof e.id === 'string' ? e.id : null;
  }
  if (ctx.root) {
    const node = nodeAt(ctx.root, ['elements', String(index)]);
    if (node && node.kind === 'object') {
      const i = node.keys.indexOf('id');
      if (i >= 0 && node.values[i].kind === 'string' && node.values[i].text !== '') return node.values[i].text;
    }
  }
  return null;
}

const ROOT_MEMBERS = {
  formatVersion: 'where.formatVersion',
  name: 'where.name',
  device: 'where.device',
  style: 'where.style',
  color: 'where.color',
  width: 'where.canvasWidth',
  height: 'where.canvasHeight',
  elements: 'where.elements',
};
const ELEMENT_MEMBERS = ['id', 'type', 'shape', 'input', 'label', 'labelSize', 'x', 'y', 'width', 'height'];

/** "3 番目の部品（ID：left）の幅（width）" / "the width (width) of element 3 (ID: left)" from a JSON Pointer. */
export function describePath(lang, path, ctx = {}) {
  const tokens = decodePointer(path);
  if (tokens.length === 0) return t(lang, 'where.root');
  if (tokens[0] === 'elements' && tokens.length >= 2 && /^\d+$/.test(tokens[1])) {
    const index = Number(tokens[1]);
    const id = elementIdAt(ctx, index);
    const element = id
      ? t(lang, 'where.elementWithId', { n: index + 1, id: quoteFileText(id) })
      : t(lang, 'where.element', { n: index + 1 });
    if (tokens.length === 2) return element;
    const member = tokens[2];
    const field = ELEMENT_MEMBERS.includes(member) && tokens.length === 3
      ? t(lang, `field.member.${member}`)
      : t(lang, 'where.member', { name: quoteFileText(tokens.slice(2).join('/')) });
    return t(lang, 'where.join', { element, field });
  }
  if (tokens.length === 1 && ROOT_MEMBERS[tokens[0]]) return t(lang, ROOT_MEMBERS[tokens[0]]);
  return t(lang, 'where.member', { name: quoteFileText(tokens.join('/')) });
}

function expectedType(path) {
  const tokens = decodePointer(path);
  const last = tokens[tokens.length - 1];
  if (tokens.length === 0) return 'type.object';
  if (tokens[0] === 'elements' && tokens.length === 2) return 'type.object';
  if (tokens.length === 1 && last === 'elements') return 'type.array';
  if (['formatVersion', 'width', 'height', 'x', 'y', 'labelSize'].includes(last)) return 'type.integer';
  return 'type.string';
}

function rangeFor(path) {
  const tokens = decodePointer(path);
  const last = tokens[tokens.length - 1];
  const inElement = tokens[0] === 'elements';
  if (!inElement && (last === 'width' || last === 'height')) return [1, LIMITS.canvasMax];
  if (last === 'x' || last === 'y') return [0, LIMITS.coordinateMax];
  if (last === 'width' || last === 'height') return [1, LIMITS.elementSizeMax];
  if (last === 'labelSize') return [LIMITS.labelSizeMin, LIMITS.labelSizeMax];
  if (last === 'name') return [1, LIMITS.nameMax];
  if (last === 'label') return [0, LIMITS.labelMax];
  if (last === 'id') return [1, LIMITS.idMax];
  if (!inElement && (last === 'style' || last === 'color')) return [1, LIMITS.lookIdMax];
  return [null, null];
}

function valueAt(ctx, path) {
  if (ctx.root) {
    const node = nodeAt(ctx.root, decodePointer(path));
    if (node && (node.kind === 'string' || node.kind === 'number')) return node.text;
  }
  if (ctx.layout) {
    let v = ctx.layout;
    for (const token of decodePointer(path)) v = v?.[token];
    if (typeof v === 'string' || typeof v === 'number') return String(v);
  }
  return '';
}

/**
 * Message for an error from the reader, the writer or the editor.
 * @param {{code: string, path?: string|null, offset?: number|null, edge?: string, value?: string,
 *          min?: number, max?: number, width?: number, height?: number}} error
 * @param {'ja'|'en'} lang
 * @param {object} [ctx] fileContext(bytes) or layoutContext(layout)
 * @param {'file'|'edit'|'none'} [tail] closing sentence
 */
export function formatError(error, lang, ctx = {}, tail = 'file') {
  let where;
  if (error.path !== null && error.path !== undefined) {
    where = describePath(lang, error.path, ctx);
  } else if (error.offset !== null && error.offset !== undefined && ctx.bytes) {
    where = t(lang, 'where.offset', lineColumn(ctx.bytes, error.offset));
  } else {
    where = t(lang, 'where.root');
  }
  const [rmin, rmax] = error.path !== null && error.path !== undefined ? rangeFor(error.path) : [null, null];
  const rawValue = error.value ?? (error.path !== null && error.path !== undefined ? valueAt(ctx, error.path) : '');
  const params = {
    where,
    value: quoteFileText(rawValue),
    min: error.min ?? rmin ?? '',
    max: error.max ?? rmax ?? '',
    type: t(lang, error.path !== null && error.path !== undefined ? expectedType(error.path) : 'type.object'),
    width: error.width ?? '',
    height: error.height ?? '',
  };
  let key = `error.${error.code}`;
  if (error.code === 'OUT_OF_CANVAS' || error.code === 'CANVAS_SHRINK_BLOCKED') key += `.${error.edge === 'bottom' ? 'bottom' : 'right'}`;
  let text = t(lang, key, params);
  // Sentence case for English messages that start with a location ("the width ..." -> "The width ...").
  if (lang === 'en') text = text.charAt(0).toUpperCase() + text.slice(1);
  if (tail !== 'none') text += (lang === 'ja' ? '' : ' ') + t(lang, `error.tail.${tail}`);
  return text;
}

/** Every key the editor uses for each error code (tests check that both languages have them). */
export function errorMessageKeys(code) {
  if (code === 'OUT_OF_CANVAS' || code === 'CANVAS_SHRINK_BLOCKED') return [`error.${code}.right`, `error.${code}.bottom`];
  return [`error.${code}`];
}

export const EDITOR_ERROR_CODES = Object.freeze(['CANVAS_SHRINK_BLOCKED', 'NOTHING_SELECTED', 'NEED_TWO', 'NEED_THREE']);

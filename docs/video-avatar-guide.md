# 動画のキャラクター 作り方

練習画面の相談者・面接官を、短い動画のループで動かします。参考は、ピクサー風の3Dキャラクターが、ビデオ通話のように映る画面です。

アプリの仕組みは、もうできています。動画を置いて、`lib/videoAvatars.ts` に1行書くと、そのキャラクターが動画で動きます。動画がないキャラクターは、これまでの絵のままです。

## 0. いまの進み具合

| キャラクター | フォルダ名 | 絵 | idle | talk | talk_worried | talk_sad | talk_smile | nod | smile | worried | sad | surprised |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 田中 誠さん | `tanaka` | ✓（16:9） | ✓ | ✓ | ✓ | ✓ | ✓ | ✓（3.5秒） | ✓ | ✓ | ✓ | ✓（5秒） |
| 佐藤 美咲さん | `sato` | ✓（16:9・写真風） | ✓ | ✓ | ✓ | ✓ | ✓ | ✓（3秒） | ✓ | ✓ | ✓ | ✓（4.5秒） |
| 鈴木 健一さん | `suzuki` | ✓（16:9・写真風） | ✓ | ✓ | ✓ | ✓ | ✓ | ✓（4秒） | ✓ | ✓ | ✓ | ✓（5秒） |
| 面接官 | `interviewer` | ✓（16:9・写真風） | ✓ | — | — | — | — | ✓（4秒） | — | — | — | — |

（✓ = できている、— = まだ。2026年12月1日時点）

田中さんの10本は、背景がそろっている（first frame の指示を入れたプロンプトで作った）。nod と surprised は1回だけ流し、（ ）の秒数で止める。PCで左右に敷くぼかし画像は、元の絵から作った `tanaka_backdrop.webp`。

佐藤さんは、ピクサー風ではなく写真風の絵（`sato.jpg`）で作った。10本とも背景がそろっている（差1.2〜1.3）。nod と surprised は1回だけ流し、（ ）の秒数で止める。相談者を選ぶカード（`public/characters/sato_card.webp`）も、同じ絵から切り出した。ぼかし画像は `sato_backdrop.webp`。
鈴木さんも、写真風の絵（`suzuki.jpg`）で作った。10本とも背景がそろっている（差1.0〜1.3）。nod は4秒、surprised は5秒で止める。カードは `public/characters/suzuki_card.webp`、ぼかし画像は `suzuki_backdrop.webp`。
面接官は、写真風の絵（`interviewer.jpg`）で、idle・talk・nod の3本。背景は、そろっている（差1.3）。nod は4秒で止める。画像（`interviewer.webp` `interviewer_card.webp`）と、ぼかし画像（`interviewer_backdrop.webp`）も、同じ絵から作った。

## 1. 作る動画

キャラクターごとに、次の動画を作ります。

| 種類 | ファイル名（例: 田中さん） | 中身 | 必須 |
|---|---|---|---|
| idle | `tanaka_idle.mp4` | 聞いている。ゆっくり呼吸し、ときどきまばたき。口は閉じている | 必須 |
| talk | `tanaka_talk.mp4` | 話している。口が動き、軽く身ぶり | 必須 |
| nod | `tanaka_nod.mp4` | 1回、うなずく（最初の2秒で）。あなたが話し終えるたびに流れる | あるとよい |
| smile | `tanaka_smile.mp4` | ほほえんで聞いている | あるとよい |
| worried | `tanaka_worried.mp4` | 困った顔で聞いている | あるとよい |
| sad | `tanaka_sad.mp4` | 悲しそうに聞いている | なくてもよい |
| talk_worried | `tanaka_talk_worried.mp4` | **困った顔で話している**（悩みを話すとき） | あるとよい |
| talk_sad | `tanaka_talk_sad.mp4` | **悲しそうに話している**（つらい話のとき） | あるとよい |
| talk_smile | `tanaka_talk_smile.mp4` | **ほほえんで話している**（うれしい話のとき） | なくてもよい |
| surprised | `tanaka_surprised.mp4` | 驚いて聞いている | なくてもよい |

- ファイル名は「フォルダ名 + `_` + 種類 + `.mp4`」。すべて半角の小文字。
- 長さは、動画生成AIで出てきたままでかまいません（5秒でも10秒でも）。理由は 4. と 5. を参照。

## 2. 比率（16:9 にする理由）

- **PC**: 画面の横幅いっぱいに映り、ビデオ通話のように見える（縦長の動画だと、左右が空いてさみしくなる）。
- **スマホ**: 画面が縦長なので、アプリは、動画の真ん中（横幅の約4割）だけを映す。だから、キャラクターは中央に置く。

```
┌──────────────── 16:9（1280×720）────────────────┐
│   背景（ぼかしたオフィス）  │  顔・肩  │  背景（ぼかしたオフィス）   │
│                          │ ←真ん中3分の1→ │                          │
└──────────────────────────────────────────────┘
          スマホで映るのは、この真ん中あたり
```

## 3. 手順

1. **キャラクターの絵を1枚作る**（画像生成AI。例: ChatGPT、Midjourney、Canva など）
   - **横長（16:9）**。胸から上、正面、ビデオ通話の画角。
   - キャラクターは**画面の中央**に置き、顔と肩を、横幅の真ん中3分の1に収める。顔は、上から3分の1あたり。
   - 左右は、ぼかしたオフィスの背景が広がっている（スマホでは、真ん中の約4割だけが映るため。PCでは全体が映る）。
   - 2人目からは、**田中さんの絵（`tanaka.jpg`）を「スタイルの参考画像」として一緒に渡す**と、4人の絵柄・光・背景がそろいます。
2. **【大事】すべての動画を、同じ1枚の絵から作る**
   - idle・talk・nod・smile などは、**どれも同じ画像ファイル**を「最初のコマ（first frame）」に指定する。動画ごとに絵を作り直したり、別の生成結果を使ったりしない。
   - 背景（オフィスの机・照明・本棚の位置）が動画ごとに違うと、切り替わるたびに背景が変わって、不自然になる（田中さんの最初の4本は、ここがずれていた）。
   - 「終わりのコマ（end frame）」を指定できるAIなら、そこにも同じ絵を指定する。
   - **作った動画の最初のコマが、元の絵と背景まで同じか確かめる。** 違っていたら、動画AIが絵を「参考」にして描き直している。「参照画像」「キャラクター参照」「Elements」などのモードではなく、「最初のコマ（First frame）」として指定する。それでも違うときは、そのAIでは背景をそろえられないので、別の動画AIを試す（田中さんの2回目の5本は、横長の絵から作ったが、最初のコマの時点で背景が違っていた）。
   - プロンプトの最初に `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background.` を入れる（最初のコマを、渡した絵とまったく同じにする指示）。あわせて `Keep the background exactly the same as the input image.` も入れる（下の例には、どちらも入れてある）。
3. **その絵から、動画を作る**（動画生成AIの「画像から動画」。例: Kling、Runway、Google Veo、Hailuo など）
   - 同じ絵を、すべての動画の最初のコマにする（切り替えで、顔や背景がずれない）。
   - ループにする動画（idle・talk・表情）は、「終わりのコマ（end frame）」を指定できるなら、最初と同じ絵を指定する。
   - 長さは、設定の画面で一番短いものを選ぶ（プロンプトでは決められません）。
4. **書き出し**: mp4（H.264）、**1280×720（横長 16:9）**、音声なし。
   - 1本 **2MB以下**が目安です（スマホで速く読み込むため）。田中さんの動画は1本 約4MB でした。動きますが、スマホの通信では最初の表示が少し遅くなります。
   - 小さくするには: **HandBrake**（無料）で開き、プリセット「Fast 720p30」、「動画」タブの画質（RF）を 26〜28 にして書き出す。2MB前後になります。
5. **置き場所**:

   ```
   C:\Users\fromk\Desktop\AIcoaching\public\characters\video\
   ├─ tanaka\       tanaka_idle.mp4, tanaka_talk.mp4 …
   ├─ sato\         sato_idle.mp4, sato_talk.mp4 …
   ├─ suzuki\       suzuki_idle.mp4, suzuki_talk.mp4 …
   └─ interviewer\  interviewer_idle.mp4, interviewer_talk.mp4 …
   ```

6. **もとの絵（jpg）の置き場所**: 動画と同じフォルダに置いてかまいませんが、**コミットしません**（`public` の中のファイルは、コミットすると公開されるため。1枚 2〜3MB あり、アプリでは使いません）。残しておきたいときは、`C:\Users\fromk\Desktop\AIcoaching\picture\` へ移すのがおすすめです。
7. **Claude に「◯◯さんの動画を置いた」と伝える**: `lib/videoAvatars.ts` への登録、大きさの確認、練習画面での表示の確認を、こちらでします。

   登録はこのような1行です（自分で書くときの参考）:

   ```ts
   tanaka: { dir: "/characters/video/tanaka", prefix: "tanaka_", clips: ["idle", "talk"] },
   ```

## 4. 生成AIへの指示（そのまま使える例）

### 絵（画像生成）

田中 誠さん（できあがった絵: 短めの黒髪を軽く流した髪型、黒い四角い眼鏡、やさしい笑顔、紺のスーツ・白いシャツ・紺のネクタイ、夜のオフィスの背景）:

> Pixar-style 3D animated character, Japanese man in his early 30s, team leader, short black hair slightly tousled and swept to the side, black rectangular glasses, gentle friendly closed-mouth smile, navy suit, white shirt, navy tie, chest-up shot facing the camera like a video call, soft warm lighting, blurred modern office background at night with warm ceiling lights and bookshelves, wide 16:9 landscape composition, the character centered in the middle third of the frame, head in the upper third, wide blurred background extending on both sides, high quality 3D render

佐藤 美咲さん:

> Pixar-style 3D animated character, Japanese woman, 28 years old, office worker, medium-length brown hair, beige jacket over a light blouse, gentle and slightly worried expression, chest-up shot facing the camera like a video call, soft warm lighting, blurred modern office background at night with warm ceiling lights and bookshelves, wide 16:9 landscape composition, the character centered in the middle third of the frame, head in the upper third, wide blurred background extending on both sides, high quality 3D render

鈴木 健一さん:

> Pixar-style 3D animated character, Japanese man, 35 years old, businessperson, short brown hair, grey suit, light-blue shirt without a tie, calm expression, chest-up shot facing the camera like a video call, soft warm lighting, blurred modern office background at night with warm ceiling lights and bookshelves, wide 16:9 landscape composition, the character centered in the middle third of the frame, head in the upper third, wide blurred background extending on both sides, high quality 3D render

面接官（今の面接官の絵 `public/characters/interviewer.webp` と同じ人物。この絵も参考画像として渡す）:

> Pixar-style 3D animated character, Japanese man in his early 50s, exam interviewer, short black hair with grey streaks neatly combed, navy suit, white shirt, navy striped tie, calm and professional expression with a slight gentle smile, chest-up shot facing the camera like a video call, soft warm lighting, blurred quiet meeting-room background, wide 16:9 landscape composition, the character centered in the middle third of the frame, head in the upper third, wide blurred background extending on both sides, high quality 3D render

どの人も、田中さんの絵を参考画像として渡し、`same art style, lighting and background as the reference image` を足すと、絵柄がそろいます。

いまの田中さんの絵は縦長（9:16）です。16:9 で作り直すときは、いまの絵を参考画像として渡し、`same character as the reference image, re-framed as a wide 16:9 shot` を足すと、同じ人物のまま横長にできます。

画像生成AIに「比率」の設定があるときは、**16:9** を選んでください（プロンプトより確実です）。

### 動画（画像から動画）

**比率は、動画生成AIの設定で 16:9 を選びます**（もとの絵が 16:9 なら、そのままの比率で出てくることが多い）。

**長さは、プロンプトでは決められません。** 動画生成AIは、長さを設定の画面で選びます（Kling は 5秒か10秒、Runway は長さの設定、Google Veo は約8秒で固定など）。「5s」とプロンプトに書いても効きません。設定で、一番短い長さを選んでください。

そのうえで、プロンプトは「動きを、動画の最初のほうで終わらせて、あとは静かに保つ」ように書きます。こうすると、何秒で出てきても、アプリ側で「最初の◯秒だけ使う」と決められます（5. を参照）。

- idle（聞いている。ループ）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. The character listens quietly to someone off-screen: gentle breathing, one natural blink every 2 to 3 seconds, mouth stays closed, head almost still. Keep the same pose, framing and lighting for the whole clip. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- talk（話している。ループ）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. The character speaks to the camera in Japanese the whole time in a calm, slightly low-energy way, like someone talking about a worry: neutral, not smiling, mouth moving naturally with speech, small nods and slight head movement, eyebrows move a little, hands not visible. Keep the same framing and lighting. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- talk_worried（困った顔で話す。ループ）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. The character talks to the camera in Japanese about a personal worry: troubled expression, inner eyebrows raised, eyes sometimes looking down, mouth moving naturally with speech, subdued and slow, small hesitant head movements. No smiling. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- talk_sad（悲しそうに話す。ループ）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. The character talks to the camera in Japanese about something painful: sad expression, eyes lowered, shoulders slightly dropped, mouth moving slowly with speech, quiet and low energy. No smiling. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- talk_smile（ほほえんで話す。ループ）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. The character talks to the camera in Japanese with a gentle, relieved smile, mouth moving naturally with speech, relaxed small head movements. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`

ふつうの talk は、相談者が悩みを話す場面で一番よく流れます。明るすぎると、悲しい話でも、いきいきした顔になります。talk は「落ち着いて、少し元気のない話し方」で作り、表情つきの talk_worried・talk_sad を足すのが、おすすめです。

- nod（うなずく。最初の約3秒だけ使う）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. Within the first 2 seconds, the character nods once slowly and kindly with a soft closed-mouth smile, then returns exactly to the starting pose and stays completely still, only blinking, until the end of the clip. No camera movement, no zoom, no cuts.`
- smile（ほほえんで聞いている。ループ）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. The character listens with a warm, gentle closed-mouth smile, gentle breathing, natural blinks. Keep the same pose and framing. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- worried（困った顔で聞いている。ループ）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. The character listens with a slightly worried expression, inner eyebrows raised, mouth closed, gentle breathing, natural blinks. Keep the same pose and framing. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- sad（悲しそうに聞いている。ループ）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. The character listens with a quietly sad expression, eyes slightly lowered, mouth closed, slow breathing, natural blinks. Keep the same pose and framing. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- surprised（驚いて聞いている。最初の約3秒だけ使う）:
  `Use the input image as the exact first frame: the first frame must be identical to the input image, with the same character, pose, framing and background. Static camera, locked-off wide 16:9 shot, keep the character centered in the middle of the frame. Keep the background exactly the same as the input image. Within the first second, the character looks mildly surprised, eyebrows up and eyes a little wider, then relaxes back to the starting pose and stays still, only blinking. No camera movement, no zoom, no cuts.`

コツ:
- 「終わりのコマ（end frame / last frame）」を指定できるAIなら、最初の絵を、終わりのコマにも指定する。ループのつなぎ目が、目立たなくなる。
- 口が動きすぎる・カメラが動くときは、`Static camera, locked-off shot` と `No camera movement` を、プロンプトの最初に置く。
- ネガティブプロンプトを入れられるAIなら: `camera movement, zoom, pan, cut, text, subtitles, extra people, distorted face, hands`

## 5. 長い動画の、前半だけを使う

10秒の動画でも、アプリで「最初の◯秒だけ使う」と決められます。`lib/videoAvatars.ts` に `seconds` を書きます。

```ts
tanaka: {
  dir: "/characters/video/tanaka", prefix: "tanaka_",
  clips: ["idle", "talk", "nod", "surprised"],
  seconds: { nod: 3, surprised: 3 },   // 最初の3秒だけ流して、元に戻る / 最初に戻る
},
```

- nod は、指定の秒数で止めて、「聞いている」に戻ります。
- そのほかに秒数を書くと、その秒数で最初に戻ってループします。ただし、その位置の絵が最初の絵と違うと、つなぎ目が見えます。idle・talk などのループの動画は、ふつうは秒数を書かずに、動画全体を使ってください（田中さんの idle・talk も、10秒全体を使っています）。

## 6. アプリでの動き

- ふだんは idle（聞いている）。
- 相談者が話している間（読み上げ中）は talk。
- あなたが話し終えるたびに、nod を1回（nod がなければ、何もしない）。
- 相談者の表情が、笑顔・困り顔などのときは、その表情の動画（なければ idle）。
- 切り替えは、0.25秒で重ねて入れ替えます。
- 動画がないキャラクターは、これまでの表情ごとの絵で表示します。

## 7. 注意

- 生成AIの利用規約で、作った絵と動画を、商用のアプリで使えるか確かめてください（有料プランで商用可、などの条件があります）。
- 実在の人物や、既存のキャラクターに似せないでください。
- 口の動きは、声とぴったりは合いません（話している間、talk を流します）。

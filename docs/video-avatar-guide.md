# 動画のキャラクター 作り方

練習画面の相談者・面接官を、短い動画のループで動かします。参考は、ピクサー風の3Dキャラクターが、ビデオ通話のように映る画面です。

アプリの仕組みは、もうできています。動画を置いて、`lib/videoAvatars.ts` に1行書くと、そのキャラクターが動画で動きます。動画がないキャラクターは、これまでの絵のままです。

## 1. 作る動画

キャラクターごとに、次の動画を作ります。

| ファイル名 | 中身 | 長さ | 必須 |
|---|---|---|---|
| `idle.mp4` | 聞いている。ゆっくり呼吸し、ときどきまばたき。口は閉じている | 5〜10秒 | 必須 |
| `talk.mp4` | 話している。口が動き、軽く身ぶり | 5〜10秒 | 必須 |
| `nod.mp4` | 1回、うなずく（最初の2秒で） | 何秒でもよい（最初の約3秒を使う） | あるとよい |
| `smile.mp4` | ほほえんで聞いている | 5秒 | あるとよい |
| `worried.mp4` | 困った顔で聞いている | 5秒 | あるとよい |
| `sad.mp4` | 悲しそうに聞いている | 5秒 | なくてもよい |
| `surprised.mp4` | 驚いて聞いている | 3〜5秒 | なくてもよい |

キャラクターは、田中 誠さん、佐藤 美咲さん、鈴木 健一さん、面接官の4人です。

## 2. 手順

1. **まず、キャラクターの絵を1枚作る**（画像生成AI。例: ChatGPT、Midjourney、Canva など）
   - 胸から上、正面、ビデオ通話の画角。縦長（9:16）か、4:5。
   - 背景は、ぼかしたオフィス（参考と同じ）。
2. **その絵から、動画を作る**（動画生成AIの「画像から動画」。例: Kling、Runway、Google Veo、Hailuo など）
   - 同じ絵を、すべての動画の最初のコマにする（切り替えで、顔や背景がずれない）。
   - ループにする動画（idle・talk・表情）は、**最初と最後のコマを、同じ絵にする**。「終わりのコマ」を指定できるAIなら、最初と同じ絵を指定する。
   - カメラは動かさない（固定）。
3. **書き出し**: mp4（H.264）、縦 720〜1080px、音声なし、1本 2MB以下が目安（スマホで速く読み込むため）。
4. **置き場所**: `public/characters/video/{キャラクター}/` に、上のファイル名で置く。
   - キャラクターの名前は、`tanaka` / `sato` / `suzuki` / `interviewer`。
5. **アプリに知らせる**: `lib/videoAvatars.ts` の `VIDEO_AVATARS` に、置いた動画を書く。例:

   ```ts
   tanaka: { dir: "/characters/video/tanaka", clips: ["idle", "talk", "nod", "smile", "worried"] },
   ```

   ここまでできたら、Claude に「動画を置いた」と伝えてください。表示を確かめます。

## 3. 生成AIへの指示（そのまま使える例）

### 絵（画像生成）

田中 誠さん:

> Pixar-style 3D animated character, Japanese man in his early 30s, team leader, short neat black hair, black rectangular glasses, friendly but slightly tired expression, navy suit, white shirt, navy tie, chest-up portrait facing the camera like a video call, soft warm studio lighting, blurred modern office background, high quality 3D render, 9:16

佐藤 美咲さん:

> Pixar-style 3D animated character, Japanese woman, 28 years old, office worker, medium-length brown hair, beige jacket over a light blouse, gentle and slightly worried expression, chest-up portrait facing the camera like a video call, soft warm studio lighting, blurred modern office background, high quality 3D render, 9:16

鈴木 健一さん:

> Pixar-style 3D animated character, Japanese man, 35 years old, businessperson, short brown hair, grey suit, light-blue shirt without a tie, calm expression, chest-up portrait facing the camera like a video call, soft warm studio lighting, blurred modern office background, high quality 3D render, 9:16

面接官:

> Pixar-style 3D animated character, Japanese man in his early 50s, exam interviewer, short black hair with grey streaks neatly combed, navy suit, white shirt, navy striped tie, calm and professional expression with a slight gentle smile, chest-up portrait facing the camera like a video call, soft warm studio lighting, blurred quiet meeting-room background, high quality 3D render, 9:16

（今の面接官の絵 `public/characters/interviewer.webp` と同じ人物です。画像生成AIに、この絵を参考画像として渡すと、似た人物になります）

### 動画（画像から動画）

**長さは、プロンプトでは決められません。** 動画生成AIは、長さを設定の画面で選びます（Kling は 5秒か10秒、Runway は長さの設定、Google Veo は約8秒で固定など）。設定で、一番短い長さを選んでください。

そのうえで、プロンプトは「動きを、動画の最初のほうで終わらせて、あとは静かに保つ」ように書きます。こうすると、何秒で出てきても、アプリ側で「最初の◯秒だけ使う」と決められます（4. を参照）。

- idle（聞いている。何秒でもよい。ループ）:
  `Static camera, locked-off shot. The character listens quietly to someone off-screen: gentle breathing, one natural blink every 2 to 3 seconds, mouth stays closed, head almost still. Keep the same pose, framing and lighting for the whole clip. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- talk（話している。何秒でもよい。ループ）:
  `Static camera, locked-off shot. The character speaks calmly to the camera in Japanese the whole time: mouth moving naturally with speech, small nods and slight head movement, eyebrows move a little, gentle hand-free upper-body movement. Keep the same framing and lighting. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- nod（うなずく。最初の約3秒だけ使う）:
  `Static camera, locked-off shot. Within the first 2 seconds, the character nods once slowly and kindly with a soft closed-mouth smile, then returns exactly to the starting pose and stays completely still, only blinking, until the end of the clip. No camera movement, no zoom, no cuts.`
- smile（ほほえんで聞いている。ループ）:
  `Static camera, locked-off shot. The character listens with a warm, gentle closed-mouth smile, gentle breathing, natural blinks. Keep the same pose and framing. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`
- worried（困った顔で聞いている。ループ）:
  `Static camera, locked-off shot. The character listens with a slightly worried expression, inner eyebrows raised, mouth closed, gentle breathing, natural blinks. Keep the same pose and framing. No camera movement, no zoom, no cuts. The final frame is identical to the first frame so the clip loops seamlessly.`

コツ:
- 「終わりのコマ（end frame / last frame）」を指定できるAIなら、最初の絵を、終わりのコマにも指定する。ループのつなぎ目が、目立たなくなる。
- 口が動きすぎる・カメラが動くときは、`Static camera, locked-off shot` と `No camera movement` を、プロンプトの最初に置く。
- ネガティブプロンプトを入れられるAIなら: `camera movement, zoom, pan, cut, text, subtitles, extra people, distorted face`

## 4. 長い動画の、前半だけを使う

10秒の動画でも、アプリで「最初の◯秒だけ使う」と決められます。`lib/videoAvatars.ts` に `seconds` を書きます。

```ts
tanaka: {
  dir: "/characters/video/tanaka", prefix: "tanaka_",
  clips: ["idle", "talk", "nod"],
  seconds: { nod: 3 },   // うなずきは、最初の3秒だけ流して、元に戻る
},
```

- nod は、指定の秒数で止めて、「聞いている」に戻ります。
- idle や talk に秒数を書くと、その秒数で最初に戻ってループします。ただし、その位置の絵が最初の絵と違うと、つなぎ目が見えます。ループの動画は、ふつうは秒数を書かずに、動画全体を使ってください。

Claude に「nod を置いた」と伝えれば、秒数も含めて設定します。

## 5. 注意

- 生成AIの利用規約で、作った絵と動画を、商用のアプリで使えるか確かめてください（有料プランで商用可、などの条件があります）。
- 実在の人物や、既存のキャラクターに似せないでください。
- 口の動きは、声とぴったりは合いません（話している間、talk を流します）。

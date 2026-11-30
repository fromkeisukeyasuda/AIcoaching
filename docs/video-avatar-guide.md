# 動画のキャラクター 作り方

練習画面の相談者・面接官を、短い動画のループで動かします。参考は、ピクサー風の3Dキャラクターが、ビデオ通話のように映る画面です。

アプリの仕組みは、もうできています。動画を置いて、`lib/videoAvatars.ts` に1行書くと、そのキャラクターが動画で動きます。動画がないキャラクターは、これまでの絵のままです。

## 1. 作る動画

キャラクターごとに、次の動画を作ります。

| ファイル名 | 中身 | 長さ | 必須 |
|---|---|---|---|
| `idle.mp4` | 聞いている。ゆっくり呼吸し、ときどきまばたき。口は閉じている | 5〜6秒 | 必須 |
| `talk.mp4` | 話している。口が動き、軽く身ぶり | 5〜6秒 | 必須 |
| `nod.mp4` | 1回、うなずく | 2〜3秒 | あるとよい |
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

- idle: `The character listens quietly, breathing gently, blinks naturally, very subtle head movement, mouth closed. Static camera. The last frame matches the first frame for a seamless loop.`
- talk: `The character talks to the camera in a natural, calm way, mouth moving as if speaking Japanese, small head and shoulder movements, eyebrows move slightly. Static camera. The last frame matches the first frame for a seamless loop.`
- nod: `The character nods once, slowly and kindly, then returns to the starting pose. Static camera.`
- smile: `The character listens with a warm, gentle smile, breathing gently, blinks naturally. Static camera. The last frame matches the first frame for a seamless loop.`
- worried: `The character listens with a slightly worried expression, eyebrows raised in the middle, breathing gently. Static camera. The last frame matches the first frame for a seamless loop.`

## 4. 注意

- 生成AIの利用規約で、作った絵と動画を、商用のアプリで使えるか確かめてください（有料プランで商用可、などの条件があります）。
- 実在の人物や、既存のキャラクターに似せないでください。
- 口の動きは、声とぴったりは合いません（話している間、talk を流します）。

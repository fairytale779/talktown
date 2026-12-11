# 일러스트 만들기 (GPT 이미지용 프롬프트)

파일을 만든 뒤 아래 폴더에 **파일 이름 그대로** 넣으면 앱에 자동으로 반영돼요. 코드 수정은 필요 없어요.
이미지가 없으면 지금처럼 기본 색 배경과 임시 캐릭터가 나와요.

| 무엇 | 폴더 | 파일 이름 | GPT에서 고를 크기 |
|---|---|---|---|
| 장소 배경 | `src/assets/places/` | `cafe.png` | 세로 1024×1536 |
| 캐릭터 | `src/assets/characters/` | `{이름}_base.png`, `{이름}_happy.png`, `{이름}_sad.png` | 정사각형 1024×1024, 배경 투명 |

**지금 필요한 것:** 카페 배경(완료) → 캐릭터. 마을 그림은 마을 화면을 만들 때 필요해요(아래 3번, 나중에).

## 만들 때 요령

* **같은 대화창에서 이어서 만들기.** 그림체가 맞춰져요. 첫 그림이 마음에 들면 "같은 그림체로 다음 것도 만들어줘"라고 이어가세요.
* 모든 프롬프트 앞에 아래 **공통 스타일**을 붙여 넣으세요.
* 배경에는 **사람을 그리지 않게** 해야 해요. 캐릭터는 앱이 그 위에 따로 올려요.
* 파일은 PNG로 저장하세요. 2MB가 넘으면 [squoosh.app](https://squoosh.app) 같은 곳에서 줄이면 폰에서 빨리 떠요.

### 공통 스타일 (모든 프롬프트 앞에 붙이기)

```
Style: cozy flat vector illustration for a mobile game, soft rounded shapes, gentle gradients, warm evening lighting, slightly muted pastel colors that look good on a dark navy app UI (#121318). Clean, simple, no outlines or thin dark outlines only, no text, no letters, no logos, no watermark.
```

## 1. 장소 배경 (세로 1024×1536)

캐릭터가 서는 자리를 비워 두는 게 중요해요. 위치는 앱 코드(`src/data/npcs.ts`, `npcs-new.ts`의 `spot`)에 맞춰 적었어요.

### 카페 — `cafe.png`

```
A cozy small coffee shop interior seen from the customer side, vertical mobile game background, NO people.
Upper part: back wall with a large window showing an evening street, a chalkboard menu (no readable text), shelves with cups and plants, warm pendant lights.
At about 40% from the top: a wooden barista counter spanning the full width, with an espresso machine on the far right side of the counter. The center of the counter top must be empty (a barista character will be placed there later).
Lower half: warm wooden floor with a small round table and chair on the left, another small table with a laptop on the right, a potted plant in a corner. Keep the middle and lower-middle floor open and uncluttered (characters will stand there).
```


## 2. 캐릭터 (정사각형 1024×1024, 투명 배경)

**한 사람씩, 같은 대화창에서** 기본 → 웃는 → 슬픈 표정 순서로 만드세요.
첫 장은 아래 프롬프트를 쓰고, 2·3장은 "같은 캐릭터, 같은 옷, 같은 구도로 표정만 바꿔줘: (happy / sad 문장)"이라고 요청하면 돼요.

### 캐릭터 공통 (공통 스타일 뒤에 붙이기)

```
Cute chibi character, upper body only (from the chest up), facing the viewer, centered, big round head, simple dot eyes, rosy cheeks, transparent background, no shadow on the ground, no text.
```

* happy 표정: `smiling widely with eyes closed in happy arcs, mouth open`
* sad 표정: `worried face, eyebrows tilted, small frown, a tiny sweat drop`

### 사람별 설명 (공통 문장 뒤에 붙이기)

| 파일 이름 | 설명 프롬프트 |
|---|---|
| `emma` | `A cheerful barista woman in her 20s, honey-blonde hair in a high ponytail, mint green apron over a white shirt, bright friendly expression.` |
| `ryan` | `A grumpy man in his 30s, short black hair, gray hoodie, slightly frowning eyebrows, holding a coffee cup, unimpressed look.` |
| `lily` | `A curious 7-year-old girl, brown hair in two pigtails, pink sweater, big sparkling eyes.` |
| `noah` | `A shy college student in his 20s, messy dark brown hair, round glasses, light green sweater, holding a notebook, gentle smile.` |
| `mochi` | `A cute baby sea otter mascot, brown fur with cream face and belly, holding a small blue pebble, round and soft.` |
| `me_female` | `A friendly young woman learner in her 20s, shoulder-length dark brown hair, lavender hoodie, neutral calm expression, seen from the front.` (표정은 base 하나만) |
| `me_male` | `A friendly young man learner in his 20s, short black hair, periwinkle blue hoodie, neutral calm expression, seen from the front.` (표정은 base 하나만) |

> 앱에서는 캐릭터가 작게 보여요(지름 60~80px). 머리가 크고 얼굴 표정이 또렷할수록 잘 보여요.

## 3. 마을 그림 (나중에 — 마을 화면을 만들 때)

지금은 앱이 카페에서 바로 시작해서 마을 화면이 없어요. 아래는 나중에 쓸 프롬프트예요. 파일 이름은 `village.png`, `{장소}_card.png`이고 크기는 가로 1536×1024예요.

### 마을 상단 — `village.png`

```
A charming tiny town seen from a slight bird's-eye view at sunset, horizontal banner illustration, NO people.
Small buildings around a winding road: a cozy cafe with a striped awning, a green park with round trees, a modern office building, a small airport tower in the distance, a hotel with warm windows, a formal building with columns. Soft warm lights in windows.
```

### 장소 카드 — `{장소}_card.png`

카드 아래쪽에 글자가 올라가니 **아래 1/3은 단순하게** 해 달라고 넣었어요.

| 파일 이름 | 프롬프트 (공통 스타일 뒤에) |
|---|---|
| `cafe_card` | `The exterior of a small cozy cafe with a striped awning and warm windows, evening, horizontal card illustration, NO people, keep the bottom third simple and dark.` |
| `park_card` | `A small green park with round trees, a bench and a pond, late afternoon, horizontal card illustration, NO people, keep the bottom third simple and dark.` |
| `office_card` | `A modern glass office building with a few lit windows, evening, horizontal card illustration, NO people, keep the bottom third simple and dark.` |
| `airport_card` | `An airport terminal with a control tower and a plane in the sky, dusk, horizontal card illustration, NO people, keep the bottom third simple and dark.` |
| `hotel_card` | `A boutique hotel entrance with a revolving door and warm lights, night, horizontal card illustration, NO people, keep the bottom third simple and dark.` |
| `interview_card` | `A formal office building entrance with columns and a neat lobby, morning, horizontal card illustration, NO people, keep the bottom third simple and dark.` |

## 넣은 뒤 확인

개발 서버가 켜져 있으면 파일을 넣는 즉시 화면이 바뀌어요(안 바뀌면 새로고침).
캐릭터가 배경의 엉뚱한 곳에 서 있으면 `src/data/npcs.ts`·`npcs-new.ts`의 `spot` 값(x: 왼쪽→오른쪽 %, y: 아래→위 %)만 조절하면 돼요. 저한테 스크린샷을 보여주시면 맞춰 드릴게요.

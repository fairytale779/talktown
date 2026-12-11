# 캐릭터 이미지

여기에 `{npc}_{face}.png` 파일을 넣으면 앱 전체에 자동으로 반영돼요. 파일이 없으면 임시 SVG 캐릭터가 나와요.

- npc: `emma`, `ryan`, `lily`, `noah`, `mochi`, `me_female`·`me_male`(나: 앱에서 고른 성별) (+ 나중에 `jake`, `sofia`, `grant`)
- 프롬프트: `docs/ILLUSTRATIONS.md`
- face: `base`, `happy`, `sad` (표정이 없으면 `base` 이미지로 대체)
- 배경 투명 PNG, 정사각형
- 예: `emma_base.png`, `emma_happy.png`, `emma_sad.png` (표정이 하나뿐이면 `mochi.png`처럼 이름만 써도 돼요)
- 원본(큰 파일)은 `art-original/`에 두고, 여기에는 400px로 줄인 파일을 넣어요 (폰 로딩 속도)

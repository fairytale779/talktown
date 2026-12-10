# Talk Town 핸드오프 패키지

## 구성
* `SPEC.md` — 개발 명세서. 화면별 정책, 대화 엔진, NPC 정의, 데이터 모델, 디자인 토큰, 개발 단계.
* `prototype/index.html` — 클릭형 프로토타입. 브라우저로 열면 바로 실행됨. 화면 흐름·디자인·캐릭터 참고용.

## Claude Code 사용법
1. 빈 프로젝트 폴더에 이 파일들을 그대로 넣는다.
2. 그 폴더에서 Claude Code를 실행한다.
3. 아래 첫 메시지를 붙여넣는다.

```
SPEC.md와 prototype/index.html을 읽고, SPEC.md 10장 개발 단계의 M1부터 시작해줘.
- 프로토타입의 화면·디자인·캐릭터를 React + TypeScript 컴포넌트로 옮기고, 우선 스크립트 대화로 전체 흐름이 동작하게 해줘.
- 기술 구성은 SPEC.md 3장을 따르되, 더 나은 선택이 있으면 시작 전에 이유와 함께 제안해줘.
- 단계가 끝날 때마다 폰에서 확인하는 방법을 알려주고, 다음 단계로 넘어가기 전에 나한테 확인받아줘.
```

## 실행 (개발)

```
npm install
npm run dev
```

* PC: http://localhost:5173
* 폰(같은 와이파이): `npm run dev` 출력의 `Network:` 주소 (예: http://192.168.0.150:5173)
* 현재 Node 16 호환을 위해 Vite 4.5를 사용 중. Node 20+로 올리면 Vite 최신으로 갱신 예정.

## 폴더 구조

* `src/data/` — NPC(`npcs.ts`), 장소·규칙 기본값(`places.ts`), 타입(`types.ts`)
* `src/components/Character.tsx` — 모든 캐릭터 표시. `src/assets/characters/{npc}_{face}.png`를 넣으면 자동 교체
* `src/screens/` — S00 Intro, S01 Village, S02~S03 Cafe, S04~S06 Talk, S07 Report, S08 Quiz
* `src/lib/` — IndexedDB(Dexie), 음성(브라우저 TTS, M2에서 Azure로 교체)
* `src/store.ts` — 앱 상태(Zustand) + 로컬 저장

## 준비물 (M2 이후 필요)
* Anthropic API 키 — AI 대화
* Azure Speech 키·리전 — 음성 인식, 발음 평가, 음성 합성
* 캐릭터 이미지 — `{npc}_{base|happy|sad}.png`, 배경 투명 PNG, 정사각형

# 캠퍼스 라이프 어시스턴트

연암공과대학교 학생을 위한 학교생활 대시보드예요. 수업, 공지, 과제, 학식, 교수님 평가를 한 화면에서 확인할 수 있어요.
PC와 모바일 모두 지원하고, 홈 화면에 앱처럼 설치할 수도 있어요(PWA).

> 학교 공식 서비스가 아닌 학생 팀 프로젝트예요.

## 주요 기능

| 메뉴 | 기능 |
|---|---|
| 메인 | 오늘 수업(지금·다음 수업), 마감 임박 과제, 학식(예시 메뉴), 학교·학과 공지 요약, 교수님 TOP 3, 날씨, 주요 뉴스 |
| 공지 | 학교·학과 홈페이지 최신 공지 (30분마다 갱신, 3일 이내 NEW 표시), 검색, AI 요약 보기 |
| 시간표 | 학과·학년·반별 주간 시간표, 공강 표시, 내 시간표 수업 추가·수정·삭제 |
| 과제 | 개인 과제 + 반 공통 과제(반 관리자가 등록), 완료 체크, 세부사항 창(설명·내 메모), 마감 알림 |
| 교수랭킹 | 별점·한줄평·해시태그 평가, 랭킹, 3D 교수님 카드(칭호 도장), 1위가 바뀌면 교체 연출 |
| 주변 맛집 | 카카오맵으로 학교·내 위치 주변 음식점·카페 검색 |

### 그 밖의 기능
- **반 관리자 모드**: 반마다 정한 관리자 코드를 입력하면 반 공통 과제와 반 공지를 등록할 수 있어요.
- **평가 조작 방지**: 같은 기기는 교수님 한 명당 하루 1번, IP당 1분 5번까지, 금칙어가 들어간 의견은 저장하지 않아요.
- **마감 알림**: 오늘·내일 마감인 미완료 과제를 브라우저 알림으로 알려 줘요. 앱을 연 날에만 동작해요.
- **앱 설치(PWA)**: 안드로이드 크롬은 바로 설치, 아이폰은 사파리 [공유 → 홈 화면에 추가]로 설치해요.

## 실행 방법

### 1. 준비물
- **Node.js 22.13 이상** (내장 SQLite `node:sqlite`를 사용해요)
- 따로 설치할 패키지는 없어요 (`npm install` 불필요).

### 2. 키 설정 (선택)
키가 없어도 사이트는 동작하고, 해당 기능만 꺼져요.

| 파일 | 내용 | 없으면 |
|---|---|---|
| `.env` | `.env.example`을 복사해서 `GEMINI_API_KEY` 입력 | 공지 AI 요약이 꺼짐 |
| `public/js/kakao-config.js` | 카카오 JavaScript 키 | 맛집 지도 화면에서 키를 직접 입력 |
| `data/admin-codes.json` | `data/admin-codes.example.json`을 복사해서 반별 관리자 코드 입력 | 반 공통 과제 등록 불가 |

세 파일 모두 `.gitignore`에 들어 있어 GitHub에 올라가지 않아요.

### 3. 실행
```bash
npm start
```
브라우저에서 http://localhost:3000 을 열면 돼요.

휴대폰에서 보거나 앱으로 설치하려면 https 주소가 필요해요. [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)를 설치한 뒤, 서버를 켠 상태에서 다른 터미널에 아래를 실행하세요.
```bash
npm run tunnel
```

## 폴더 구조

```
java-sc/
├─ server.js            서버 (정적 파일, 교수님 평가 API, 평가 조작 방지)
├─ server/
│  ├─ notices.js        학교·학과 홈페이지 공지 가져오기
│  ├─ ai.js             공지 AI 요약 (Gemini, 요약 결과 저장·하루 사용량 제한)
│  └─ class.js          반 공통 과제·반 공지, 반 관리자 코드 확인
├─ data/
│  ├─ professors.json   학과별 교수님 목록
│  └─ campus.db         평가·반 과제 데이터베이스 (서버가 자동 생성, Git 제외)
└─ public/              브라우저에 보이는 파일
   ├─ index.html        메인 페이지
   ├─ 맛집.html          주변 맛집 지도
   ├─ css/style.css
   ├─ js/
   │  ├─ data.js        학과·학년·반 시간표와 학식 데이터
   │  ├─ schedule.js    시간표, 과제, 반 관리자
   │  ├─ feedback.js    교수님 평가·랭킹
   │  ├─ prof-fx.js     교수님 카드, 1위 교체 연출
   │  ├─ notices.js     공지 목록, AI 요약 창
   │  ├─ menu.js        탭 이동, 소속(학과·학년·반) 설정
   │  ├─ app.js         날씨, 뉴스
   │  ├─ ui.js          화면 제목, 바로가기, 하단 안내 창
   │  ├─ deadline-alert.js  과제 마감 알림
   │  ├─ food-map.js    카카오맵 맛집 검색
   │  └─ pwa.js         앱 설치
   ├─ sw.js             서비스 워커 (오프라인일 때 마지막 화면 보여 주기)
   └─ manifest.json     앱 설치 정보
```

## API

| 방식 | 주소 | 설명 |
|---|---|---|
| GET | `/api/notices?dept=학과` | 학교·학과 최신 공지 |
| GET | `/api/notices/summary?url=&title=` | 공지 AI 요약 |
| GET | `/api/ai-status` | AI 요약 사용 가능 여부 |
| GET | `/api/professors` | 학과별 교수님 랭킹 데이터 |
| POST | `/api/professors/rate` | 교수님 평가 1건 저장 |
| GET | `/api/class?dept=&grade=&class=` | 반 공통 과제·반 공지 |
| POST·PUT·DELETE | `/api/class/assignments`, `/api/class/notices` | 반 공통 과제·공지 관리 (관리자 코드 필요) |

## 개인정보
- 회원가입이 없고 학번·이름·연락처를 받지 않아요.
- 소속, 내 시간표, 개인 과제, 메모는 브라우저(localStorage)에만 저장돼요.
- 교수님 평가는 별점·한줄평·해시태그만 저장하고 작성자는 저장하지 않아요. 도배 방지용 기기 번호는 7일 뒤 지워요.

## 사용한 외부 서비스
- 연암공과대학교 홈페이지 (공지)
- Google Gemini API (공지 요약)
- 카카오맵 JavaScript SDK (맛집 지도)
- Open-Meteo, wttr.in (날씨)
- Google 뉴스 RSS (주요 뉴스)

## 만든 사람
김도연 · 남우진 · 이준호 · 이재영

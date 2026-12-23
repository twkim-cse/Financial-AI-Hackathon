# 모음 (CardCheck)

> 쓰던 카드 그대로, 혜택은 더 많이.

흩어진 카드와 소비 내역을 한곳에 모아, 받을 수 있는 카드 혜택을 찾아주는 서비스입니다.
Financial AI Hackathon 팀 프로젝트입니다.

## 주요 기능

- **보유 카드 연결**: CODEF API로 카드사 계정을 연결해 보유 카드를 불러옵니다.
- **거래내역 동기화**: 카드별 승인내역을 가져옵니다.
- **소비 자동 분류**: 가맹점명과 업종을 기준으로 카테고리를 나눕니다.
- **약관 기반 혜택 파싱**: 카드 약관 텍스트나 PDF를 Gemini API로 구조화합니다.
- **혜택 분석·추천**: 예상 할인액, 전월실적 진행 상황, 더 유리한 카드, 소멸 임박 혜택을 알려줍니다.
- **카드 숨김**: 안 쓰는 카드를 분석에서 제외합니다.
- **인증**: JWT access / refresh 토큰 방식입니다.

## 기술 스택

| 구분 | 기술 |
|---|---|
| Backend | Java 21, Spring Boot, Spring Security, Spring Data JPA, JWT |
| Database | MySQL 8.0 (Docker Compose) |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Express |
| 외부 API | CODEF, Google Gemini |

## 구조

```
.
├── src/          # 백엔드 (Spring Boot), 포트 8090
├── frontend/     # 프론트엔드 (React + Express), 포트 3000
└── docker-compose.yml   # MySQL, 호스트 포트 3307
```

프론트엔드의 `/backend-api/*` 요청은 Express 서버가 백엔드로 전달합니다.

## 실행 방법

필요한 것: JDK 21, Docker, Node.js 20.19 이상, pnpm, CODEF API 키, Gemini API 키

아래 명령은 Git Bash, macOS, Linux 기준입니다.

### 1. 백엔드

```bash
cp .env.example .env      # 값 채우기
docker compose up -d      # MySQL 실행
set -a; source .env; set +a
./gradlew bootRun
```

### 2. 프론트엔드 (새 터미널)

```bash
cd frontend
cp .env.example .env
pnpm install
NODE_ENV=development pnpm exec tsx watch server/_core/index.ts
```

브라우저에서 http://localhost:3000 에 접속합니다.

## API

`/auth/register`, `/auth/login`, `/auth/refresh`를 제외한 요청에는 access 토큰이 필요합니다.

| 메서드 | 경로 | 설명 |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` | 회원 인증 |
| POST | `/cards/connect` | 카드사 계정 연결 |
| GET | `/cards` | 보유 카드 조회 |
| PATCH | `/cards/{cardId}/hide`, `/cards/{cardId}/show` | 카드 숨김 / 다시 표시 |
| POST | `/cards/{cardId}/sync` | 거래내역 동기화 |
| GET | `/cards/{cardId}/transactions` | 거래내역 조회 |
| GET | `/benefits`, `/benefits/category/{category}` | 카드 혜택 조회 |
| GET | `/recommendations` | 소비 분석 및 추천 |
| POST | `/admin/benefits/parse`, `/admin/benefits/parse-pdf`, `/admin/benefits/confirm` | 약관 파싱 및 확정 |
| POST | `/admin/transactions/reclassify` | 거래 카테고리 재분류 |

## 팀 구성

| 이름 | 담당 |
|---|---|
| 김태우 ([@twkim-cse](https://github.com/twkim-cse)) | 백엔드 |
| NagyeongAhn | 프론트엔드 |

원본 저장소: [Financial-AI-Hackathon-CardCheck](https://github.com/Financial-AI-Hackathon-CardCheck)

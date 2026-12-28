# 이때살걸

**과거에 샀던 주식이 지금 얼마가 되었을지 계산하고, 그 결과를 가볍게 공유하는 주식 회고 서비스**

[서비스 바로가기](https://ittaesalgeol.com) · [제품 문서](./PRODUCT.md) · [기술 결정 기록](./docs/adr)

## System Architecture

Cloudflare DNS는 운영 도메인을 Edge EC2의 고정 IP로 연결합니다. Edge의 Caddy가 HTTPS 요청을 받아 앱 EC2의 Ingress로 전달합니다. Next.js 프론트엔드는 ECS Service Connect를 통해 NestJS 백엔드에 접근합니다.

NestJS 백엔드는 외부 금융 데이터 REST API와 KIS WebSocket 연결을 관리합니다. 실시간 체결 정보는 백엔드에서 SSE로 변환해 클라이언트에 전달하고, 애플리케이션 로그와 운영 지표는 CloudWatch에서 수집합니다.

## Engineering Highlights

| 주제                 | 설계                                                                                                                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **외부 API 계약**    | KIS, 금융위원회, OpenDART의 REST API 명세는 `back/openapi/{provider}/rest/openapi.json`에서 관리하고 mock 시나리오는 `overlay.yaml`로 분리합니다. Orval은 API 호출과 응답 검증에 쓰는 `api.ts`, 개발 mock용 `api.msw.ts`, `api.scenarios.ts`를 생성합니다. |
| **내부 API 계약**    | `packages/api-client/openapi.json`은 NestJS DTO와 Zod 스키마에서 생성합니다. 이 파일로 type-safe API client를 생성합니다. 각 endpoint의 요청과 정상·오류 응답 타입을 명세에 포함하며 생성된 코드는 직접 수정하지 않습니다.                                 |
| **Error handling**   | 예상 가능한 domain error와 외부 API·WebSocket 오류는 `neverthrow`의 `Result`로 반환합니다. HTTP 응답을 만들 때 `Result`를 API 오류 응답으로 바꾸고 내부 오류는 그대로 노출하지 않습니다.                                                                   |
| **WebSocket → SSE**  | 백엔드가 외부 WebSocket의 인증, 구독, 재연결을 처리합니다. 연결 오류는 SSE로 브라우저에 전달하며 브라우저는 provider별 WebSocket 구현을 알 필요가 없습니다.                                                                                                |
| **Backend origin**   | 앱 EC2는 Edge에서 오는 8080 포트 요청을 허용합니다. 백엔드 포트는 인터넷에 공개하지 않습니다.                                                                                                                                                              |
| **패키지 단위 배포** | GitHub Actions는 각 앱의 운영 커밋을 기준으로 Turborepo에서 변경 영향을 확인하고 ECS 태스크 템플릿 변경도 반영해 배포 대상을 정합니다.                                                                                                                     |
| **Observability**    | Request ID를 response header와 JSON log에 함께 기록합니다. CloudWatch는 로그와 EC2 resource metric, 5xx metric을 수집하고 CloudWatch Alarm은 SNS로 알림을 보냅니다.                                                                                        |

## Infrastructure & Deployment

`main` 브랜치에 push하면 GitHub Actions가 Pulumi로 인프라 변경을 적용하고 배포 대상 앱의 Docker 이미지를 ECR에 올립니다. ECS에서 앱 버전을 교체할 때는 SSM 터널을 통해 새 버전의 상태를 확인하고 Playwright 테스트를 통과한 뒤 트래픽을 전환합니다.

## Tech Stack

| 영역               | 기술                                                                  |
| ------------------ | --------------------------------------------------------------------- |
| **Frontend**       | TypeScript, Next.js 16, React 19, TanStack Query, Tailwind CSS 4, Zod |
| **Backend**        | TypeScript, NestJS 11, RxJS, Zod, neverthrow                          |
| **Realtime**       | WebSocket, Server-Sent Events                                         |
| **API Contract**   | OpenAPI, OpenAPI Overlay, Swagger, Orval, generated type-safe client  |
| **Workspace**      | pnpm Workspace, Turborepo                                             |
| **Testing**        | Vitest, Playwright, MSW                                               |
| **Infrastructure** | Pulumi, Cloudflare DNS, AWS EC2, ECS, ECR, Docker, Caddy              |
| **Observability**  | CloudWatch Logs, Metrics, Alarms, SNS                                 |
| **CI/CD**          | GitHub Actions, Turborepo Affected                                    |

## Technical Decisions

- [외부 시장 데이터 공급자를 도메인 경계 밖으로 분리](./docs/adr/0001-market-data-provider-boundary.md)
- [예상 가능한 실패를 공개 API 오류 계약으로 모델링](./docs/adr/0002-public-api-error-contract.md)
- [OpenAPI에 오류 코드별 구체적인 스키마 생성](./docs/adr/0005-openapi-code-specific-error-schemas.md)
- [외부 REST 계약의 단일 기준 정의](./docs/adr/0007-external-rest-contract-source.md)

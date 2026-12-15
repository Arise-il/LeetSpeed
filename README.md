*This project has been created as part of the 42 curriculum by ykabili-, iel-ghou, abdnasse, oouhlale, a-hakki.*

# LeetSpeed — ft_transcendence

## Description

LeetSpeed is a full-stack competitive typing web application developed as part of the 42 curriculum. Players can practice typing, compete in real-time races, create private rooms, track their performance and interact with friends.

The project combines a responsive frontend, a REST API, real-time WebSocket communication, a relational database and a containerized infrastructure with HTTPS and operational monitoring.

Key features include typing practice, quick matchmaking, private races, rankings, player profiles, authentication, friends, notifications, private-room chat and an administration dashboard.

## Team Information

### Yassine Kabili (`ykabili-`)
**Roles:** Project Manager (PM), DevOps & Security Developer

- Coordinate project planning, integration and progress tracking.
- Design, deploy, secure and monitor the containerized infrastructure.
- Manage reverse proxy configuration, networking, database initialization and deployment troubleshooting.

### Ilyas El Ghoulti (`iel-ghou`)
**Roles:** Product Owner (PO), Frontend Developer

- Define product priorities and user-facing requirements.
- Develop typing practice, race, profile, leaderboard and chat interfaces.
- Integrate application APIs and live race events.

### Abdellatif Nasser-Allah (`abdnasse`)
**Roles:** Technical Lead, Backend Developer

- Coordinate technical decisions and frontend/backend contracts.
- Develop matchmaking, race sessions, progress synchronization, results and Elo ratings.
- Develop practice, profile and other application endpoints.

### Othman Ouhlale (`oouhlale`)
**Role:** Frontend Developer

- Develop shared frontend architecture, authentication, friends, notifications and private-room interfaces.
- Integrate quick matchmaking, administration, authenticated sockets and user feedback.

### Abdelaziz Hakki (`a-hakki`)
**Role:** Backend Developer

- Develop authentication, authorization, email verification and Google OAuth.
- Develop private-room, notification and administration APIs and related real-time events.

## Project Management

The team was organized into two frontend/backend pairs and a dedicated infrastructure role:

- Ilyas (frontend) and Abdellatif (backend): typing practice, player statistics and competitive race functionality.
- Othman (frontend) and Abdelaziz (backend): authentication, social functionality, private-room management and administration.
- Yassine: project coordination, infrastructure, security, monitoring and deployment integration.

The pairs collaborate on API and WebSocket contracts and share responsibility for integration across functional areas. Git and GitHub are used for version control, feature branches and pull requests. Direct pushes to `main` are restricted by branch protection. Discord is the team communication channel. Work is divided by feature and coordinated through API contracts, feature branches and pull requests; integration fixes are tracked in the repository history. The project manager coordinates progress and blockers, the product owner prioritizes features, and the technical lead coordinates implementation decisions.

## Instructions

### Prerequisites

- Git
- Docker Engine or Docker Desktop with Docker Compose v2 (`docker compose`)
- GNU Make for the project Makefile
- OpenSSL if generating local TLS certificates manually
- Available host ports: TCP 443 for HTTPS and TCP 3001 for local Grafana access (unless configured differently)
- Google OAuth credentials and a reachable SMTP service with valid credentials (required by the current Compose configuration)

Node.js 22 and PostgreSQL 18 are provided by the container images; local installations are not required for the Docker-based workflow.

### 1. Clone the repository

```bash
git clone https://github.com/Ykabili/transcendence.git
cd transcendence
```

### 2. Configure environment variables

Copy the repository’s example configuration and fill in the required values:

```bash
cp .env.example .env
```

Edit `.env` before starting the containers. The example contains an outdated OAuth callback and local mail settings; replace those with the correct Google callback and a reachable SMTP server. Add any required variables missing from the example, especially `SMTP_USER`, `SMTP_PASSWORD`, `SEED_ADMIN_PASSWORD`, `SEED_PLAYER_PASSWORD`, `FRONTEND_URL` and `CORS_ORIGIN`. Set `FRONTEND_URL=https://localhost` and `CORS_ORIGIN=https://localhost` for the default local deployment. The following variables are referenced by the current Compose configuration:

| Variables | Purpose |
| --- | --- |
| `DB_PASSWORD`, `APP_DB_PASSWORD` | Database administrator and restricted application credentials. |
| `POSTGRES_EXPORTER_PASSWORD` | Monitoring database account password. |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Independent JWT signing secrets. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Google OAuth configuration. |
| `FRONTEND_URL`, `CORS_ORIGIN` | Application origin (normally `https://localhost`). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASSWORD` | Email service configuration. |
| `ROOM_CUSTOM_PARAGRAPH_MIN`, `ROOM_CUSTOM_PARAGRAPH_MAX`, `ROOM_MAX_TIME_MIN`, `ROOM_MAX_TIME_MAX` | Private-room configuration limits. |
| `ELO_PRIVATE_MATCHES` | Private-match rating configuration. |
| `SEED_ADMIN_PASSWORD`, `SEED_PLAYER_PASSWORD` | Seed account credentials. |
| `GRAFANA_PASSWORD` | Grafana administrator password. |

For a local deployment, use `ROOM_CUSTOM_PARAGRAPH_MIN=20`, `ROOM_CUSTOM_PARAGRAPH_MAX=1000`, `ROOM_MAX_TIME_MIN=15`, `ROOM_MAX_TIME_MAX=300` and `ELO_PRIVATE_MATCHES=false` as in the example. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `SMTP_FROM`, `SMTP_USER` and `SMTP_PASSWORD` according to your mail provider. The Compose file does not start Mailpit; do not rely on the example hostname without a reachable mail service.

For local Google OAuth, register `https://localhost/api/auth/google/callback` as an authorized redirect URI. Ensure the callback, origin and actual deployment URL agree.

Generate independent secrets with `openssl rand -hex 32`. Never commit `.env` or private keys. Use URL-safe database passwords because Compose interpolates them into the Prisma connection URL.

### 3. Configure HTTPS

The NGINX container expects a TLS certificate and private key in `nginx/ssl/`. If they are not already generated by the project setup, local development certificates can be created with:

```bash
mkdir -p nginx/ssl
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout nginx/ssl/private.key \
  -out nginx/ssl/cert.pem \
  -subj '/CN=localhost' \
  -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1'
```

Ensure the private key is readable by the non-root NGINX process but not publicly accessible. A self-signed certificate is suitable for local testing only and may cause a browser trust warning. Use a trusted certificate for a public deployment.

### 4. Build and start the project

From the repository root:

```bash
docker compose up -d --build
```

The Compose configuration defines the application services, database, migration service and monitoring stack. Check that initialization and migrations finish successfully before using the application.

```bash
docker compose ps -a
docker compose logs migration
```

### 5. Access the services

| Service | Address |
| --- | --- |
| Web application | https://localhost |
| Grafana | http://127.0.0.1:3001 |
| Prometheus | Internal Docker network (`prometheus:9090`) |
| Backend and PostgreSQL | Internal Docker networks |

On rootless Docker installations where host port 443 is unavailable, use a mapping such as `8443:8443` and access `https://localhost:8443`. Update the application origin, CORS and OAuth callback configuration accordingly.

### 6. Manage the containers

| Command | Purpose |
| --- | --- |
| `make` / `make up` | Build and start the services. |
| `make build` | Build images. |
| `make down` | Remove containers and networks, preserving named volumes. |
| `make stop` | Stop containers. |
| `make restart` | Restart existing containers. |
| `make re` | Recreate services with a build. |
| `make ps` | Display service status. |
| `make logs` | Follow service logs. |
| `make health` | Display container status and query Prometheus targets. |
| `make config` | Validate Compose configuration. |
| `make clean` | Remove containers and images. |
| `make fclean` | Remove containers, images and persistent volumes after confirmation. |
| `make help` | Display available commands. |

**Warning:** `make fclean` permanently deletes stored data. Use it only when a full reset is intended.

### Usage

Open the application, create an account and verify your email, or authenticate with Google. Practice typing, view the leaderboard, or sign in and join a quick race. Create a private room to invite friends, choose passage settings and start a race when participants are ready. View results and player profiles after a match. Authorized administrators can manage users’ account status and typing passages.

## Technical Stack

| Technology | Purpose and justification |
| --- | --- |
| React 19 | Component-based frontend development. |
| Vite 8 | Frontend build tooling and development server. |
| TypeScript | Static typing and improved maintainability. |
| Tailwind CSS 4 | Utility-based frontend styling. |
| NestJS 12 / Node.js 22 | Structured backend framework and JavaScript runtime. |
| Prisma 7 | Database access, schema management and migrations. |
| PostgreSQL 18 | Relational storage with transactions, constraints and referential integrity for structured application data. |
| Docker / Docker Compose | Reproducible builds, service isolation and coordinated startup. |
| NGINX | Reverse proxy, TLS termination, static frontend delivery and request routing. |
| Prometheus | Centralized time-series metrics collection and alert-rule evaluation. |
| Grafana | Visualization of infrastructure metrics through provisioned dashboards. |
| cAdvisor | Container resource metrics. |
| NGINX Prometheus Exporter | Exposes NGINX status metrics to Prometheus. |
| PostgreSQL Exporter | Exposes PostgreSQL metrics to Prometheus. |
| OpenSSL | Local TLS certificate generation. |
| Git / GitHub | Version control and collaborative integration. |

Socket.IO supports real-time race updates, room state and notifications. JWT supports authenticated sessions; Google OAuth provides an alternative sign-in flow. React Router handles navigation, Lucide supplies icons, Argon2 supports password hashing, Passport integrates authentication strategies, Nodemailer handles email, and class-validator/Joi support input validation. Swagger, Vitest and MSW are included in the development stack for API documentation and testing.

### Infrastructure Architecture

```mermaid
flowchart LR
    U[Browser] -->|HTTPS| N[NGINX]
    N -->|Static files| F[React frontend build]
    N -->|API / WebSocket| B[NestJS backend]
    B -->|SQL via Prisma| D[(PostgreSQL)]
    M[Migration service] --> D
    C[cAdvisor] -->|Container metrics endpoint| P[Prometheus]
    N -->|stub_status| E[NGINX Exporter]
    D -->|Database statistics| Q[PostgreSQL Exporter]
    E -->|Metrics endpoint| P
    Q -->|Metrics endpoint| P
    G[Grafana] -->|PromQL queries| P
```

The metrics arrows above represent the direction of metric data; Prometheus initiates HTTP scrape requests to the exporters and cAdvisor.

NGINX is the application entry point. It serves the built frontend, forwards API requests to the backend and supports WebSocket upgrades. TLS is terminated at NGINX; internal proxy traffic uses HTTP.

Docker networks separate responsibilities:

| Network | Purpose |
| --- | --- |
| `proxy-network` | Communication between NGINX and backend, and NGINX status collection. |
| `database-network` | Restricted application/database communication. |
| `monitoring-network` | Internal network for Prometheus, Grafana and exporters. |
| `management-network` | Grafana management connectivity. |

The PostgreSQL exporter must also have a network path to the database. The migration service requires database access. Exporters provide controlled connections between the relevant networks.

### Infrastructure Security

- HTTPS with TLS 1.2 and TLS 1.3 at NGINX.
- API rate limiting configured in NGINX to mitigate excessive request rates (10 requests per second base rate, subject to location and burst configuration).
- Security headers, including frame protection and restrictions on browser permissions.
- Denial of requests for hidden files, such as `.env`.
- Non-root execution for NGINX and the backend production image.
- Linux capability removal and `no-new-privileges` on configured services.
- CPU and memory limits where supported by the Docker host.
- No public host-port mapping for the backend, database or Prometheus in the current Compose configuration.
- Separate database administrator, application and monitoring accounts; permissions are scoped to their responsibilities.
- Read-only configuration mounts where appropriate.
- Grafana bound to loopback with authentication and anonymous access disabled.

These measures reduce exposure and limit the impact of compromised components; they are not a guarantee against all attacks. cAdvisor requires access to host-level runtime information, which is a monitoring trust-boundary consideration.

### Monitoring and Observability

Prometheus uses a pull-based collection model, scraping configured metrics endpoints every 15 seconds in the monitoring configuration. It monitors its own availability, container resource usage, NGINX activity and PostgreSQL statistics through exporters.

Grafana queries Prometheus and presents dashboards for Docker containers, NGINX and PostgreSQL. Datasource and dashboard provisioning make the monitoring setup reproducible without manual dashboard imports. Prometheus alert rules are configured separately to detect defined infrastructure problems.

Alert-rule evaluation is distinct from external notifications. Notification delivery is not claimed here unless a notification integration is implemented and verified.

## Database Schema

The PostgreSQL database is defined in `backend/app/prisma/schema.prisma` and managed using Prisma migrations. The following overview is based on the repository schema.

| Model | Key fields (Prisma types) | Purpose |
| --- | --- | --- |
| User | `id: Int`, `username: String`, `email: String`, `passwordHash: String?`, `eloRating: Int`, `role: UserRole`, `status: AccountStatus` | Accounts, authentication, roles and rankings. |
| AuthToken | `id: Int`, `userId: Int`, `tokenHash: String`, `purpose: AuthTokenPurpose`, `expiresAt: DateTime` | Email verification and password reset tokens. |
| Friendship | `id: Int`, `requesterId: Int`, `addresseeId: Int`, `status: FriendshipStatus` | User relationships and requests. |
| Paragraph | `id: Int`, `text: String`, `difficulty: Difficulty`, `language: String`, `createdById: Int?` | Typing passages. |
| Room | `id: Int`, `roomCode: String`, `ownerId: Int`, `maxPlayers: Int`, `maxTime: Int`, `status: RoomStatus` | Private-room configuration and lifecycle. |
| RoomParticipant | `id: Int`, `roomId: Int`, `userId: Int`, `isReady: Boolean`, `joinedAt: DateTime` | Room membership and readiness. |
| Match | `id: Int`, `roomId: Int?`, `paragraphId: Int?`, `paragraphText: String`, `status: MatchStatus`, `winnerId: Int?` | Race sessions and outcomes. |
| MatchParticipant | `id: Int`, `matchId: Int`, `userId: Int`, `wpm: Int`, `accuracy: Float`, `position: Int?` | Per-player race results. |
| Notification | `id: Int`, `recipientId: Int`, `senderId: Int`, `type: NotificationType`, `isRead: Boolean` | Friend requests and room invitations. |

`?` indicates a nullable field. Each model has an integer primary key. Unique constraints prevent duplicate usernames, emails, room codes, friendship pairs and participant memberships.

```mermaid
erDiagram
    User ||--o{ AuthToken : owns
    User ||--o{ Friendship : requests
    User ||--o{ Friendship : receives
    User o|--o{ Paragraph : creates
    User ||--o{ Room : owns
    User ||--o{ RoomParticipant : joins
    Room ||--o{ RoomParticipant : contains
    Room o|--o{ Match : hosts
    Paragraph o|--o{ Match : supplies
    Match ||--o{ MatchParticipant : contains
    User ||--o{ MatchParticipant : plays
    User ||--o{ Notification : sends
    User ||--o{ Notification : receives
```

The schema does not define a persistent chat-message model. Chat history behavior should not be interpreted as permanent database-backed storage. A room can also reference one current match through `currentMatchId`. Quick matches need not belong to a room. See the Prisma schema for all fields, indexes and enum values.

## Features List

### Infrastructure and operational features

| Feature | Contributor | Functionality |
| --- | --- | --- |
| Containerized deployment | Yassine | Runs application and monitoring services through Docker Compose. |
| Multi-stage backend build | Yassine | Separates dependency installation and compilation from the production runtime. |
| HTTPS reverse proxy | Yassine | Provides a single application entry point and encrypted browser-to-proxy connections. |
| Frontend and API integration | Yassine, application team | Serves the frontend build and routes API requests to the backend. |
| WebSocket proxy support | Yassine | Forwards connection-upgrade requests for real-time features. |
| Container and network hardening | Yassine | Limits privileges, resource consumption and unnecessary network exposure. |
| Database deployment integration | Yassine, backend team | Integrates account initialization, persistent storage and Prisma migrations. |
| Infrastructure monitoring | Yassine | Collects Docker, NGINX and PostgreSQL metrics through Prometheus. |
| Grafana dashboards | Yassine | Provisions monitoring dashboards and datasource configuration. |
| Alert rules | Yassine | Configures Prometheus rules for infrastructure monitoring. |
| Container lifecycle automation | Yassine, Abdellatif | Simplifies project management through the Makefile. |

### Application features

| Feature | Contributors | Functionality |
| --- | --- | --- |
| Authentication and Google OAuth | Othman, Abdelaziz | Sign-up, sign-in, JWT sessions and Google authentication. |
| Email verification and password recovery | Othman, Abdelaziz (authentication and verification APIs) | Account verification and recovery interfaces and APIs. |
| Typing practice | Ilyas, Abdellatif | Practice passages, typing feedback and configurable practice interface. |
| Profiles and rankings | Ilyas, Abdellatif | Player statistics, profile editing and leaderboard display. |
| Quick matchmaking | Othman, Abdellatif | Queue for competitive matches and navigate to live races. |
| Real-time racing | Ilyas, Abdellatif | Live progress, race synchronization, results and forfeits. |
| Elo rating | Abdellatif, Othman | Calculate ratings and refresh them in the UI. |
| Private rooms | Othman, Abdelaziz, Abdellatif | Create and configure rooms, join, ready up and start races. |
| Friends and presence | Othman, Abdellatif | Manage friend requests and display online presence. |
| Notifications and invitations | Othman, Abdelaziz | Friend requests, room invitations and live notification updates. |
| Private-room chat | Ilyas (frontend and chat integration) | Display and restore chat messages and unread indicators. |
| Administration | Othman, Abdelaziz | Protected dashboard and paragraph validation / management APIs. |
| User activity analytics | Othman, Abdelaziz | Registered and online user counts, active and completed races, manual refresh and individual player statistics. |
| Custom design system | Othman, Ilyas | Shared semantic color palette, Inter typography, Lucide/SVG icons and reusable React components. |
| Search and pagination | Othman, Abdelaziz, Abdellatif | Username/email search, difficulty filtering, deterministic backend ordering and paginated results. |
| Avatar upload | Ilyas, backend team | JPEG/PNG/WebP validation, image preview, authenticated upload and replacement cleanup. |
| Game statistics and history | Ilyas, Abdellatif | Elo, rank, WPM, accuracy, wins, race counts and recent match records. |
| Privacy and terms pages | Othman | User-facing policy pages. |

## Modules

The modules implemented in LeetSpeed are based on the
ft_transcendence subject, version 21.2.

- Major module: 2 points.
- Minor module: 1 point.
- Required minimum: 14 points.

### Major Modules

| Module | Points | Implementation | Contributors |
| --- | --- | --- | --- |
| Use a framework for both the frontend and backend | 2 | React for the frontend and NestJS for the backend, providing a structured and maintainable application architecture. | Ilyas, Othman, Abdellatif, Abdelaziz |
| Implement real-time features using WebSockets | 2 | Socket.IO for live race progress, room synchronization, chat, notifications and online presence, with WebSocket support through NGINX. | All team members |
| Allow users to interact with other users | 2 | Friends management, player profiles, private-room chat and social interactions. | Ilyas, Othman, Abdellatif, Abdelaziz |
| Standard user management and authentication | 2 | Secure registration, login, profile editing, avatar uploads, friends management and online presence. | Ilyas, Othman, Abdellatif, Abdelaziz |
| Implement a complete web-based game | 2 | Competitive typing races with shared passages, live progress, time limits, performance calculations and match results. | Ilyas, Abdellatif, Othman, Abdelaziz |
| Remote players | 2 | Players on separate computers compete through synchronized server-side race sessions, with disconnection handling and reconnection mechanisms. | Ilyas, Abdellatif, Othman, Yassine |
| Multiplayer game (more than two players) | 2 | Private rooms supporting up to four simultaneous players, with readiness management and synchronized gameplay. | Othman, Abdelaziz, Ilyas, Abdellatif |
| Monitoring system with Prometheus and Grafana | 2 | Infrastructure monitoring using Prometheus, Grafana, cAdvisor, NGINX Exporter and PostgreSQL Exporter, with custom dashboards, alerting rules and secured Grafana access. | Yassine |

### Minor Modules

| Module | Points | Implementation | Contributors |
| --- | --- | --- | --- |
| Use an ORM for the database | 1 | Prisma ORM provides typed database access, relational schema management and automated migrations. | Abdellatif, Abdelaziz, Yassine |
| Remote authentication with OAuth 2.0 | 1 | Google OAuth authentication integrated with the backend and frontend. | Abdelaziz, Othman, Yassine |
| Game customization options | 1 | Configurable private rooms with custom paragraphs, difficulty levels, time limits and player limits. | Othman, Abdelaziz, Ilyas, Abdellatif |
| Complete notification system | 1 | Persistent friend-request and room-invitation notifications, read/unread management, acceptance and rejection, automatic notification cleanup and real-time synchronization through Socket.IO. | Othman, Abdelaziz |
| Custom-made design system | 1 | Custom Tailwind CSS theme, centralized color palette, Inter typography, Lucide icons, SVG assets and more than ten reusable component candidates. | Othman, Ilyas |
| Advanced search functionality | 1 | Case-insensitive username and email search, paragraph difficulty filtering, server-side sorting, pagination and debounced player search. | Othman, Abdelaziz, Abdellatif |
| File upload and management system | 1 | Avatar uploads supporting JPEG, PNG and WebP, client-side and server-side validation, file previews, submission indicators, authenticated uploads, persistent storage and automatic deletion of replaced avatars. | Ilyas, Abdellatif, Yassine |
| Game statistics and match history | 1 | Player statistics including wins, total races, best WPM, average WPM, accuracy, Elo rating, global ranking, recent match history and leaderboard integration. | Ilyas, Abdellatif |
| User activity analytics and insights dashboard | 1 | Administrator dashboard displaying registered users, online users, active races, completed races and individual player performance statistics. | Othman, Abdelaziz |

### Point Calculation

| Module Type | Number of Modules | Points |
| --- | ---: | ---: |
| Major | 8 | 16 |
| Minor | 9 | 9 |
| **Total** | **17** | **25** |
| Required minimum | | 14 |

The total represents the potential points of the selected
modules, subject to functional demonstration and validation
during peer evaluation.

## Individual Contributions

### Yassine Kabili — Project Manager, DevOps & Security

Responsible for the infrastructure that connects, deploys, secures and monitors the application's components.

#### Containerization and deployment

- Designed and maintained the Docker Compose architecture and service dependencies.
- Integrated the NGINX, NestJS and PostgreSQL services.
- Implemented a multi-stage backend Dockerfile using Node.js 22, reproducible dependency installation with `npm ci`, Prisma generation and a production runtime.
- Configured persistent storage for database data, application uploads and monitoring data.
- Integrated database initialization and the migration service with the application startup workflow, in coordination with backend development.
- Contributed to the Makefile to simplify container lifecycle management.
- Investigated remote access using Cloudflare Tunnel as a temporary testing approach; this is not claimed as permanent production hosting.

#### Reverse proxy and security

- Configured NGINX to serve the frontend, proxy API requests and forward WebSocket upgrades.
- Configured HTTPS termination, TLS certificates and security headers.
- Implemented API rate limiting and hidden-file request blocking.
- Restricted host-port exposure and separated service communication through dedicated Docker networks.
- Applied non-root execution, capability restrictions, privilege-escalation prevention and resource limits to appropriate containers.
- Integrated separate PostgreSQL accounts for administrative, application and monitoring responsibilities.
- Configured GitHub main-branch protection to require pull requests.

#### Monitoring

- Integrated Prometheus, Grafana, cAdvisor, NGINX Exporter and PostgreSQL Exporter.
- Configured scrape targets, evaluation intervals and alert-rule files.
- Integrated NGINX `stub_status` with its exporter.
- Provisioned Grafana datasource and dashboard configuration for repeatable deployment.
- Verified exporter connectivity using Prometheus queries, service logs and container status checks.
- Restricted Grafana access to the local host and kept Prometheus internal.

#### Challenges and solutions

| Challenge | Approach / outcome |
| --- | --- |
| PostgreSQL authentication failure | Inspected backend logs, verified credentials with PostgreSQL directly and integrated initialization of the application account. |
| Database schema initialization | Integrated Prisma generation and a separate migration workflow to prepare the schema during deployment. |
| Exporter connectivity | Inspected Docker network membership, status endpoints and runtime socket availability; verified scrape targets using Prometheus. |
| Grafana dashboard portability | Provisioned dashboards and datasource identifiers and replaced fixed time windows with relative time ranges. |
| Hidden-file requests returning the SPA fallback | Added NGINX hidden-file blocking so such requests are denied before the frontend fallback. |
| Rootless Docker compatibility | Identified privileged-port restrictions and unsupported CPU-limit configurations on some hosts. Higher host ports and host-compatible resource settings are possible workarounds. |
| Temporary public access and OAuth redirects | Investigated Cloudflare Tunnel and the need to keep public URLs, callback URLs and application origins consistent. Permanent hosting is not claimed. |

### Ilyas El Ghoulti — Product Owner & Frontend

- Built practice typing interactions, on-screen keyboard, error highlighting and restart shortcuts.
- Developed live race lanes, result views and race progress synchronization.
- Integrated profile, avatar and leaderboard APIs, including performance statistics and recent race history.
- Contributed reusable typing, race and profile components to the shared frontend design.
- Implemented private-room chat previews, unread-message handling and refresh recovery.
- Addressed UI challenges involving input focus, cursor consistency, race exits and tied placements.

### Abdellatif Nasser-Allah — Technical Lead & Backend

- Developed quick-race matchmaking, session identifiers and authorized synchronization.
- Implemented race start, progress, results, forfeits, draws and Elo calculations.
- Defined frontend/backend race contracts and developed profile and practice endpoints.
- Contributed to room integration, friend-request cancellation and Makefile development.
- Addressed circular gateway dependencies, countdown synchronization and no-input race handling.

### Othman Ouhlale — Frontend

- Established frontend tooling, routing, shared layouts and responsive components.
- Built sign-in, sign-up, verification and password recovery interfaces.
- Developed friends management, notifications, presence, private rooms and quick-race navigation.
- Integrated authenticated Socket.IO connections and token renewal.
- Built protected administration routes, the platform activity overview, user search and paragraph filtering/pagination.
- Developed shared theme tokens, responsive layouts and reusable design components.
- Addressed room recovery, avatar consistency, OAuth error feedback and paragraph configuration mismatches.

### Abdelaziz Hakki — Backend

- Implemented JWT authentication, cookie-based tokens, authorization guards and Google OAuth.
- Developed room APIs, custom paragraph configuration and difficulty-based passage selection.
- Developed notification APIs and real-time notification and room events.
- Implemented email verification and administration dashboard APIs, including platform activity counts and individual user statistics.
- Implemented admin search, filtering, pagination and notification lifecycle operations.
- Addressed room edge cases, WebSocket authentication and CORS issues.

## Resources

### Infrastructure and security references

- [Docker documentation](https://docs.docker.com/)
- [Docker Compose documentation](https://docs.docker.com/compose/)
- [Docker multi-stage builds](https://docs.docker.com/build/building/multi-stage/)
- [NGINX documentation](https://nginx.org/en/docs/)
- [NGINX rate limiting](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)
- [NGINX WebSocket proxying](https://nginx.org/en/docs/http/websocket.html)
- [PostgreSQL 18 documentation](https://www.postgresql.org/docs/18/)
- [Prisma documentation](https://www.prisma.io/docs)
- [Prometheus documentation](https://prometheus.io/docs/)
- [Grafana documentation](https://grafana.com/docs/grafana/latest/)
- [cAdvisor](https://github.com/google/cadvisor)
- [NGINX Prometheus Exporter](https://github.com/nginx/nginx-prometheus-exporter)
- [PostgreSQL Exporter](https://github.com/prometheus-community/postgres_exporter)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/)
- [Cloudflare Tunnel documentation](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/)

### Application development references

- [React](https://react.dev/)
- [NestJS](https://docs.nestjs.com/)
- [TypeScript](https://www.typescriptlang.org/docs/)
- [Vite](https://vite.dev/guide/)
- [Tailwind CSS](https://tailwindcss.com/docs)

### AI Usage

ChatGPT was used as a learning and troubleshooting assistant during the DevOps and Security work. Its use included:

- Understanding Docker architecture, Linux namespaces, cgroups, container privileges, networking and storage.
- Drafting and reviewing Dockerfiles, Docker Compose configuration, NGINX configuration and the Makefile.
- Understanding HTTPS, reverse proxying, CORS, WebSocket upgrades, rate limiting and least privilege.
- Troubleshooting database authentication, Prisma migrations, container startup and rootless Docker restrictions.
- Configuring and troubleshooting Prometheus, exporters, Grafana dashboards and alert rules.
- Exploring deployment options and diagnosing public URL and OAuth callback configuration issues.
- Drafting and organizing this README.

AI suggestions were used alongside hands-on implementation and testing, including container builds, logs, HTTP requests, database connectivity checks and Prometheus queries. This disclosure does not claim that every suggested configuration was adopted or independently verified.

AI usage described above is the confirmed DevOps usage and README drafting assistance. Individual AI usage by the other contributors was not documented in the available information.

## Known Limitations and Deployment Notes

- Local self-signed TLS certificates may trigger browser trust warnings.
- Rootless Docker environments may require an alternative HTTPS host port and adjusted resource limits.
- Temporary Cloudflare Tunnel URLs can change when the tunnel is restarted and should not be treated as a permanent deployment address.
- Removing persistent volumes destroys stored application and monitoring data.
- Browser compatibility beyond Chrome requires documented functional testing.
- The additional notification, advanced search and game statistics modules have the limitations described in the Modules section.

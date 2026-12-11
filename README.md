# Pulga

A self-hosted watch-together platform for your personal movie library. Upload your movies, watch them with friends in synchronized rooms, with transcoding to HLS and TMDB metadata integration.

## Features

- **Movie Library Management** - Upload and organize your personal movie collection
- **Watch Together** - Create synchronized watch rooms with a text chat
- **HLS Streaming** - HTTP Live Streaming with several qualities for adaptive playback
- **Multiple Audio & Subtitle Tracks** - Several audio tracks and text subtitles for each movie
- **Audio-only Content** - Podcasts and other audio files play with their poster, name and synopsis in the player
- **External Players** - A public playlist URL for VLC, VRChat and other HLS players

## Architecture

Pulga is a monorepo (pnpm workspaces + Turborepo) with four applications and six shared packages.

### Applications

- **frontend** - React application with Material UI
  - Vite + React 19
  - Material UI components and Tailwind CSS for layout
  - React Router for navigation
  - TanStack Query for data fetching, TanStack Form for forms
  - HLS.js for video playback

- **backend** - Express REST API
  - Authentication with Better Auth (OAuth2 only)
  - Authorization with a permission bitfield, checked on each request
  - Movie, upload, transcoding, room and user endpoints
  - Upload in parts, with a SHA-256 check for each part
  - WebSocket gateway for real-time room synchronization and chat

- **worker** - Background job processor
  - Probes uploaded files with `ffprobe` to find their streams
  - Transcodes streams with FFmpeg

- **gc** - Garbage collector
  - Deletes uploads that are not completed and have no change for 7 days
  - Deletes rooms with no activity for 2 days
  - Runs one time each day

### Packages

- **@app/auth** - Better Auth configuration
- **@app/common** - Shared schemas, types, errors and permissions
- **@app/db** - Prisma client and database models
- **@app/logger** - Centralized logging
- **@app/redis** - Redis client configuration
- **@app/services** - Business logic layer (movie, room, transcoding, upload, user, job queues, gateway, ffmpeg, tmdb)

## Tech Stack

### Frontend

- React 19
- Vite
- Material UI
- Tailwind CSS
- React Router
- TanStack Query and TanStack Form
- i18next
- HLS.js
- TypeScript

### Backend

- Express 5
- Better Auth (OAuth2)
- MongoDB + Prisma
- Redis (ioredis)
- BullMQ (job queues)
- WebSocket (ws)
- Zod
- TypeScript

### Infrastructure

- MongoDB 8 (replica set `rs0`)
- Redis
- SeaweedFS (S3-compatible storage)
- Nginx (reverse proxy in the Docker Compose files)
- Docker Compose for development, and for production on one machine
- Kubernetes (k3s) for production, with NGINX Gateway Fabric

### Media Processing

- FFmpeg and ffprobe
- HLS (HTTP Live Streaming) with 4-second segments
- WebVTT for subtitles

## Requirements

- Node.js >= 24.22.1 (see `.nvmrc`)
- pnpm >= 10.18.2
- Docker with Docker Compose, for the development services
- `ffmpeg` and `ffprobe` in the `PATH` of the machine that runs the worker

## Development Setup

`deploy/docker/docker-compose.dev.yaml` is for development only. For production, see [Production Deployment](#production-deployment).

### 1. Clone the repository

```bash
git clone https://github.com/eduardozgz/pulga.git
cd pulga
```

### 2. Environment configuration

```bash
cp .env.example .env
```

Then edit `.env`. Each variable has a comment in `.env.example`. In development the applications run on your machine and the data services run in Docker, so the host names in `.env` must be `localhost`: the comments that start with "Development:" give these values.

### 3. Install dependencies

```bash
pnpm install
```

This also generates the Prisma client.

### 4. Start the development services

```bash
pnpm dev:docker:up
```

This starts MongoDB, Redis, SeaweedFS, Nginx and RedisInsight from `deploy/docker/docker-compose.dev.yaml`. The MongoDB replica set is initialized automatically.

The application does not create the database indexes when it starts. Create them once, and again when the Prisma schema changes:

```bash
pnpm db:push
```

### 5. Start the applications

```bash
pnpm dev
```

To start only one application:

```bash
pnpm -F @app/frontend dev
pnpm -F @app/backend dev
pnpm -F @app/worker dev
pnpm -F @app/gc dev
```

### 6. Access the application

| Service             | Address                 | Note                                                |
| ------------------- | ----------------------- | --------------------------------------------------- |
| Application (Nginx) | http://localhost:8080   | Use this address. It proxies the three routes below |
| `/`                 | → frontend (Vite, 5173) |                                                     |
| `/api/`             | → backend (3000)        | The `/api` prefix is removed                        |
| `/hls/`             | → SeaweedFS (8333)      | Read only (GET and HEAD)                            |
| MongoDB             | localhost:27017         |                                                     |
| Redis               | localhost:6379          |                                                     |
| RedisInsight        | http://localhost:8082   |                                                     |
| SeaweedFS S3 API    | http://localhost:8333   | Filer on 8888, master on 9333                       |

### 7. Grant admin permissions

New users have no permissions (`0`), unless user auto-activation is enabled in the application settings. After your first login with OAuth2, give yourself the administrator permission:

```bash
docker exec MongoDB mongosh mongodb://localhost:27017/pulga --eval \
  'db.user.updateOne({ email: "<your-oauth2-email>" }, { $set: { permissions: 3 } })'
```

Then log out and log in again.

Permissions are a bitfield, defined in `packages/common/src/permissions.ts`:

| Permission  | Value | Allows                                              |
| ----------- | ----- | --------------------------------------------------- |
| `BASIC`     | 1     | Use the platform: catalog, player, rooms            |
| `ADMIN`     | 2     | Manage users and settings. Passes every other check |
| `UPLOADER`  | 4     | Upload movies                                       |
| `PROCESSOR` | 8     | Edit, transcode, publish and delete movies          |

The values are added together. `3` is `BASIC` + `ADMIN`. After this step, the administrator manages all other users from the application.

### 8. Stop the development services

```bash
pnpm dev:docker:down
```

## Development Commands

### Database

```bash
# Push the Prisma schema (collections and indexes) to the database
pnpm db:push

# Open Prisma Studio
pnpm db:studio
```

### Code quality

```bash
# Lint all packages
pnpm lint

# Fix linting issues
pnpm lint:fix

# Check formatting
pnpm format

# Fix formatting
pnpm format:fix

# Type checking
pnpm typecheck
```

The project has no automated tests.

### Build

```bash
# Build all packages
pnpm build
```

The container images are defined in `Dockerfile`, in the `Dockerfile` of each application and in `docker-bake.hcl`, and the CI/CD pipeline builds them. The cache settings in `docker-bake.hcl` point to a registry, so a local build with that file needs the image name variables (`BASE_IMAGE_NAME`, `FULL_IMAGE_NAME`, `FRONTEND_IMAGE_NAME`, `BACKEND_IMAGE_NAME`, `WORKER_IMAGE_NAME`, `GC_IMAGE_NAME`) set to a registry that you can push to. To build the images on one machine without a registry, see the notes at the end of `deploy/docker/docker-compose.yaml`. The frontend build needs `VITE_BACKEND_BASE_URL`.

### Translations

```bash
# Generate the TypeScript types of the translation keys
pnpm codegen
```

## Production Deployment

Production runs on Kubernetes (k3s):

- Manifests: [`deploy/k8s/`](./deploy/k8s/)
- Manual: [`deploy/k8s/README.md`](./deploy/k8s/README.md)

For one machine without Kubernetes, [`deploy/docker/docker-compose.yaml`](./deploy/docker/docker-compose.yaml) runs the production images with Docker Compose. It serves plain HTTP, so put a TLS reverse proxy in front of it. The comments in that file explain how to use it.

The CI/CD pipeline (`.github/workflows/ci.yml`) runs lint, type check and format check, then builds the images and pushes them to the GitHub Container Registry, in `ghcr.io/eduardozgz/pulga`. Each image has the commit SHA as its tag, and `latest` on the `main` branch.

### Known limitations

- **Private use.** PULGA was built for a small group of friends. By default, new accounts need the activation of an administrator. The free use of the TMDB API is for non-commercial use only.
- **No automated tests.** There is no test suite. The CI checks only lint, types and formatting.
- **HTTPS required.** The upload uses a browser function that is available only in a secure context: HTTPS, or `localhost`.
- **Backend address fixed at build time.** Vite writes `VITE_BACKEND_BASE_URL` into the frontend when the frontend is built, and the build stops if the value is empty. The CI reads it from the repository variable `VITE_BACKEND_BASE_URL`. One frontend image works for one address only.
- **MongoDB has no authentication in the Docker Compose files.** Keep it reachable only from the internal network. The Kubernetes manifests enable authentication.
- **Permissions on an open WebSocket.** The WebSocket checks the `BASIC` permission when it connects. If the permission is removed later, the open connection stays until it closes.
- **One user in two tabs of a room.** A room counts users, not tabs. When a user who has the room open in two tabs closes one, the room shows that the user left, and the other tab still plays.
- **Slow connections in a room.** When a movie arrives slower than it plays, the player of that viewer jumps again and again to follow the room, until the connection is fast enough. The other viewers are not affected.
- **Hardware encoders.** Only `libx264` and VideoToolbox were tested. NVENC and VAAPI are implemented and not tested yet.

## Project Structure

```
pulga/
├── apps/
│   ├── backend/              # Express REST API and WebSocket gateway
│   ├── frontend/             # React application
│   ├── worker/               # Probe and transcoding jobs
│   └── gc/                   # Garbage collector
├── packages/
│   ├── auth/                 # Better Auth configuration
│   ├── common/               # Shared schemas, errors and permissions
│   ├── db/                   # Prisma client and models
│   ├── logger/               # Logging configuration
│   ├── redis/                # Redis client
│   └── services/             # Business logic layer
├── tooling/
│   ├── eslint/               # Shared ESLint config
│   ├── prettier/             # Shared Prettier config
│   └── typescript/           # Shared TypeScript config
├── deploy/
│   ├── docker/               # Docker Compose: development services, and production on one machine
│   └── k8s/                  # Kubernetes manifests and the deployment manual (production)
├── docker-bake.hcl           # Image build targets
├── Dockerfile                # Base images for all services
└── turbo.json                # Turborepo configuration
```

## How It Works

### Movie upload flow

1. A user with the `UPLOADER` permission selects a video or audio file in the frontend.
2. The frontend splits the file into 50 MB parts and sends each part with its SHA-256 sum. An interrupted upload continues from the parts that are already stored.
3. The backend stores each part in the `uploads` bucket of SeaweedFS.
4. When the upload is complete, the backend asks a worker to probe the file. The worker uses `ffprobe` to find the video, audio and subtitle streams and the duration.
5. A movie entry is created in MongoDB. Its title and year come from the file name, and the service tries to find the movie in TMDB.

### Transcoding flow

1. A user with the `PROCESSOR` permission configures the transcodings of a movie: one output for each quality, audio track and subtitle track. Presets are available.
2. The backend adds each job to a queue in Redis (BullMQ). A worker with a free place takes the next job. If a worker stops during a job, the job starts again on a worker that runs.
3. The worker runs FFmpeg and stores the progress in Redis. While a job runs, the frontend reads it every 500 ms.
4. The segments and playlists are stored in the `hls` bucket, under `{movieId}/{transcodingId}/`.
5. When the transcodings are ready, the user can freeze them (this deletes the original upload) and publish the movie.

### Watch-together flow

1. A user creates a room and selects a movie.
2. The room, its users and its playback state are stored in Redis.
3. Users join the room through the WebSocket connection.
4. The owner controls the playback (play, pause, seek). The owner can allow all users to control play/pause, the timestamp, or both.
5. Each state change is sent to all room members in real time.
6. The player of each client follows the room state. Chat messages use the same connection.

## Configuration

### Transcoding settings

Each transcoding output has these settings:

| Setting          | Applies to   | Description                                         |
| ---------------- | ------------ | --------------------------------------------------- |
| `codec`          | All          | `h264` (video), `aac` (audio), `webvtt` (subtitles) |
| `bitrate`        | Video, audio | Target bitrate. Audio default: 192 kbit/s           |
| `width`/`height` | Video        | Output resolution                                   |
| `hdrToSdr`       | Video        | Tone mapping from HDR to SDR                        |
| `audioChannels`  | Audio        | Number of channels                                  |
| `audioNormalize` | Audio        | Loudness normalization (EBU R128)                   |

Only H.264, AAC and WebVTT are produced. At its first transcoding, the worker tests the hardware encoders in this order: VideoToolbox, NVENC, VAAPI, and uses the first one that works. If none works, the software encoder `libx264` is used. The variable `FFMPEG_ENCODER` selects one encoder without the test. Only text subtitles are supported; image subtitles are ignored.

### OAuth2 providers

Two providers are configured: **Discord** and **Google**. A provider is enabled when its client ID and client secret are set in the environment. There is no login with a password.

The callback URLs for the provider configuration are:

- `<BACKEND_BASE_URL>/auth/callback/discord`
- `<BACKEND_BASE_URL>/auth/callback/google`

## API

The backend serves the routes below at its root. In development and in production, the reverse proxy publishes them under `/api` and removes that prefix.

| Route                  | Purpose                                            | Permission                                   |
| ---------------------- | -------------------------------------------------- | -------------------------------------------- |
| `/auth/*`              | Better Auth (login, callback, session, logout)     | Public                                       |
| `/auth-providers`      | The OAuth2 providers that are enabled              | Public                                       |
| `/users`               | User management                                    | `ADMIN` (`DELETE /users/me`: any user)       |
| `/appsettings`         | Application settings (user auto-activation)        | `ADMIN`                                      |
| `/uploads`             | Upload in parts                                    | `UPLOADER`, and the upload must be yours     |
| `/movies`              | Catalog, details, edit and delete                  | `BASIC` to read, `PROCESSOR` to change       |
| `/movies/:id/playlist` | HLS playlist for players                           | Public                                       |
| `/transcodings`        | Transcoding configuration, start, cancel, progress | `PROCESSOR`. `BASIC` reads the configuration |
| `/rooms`               | Watch-together rooms                               | `BASIC`. Only the owner can change or delete |
| `/tmdb`                | TMDB genres, search and movie details              | `BASIC`                                      |

A user with `PROCESSOR` can also read the upload of a movie with `GET /uploads/:id`.

The WebSocket server listens on the same port as the HTTP server and has no path of its own. The frontend connects to the backend base URL with the `ws:` or `wss:` protocol. The connection needs a valid session and the `BASIC` permission.

## Storage

Pulga uses SeaweedFS as S3-compatible object storage, with two buckets. Each bucket has its own connection URL (`S3_UPLOADS_URL` and `S3_HLS_URL`), so each one can also be on another S3-compatible provider. The bucket name is the path of the URL; the templates use these names:

- **`uploads`**: the parts of each original upload, as `{partPrefix}{index}`. Only the application can read them.
- **`hls`**: the transcoded segments and playlists, as `{movieId}/{transcodingId}/{filename}`. Anonymous read access is allowed, and the reverse proxy publishes it at `/hls/`.

## Internationalization

The interface is translated with i18next. Two languages are available:

- English (`en-US`)
- Spanish (`es-ES`)

To add a new language:

1. Create a new folder in `apps/frontend/src/locales/<locale>/`
2. Add the translation files, with the same keys as `en-US`
3. Add the locale and its name to `apps/frontend/src/lib/i18n/index.ts`

`pnpm codegen` generates the types of the keys from `en-US`. Run it after you change the keys.

## License

MIT. See [LICENSE](./LICENSE).

## Acknowledgments

- [TMDB](https://www.themoviedb.org/) for movie metadata
- [FFmpeg](https://ffmpeg.org/) for media processing
- [SeaweedFS](https://github.com/seaweedfs/seaweedfs) for object storage

# ConnectHub – Community Forum & Real-Time Chat Platform

## Overview

ConnectHub is a full-stack community platform that combines discussion forums, real-time messaging, notifications, content moderation, search, and secure file storage into a single application.

The platform uses a modern architecture with containerized services, background job processing, and Progressive Web App support.

## Features

### Authentication and User Management
- User registration and login
- JWT-based authentication
- Password hashing
- Role-based access control
- User profile management

### Community Forum
- Create and browse discussion posts
- Categories and tags
- Upvoting and downvoting
- Threaded comments and replies
- Full-text post search

### Real-Time Chat
- Group chat rooms
- Direct messaging
- Real-time message delivery
- Typing indicators
- Socket.IO with Redis adapter

### Notifications
- Mention notifications
- Reply notifications
- Direct message notifications
- Read and unread notification management

### Content Moderation
- Report posts, comments, and messages
- Moderator dashboard
- Moderation queue
- Resolve and dismiss reports
- Request rate limiting
- Optional toxicity detection stub

### Background Processing
- BullMQ background job queues
- Scheduled daily digests
- Webhook registration
- Webhook delivery retries
- HMAC-signed webhook requests

### File Storage
- S3-compatible object storage using RustFS
- Authenticated file uploads
- File download and deletion
- User-specific file access
- File type and size validation
- Maximum upload size of 10 MB

### Progressive Web App
- Installable application
- Application icons and web manifest
- Service worker
- Offline fallback page
- Responsive user interface

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Backend | NestJS, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, bcrypt |
| Real-time Communication | Socket.IO |
| Caching and Messaging | Redis |
| Search Engine | Meilisearch |
| Background Jobs | BullMQ |
| Object Storage | RustFS, AWS S3 SDK |
| Backend Testing | Jest |
| Frontend Testing | Playwright |
| Containerization | Docker, Docker Compose |
| Version Control | Git, GitHub |

## System Architecture

```text
                 User / Browser
                       |
                 Next.js Frontend
                       |
          +------------+------------+
          |                         |
      NestJS API              WebSocket Server
          |                         |
          +------------+------------+
                       |
    +----------+-------+--------+----------+
    |          |                |          |
PostgreSQL   Redis        Meilisearch    RustFS
               |
             BullMQ
               |
       Background Workers
```

## Project Structure

```text
ConnectHub/
├── backend/
│   ├── prisma/
│   ├── src/
│   ├── Dockerfile
│   ├── init-storage.mjs
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   ├── Dockerfile
│   └── package.json
├── .github/
│   └── workflows/
├── .env.compose.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

## Prerequisites

- Git
- Docker Desktop
- Docker Compose
- Node.js 22 or compatible version for local development
- npm

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/rachanaumarji-lgtm/ConnectHub.git
cd ConnectHub
```

### 2. Configure environment variables

Create a file named `.env.compose` using `.env.compose.example` as a reference.

Configure the following variables:

```env
POSTGRES_PASSWORD=your_database_password
JWT_SECRET=your_secure_jwt_secret
MEILI_MASTER_KEY=your_search_master_key
S3_ACCESS_KEY=your_storage_access_key
S3_SECRET_KEY=your_storage_secret_key
```

Use strong credentials. Use a URL-safe database password for the current Docker Compose configuration.

Never commit actual credentials or private environment files.

### 3. Build the application

```bash
docker compose --env-file .env.compose build
```

### 4. Start the application

```bash
docker compose --env-file .env.compose up -d
```

Database migrations and storage bucket initialization are handled by dedicated initialization containers.

### 5. Verify container status

```bash
docker compose --env-file .env.compose ps -a
```

The migration and storage initialization containers should exit successfully with code 0.

## Application URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:3005 |
| Backend API | http://localhost:4000/api |
| WebSocket Server | http://localhost:4001 |
| Meilisearch | http://localhost:7700 |
| RustFS Console | http://localhost:9001 |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Register a user |
| POST | /api/auth/login | Authenticate a user |
| GET | /api/auth/me | Get authenticated user |
| GET | /api/posts | List posts |
| POST | /api/posts | Create a post |
| GET | /api/posts/:id | Retrieve a post |
| POST | /api/posts/:id/vote | Vote on a post |
| POST | /api/posts/:postId/comments | Create a comment |
| GET | /api/chat/rooms | List chat rooms |
| POST | /api/chat/rooms | Create a chat room |
| POST | /api/chat/rooms/direct | Create a direct conversation |
| GET | /api/chat/rooms/:roomId/messages | Retrieve messages |
| GET | /api/digests | Retrieve daily digests |
| POST | /api/digests/trigger | Trigger digest generation |
| POST | /api/storage/upload | Upload a file |
| GET | /api/storage | List uploaded files |
| GET | /api/storage/:id | Download a file |
| DELETE | /api/storage/:id | Delete a file |

Protected endpoints require a valid JWT access token.

## Automated Testing

### Backend Tests

```bash
cd backend
npm ci
npx prisma generate
npm test
```

### Frontend Tests

```bash
cd frontend
npm ci
npx playwright install chromium
npm run build
npx playwright test
```

## Docker Management

View running containers:

```bash
docker compose --env-file .env.compose ps -a
```

View application logs:

```bash
docker compose --env-file .env.compose logs -f
```

Stop the application:

```bash
docker compose --env-file .env.compose stop
```

Restart the application:

```bash
docker compose --env-file .env.compose up -d
```

Persistent Docker volumes preserve database records, Redis data, search indexes, and uploaded files.

Do not remove Docker volumes unless permanent data deletion is intended.

## Security Features

- JWT authentication
- Password hashing using bcrypt
- Role-based authorization
- Helmet security middleware
- CORS configuration
- Request rate limiting
- Input validation
- Private object storage
- File ownership verification
- Webhook signatures
- Environment-based credential management

## Implementation Notes and Limitations

- The application is configured for local development and demonstration.
- The API and WebSocket containers use the same NestJS application. Background workers and digest scheduling are enabled only in the API instance.
- RustFS provides S3-compatible storage as an alternative to MinIO.
- External webhook delivery requires an explicitly configured destination allowlist and has not been retested in the Docker deployment.
- The toxicity detection feature is a demonstration stub rather than a trained moderation model.
- PWA offline support provides an offline fallback page rather than fully offline messaging.
- File validation does not include malware scanning.
- Request rate limits are maintained per application instance.
- Dependency overrides are used to address selected transitive dependency security issues and should be reviewed during future upgrades.
- Production deployment would require HTTPS, stronger infrastructure security, monitoring, backups, and additional security testing.

## Future Enhancements

- Advanced AI-based content moderation
- Rich media messaging
- Push notifications
- Enhanced user profiles
- Distributed rate limiting
- Advanced analytics dashboard
- Cloud deployment and horizontal scaling

## Admin Dashboard and Role Management

ConnectHub includes a dedicated Admin Dashboard for managing registered accounts, platform permissions and account security.

### Administrator Features

- View platform statistics and registered accounts.
- Create administrators, moderators and regular users directly.
- Promote or demote existing users.
- Suspend and reactivate user accounts.
- Search users by username, display name or email.
- Filter accounts by role and account status.
- Automatically refresh account permissions.
- Disconnect suspended users from realtime chat.
- Protect administrators from modifying their own roles or suspending their own accounts.
- Protect the last active administrator.

### Role-Based Access Control

| Feature | User | Moderator | Administrator |
|---|---|---|---|
| Forum and realtime chat | Yes | Yes | Yes |
| Notifications and file storage | Yes | Yes | Yes |
| Report content | Yes | Yes | Yes |
| Moderation Dashboard | No | Yes | Yes |
| Admin Dashboard | No | No | Yes |
| Create accounts | No | No | Yes |
| Manage user roles | No | No | Yes |
| Suspend and reactivate accounts | No | No | Yes |
| View platform statistics | No | No | Yes |

### Admin API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/users` | List registered users |
| GET | `/api/admin/stats` | Retrieve platform statistics |
| POST | `/api/admin/users` | Create a new account |
| PATCH | `/api/admin/users/:id/role` | Update an account role |
| PATCH | `/api/admin/users/:id/suspension` | Suspend or reactivate an account |

All administrator endpoints are protected using JWT authentication and administrator authorization guards.

### Security Enhancements

- Role-based access control enforced on the backend.
- Password hashing using bcrypt with 12 salt rounds.
- Duplicate username and email prevention.
- Validated account creation requests.
- Database-backed authorization checks.
- Serializable transactions for privileged account updates.
- Password hashes excluded from API responses.
- Public registration restricted to regular user accounts.
- Automatic frontend session and permission checks.
- Periodic WebSocket account suspension checks.

### Accessing the Admin Dashboard

1. Start the application using Docker Compose.
2. Open `http://localhost:3005`.
3. Log in using an authorized administrator account.
4. Select **Admin Dashboard** from the navigation bar.
5. Select **Create New Account** to create additional accounts, or use User Management to modify existing accounts.

All three account roles use the same login page. Only existing administrators can create privileged accounts or promote other users.

### Additional Automated Testing

Admin management tests cover:

- Administrator authorization.
- Unauthorized account creation.
- Account creation for all three roles.
- Password hashing and password length validation.
- Duplicate account prevention.
- Role updates.
- Account suspension and reactivation.
- Administrator self-modification protection.
- Administrator permission revalidation.

### Current Limitations

- Frontend permission updates and WebSocket suspension checks use five-second polling rather than immediate event-driven revocation.
- Browser background throttling and network delays may affect frontend refresh timing.
- Administrator management tests primarily cover service-level behavior.
- The application is configured for local development and demonstration. Production deployment requires additional security hardening, monitoring and integration testing.

## Conclusion

ConnectHub demonstrates the integration of modern web development technologies, real-time communication, database management, background processing, search, object storage, and containerized deployment into a unified community platform.
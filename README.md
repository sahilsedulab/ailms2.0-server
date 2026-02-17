# ERP AI Server - Multi-Role Authentication with Keycloak

docker-compose down
docker-compose build app --no-cache
docker-compose up -d


A Node.js/Express backend with Keycloak authentication supporting hierarchical role-based approval workflow for educational institutions.

## Features

✅ **Multi-Role Authentication** - Support for 6 different roles with Keycloak  
✅ **Hierarchical Approval Workflow** - Manager-based approval system  
✅ **Fine-Grained Permission System** - CRUD, activation, and approval permissions  
✅ **Scope-Based Access Control** - Organization-level permission filtering  
✅ **PostgreSQL Database** - User data persistence with TypeORM  
✅ **Docker Compose Setup** - One-command deployment  
✅ **JWT Token Authentication** - Secure API access  
✅ **Audit Trail** - Track all approvals with timestamps  
✅ **Complete User Management** - Full CRUD with permission checks  

## Roles & Hierarchy

```
super_admin (auto-approved)
    ↓
university_admin (approved by super_admin)
    ↓
college_admin (approved by university_admin)
    ↓
hod (approved by college_admin)
    ↓
faculty & student (approved by hod)
```

## 📚 Documentation

- **[Signup Flow Guide](SIGNUP_FLOW_GUIDE.md)** - How users discover organizations and sign up
- **[Permission System](PERMISSION_SYSTEM.md)** - Complete permission matrix and rules
- **[Organization Creation Flow](ORGANIZATION_CREATION_FLOW.md)** - How to create universities, colleges, departments
- **[Thunder Client Guide](THUNDER_CLIENT_GUIDE.md)** - API testing examples
- **[Permission Testing Guide](PERMISSION_TESTING_GUIDE.md)** - Test all permission scenarios

## Quick Start

### Prerequisites
- **Docker Desktop** - [Download](https://www.docker.com/products/docker-desktop)
- **Node.js** (v18+) - [Download](https://nodejs.org/)
- **Git**

### Setup Steps

#### 1. Clone & Install
```bash
git clone <repository-url>
cd AiLearning-backend
npm install
```

#### 2. Start Docker Services
```bash
docker-compose up -d
```
Wait 30-60 seconds for Keycloak to initialize.

#### 3. Configure Keycloak (One-Time Setup)

**Access Keycloak:**
- Open http://localhost:8080
- Login: `admin` / `admin`
- Select `erpai-realm`

**Create Realm Roles:**
1. Go to **Realm roles** → **Create role**
2. Add these roles: `super_admin`, `university_admin`, `college_admin`, `hod`, `faculty`, `student`

**Configure Client Service Account:**
1. Go to **Clients** → `erpai-client` → **Settings**
2. Enable **Service accounts roles** → Save
3. Go to **Service account roles** tab → **Assign role**
4. Filter by **clients** → Select `realm-management`
5. Assign: `manage-users`, `view-users`, `query-users`, `view-realm`

#### 4. Run Migrations
```bash
npm run migration:run
```

#### 5. Start Development Server
```bash
npm run dev
```

#### 6. Create Super Admin

**Using Thunder Client/Postman:**
- POST `http://localhost:3000/api/signup/super_admin`
- Headers: `Content-Type: application/json`
- Body:
```json
{
  "email": "admin@example.com",
  "password": "Admin@123",
  "fullname": "Super Admin",
  "mobileNumber": "1234567890"
}
```

**Using Script:**
```bash
create-super-admin.bat
```

**Using cURL:**
```bash
curl -X POST http://localhost:3000/api/signup/super_admin \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@system.com",
    "password": "Admin123!",
    "fullname": "Super Admin",
    "mobileNumber": "+1234567890"
  }'
```

📖 **For detailed setup instructions, see [TEAM_SETUP_GUIDE.md](TEAM_SETUP_GUIDE.md)**

## Documentation

### 📚 Core Documentation
| Document | Description |
|----------|-------------|
| [TEAM_SETUP_GUIDE.md](TEAM_SETUP_GUIDE.md) | Complete team setup guide |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System architecture overview |
| [THUNDER_CLIENT_GUIDE.md](THUNDER_CLIENT_GUIDE.md) | Step-by-step API testing guide |

### 🔐 Permission System
| Document | Description |
|----------|-------------|
| [PERMISSION_SYSTEM.md](PERMISSION_SYSTEM.md) | Complete permission system documentation |
| [PERMISSION_QUICK_REFERENCE.md](PERMISSION_QUICK_REFERENCE.md) | Quick reference for permissions |
| [PERMISSION_DIAGRAMS.md](PERMISSION_DIAGRAMS.md) | Visual diagrams and flowcharts |
| [PERMISSION_TESTING_GUIDE.md](PERMISSION_TESTING_GUIDE.md) | Comprehensive testing guide |
| [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) | Implementation details and summary |

### 🏢 Organization Management
| Document | Description |
|----------|-------------|
| [ORGANIZATION_CREATION_FLOW.md](ORGANIZATION_CREATION_FLOW.md) | How to create universities, colleges, departments, subjects |

## API Endpoints

### Authentication
- `POST /api/auth/signup/:role` - Register new user
- `POST /realms/erpai-realm/protocol/openid-connect/token` - Login (Keycloak)

### Approval Management
- `GET /api/auth/approvals/pending` - Get pending approvals
- `POST /api/auth/approvals/approve/:userId` - Approve user
- `POST /api/auth/approvals/reject/:userId` - Reject user

### User Management (NEW)
- `GET /api/users/me` - Get own profile
- `PUT /api/users/me` - Update own profile
- `GET /api/users` - Get all viewable users
- `GET /api/users/:userId` - Get specific user
- `GET /api/users/role/:role` - Get users by role
- `PUT /api/users/:userId` - Update user (permission required)
- `DELETE /api/users/:userId` - Delete user (Super Admin only)
- `POST /api/users/:userId/activate` - Activate user
- `POST /api/users/:userId/deactivate` - Deactivate user

### Protected Routes
- `GET /api/auth/protected` - Test JWT authentication

## Tech Stack

- **Backend**: Node.js, Express, TypeScript
- **Authentication**: Keycloak (OpenID Connect)
- **Database**: PostgreSQL
- **ORM**: TypeORM
- **Containerization**: Docker, Docker Compose

## Project Structure

```
├── src/
│   ├── controllers/
│   │   └── AuthController.ts       # Authentication & approval logic
│   ├── entities/
│   │   └── User.ts                 # User entity with approval fields
│   ├── services/
│   │   └── KeycloakAdminService.ts # Keycloak API integration
│   ├── routes/
│   │   └── index.ts                # API routes
│   ├── migrations/
│   │   └── 1733270000000-CreateUserTable.ts
│   ├── app.ts                      # Express app setup
│   ├── server.ts                   # Server entry point
│   └── ormconfig.ts                # TypeORM configuration
├── docker-compose.yml              # Docker services
├── Dockerfile                      # App container
├── package.json
└── tsconfig.json
```

## Environment Variables

See `.env` file:

```env
# Application
PORT=3000

# PostgreSQL
PG_HOST=db
PG_PORT=5432
PG_USER=postgres
PG_PASSWORD=root
PG_DATABASE=erpaidb

# Keycloak
KEYCLOAK_REALM=erpai-realm
KEYCLOAK_CLIENT_ID=erpai-client
KEYCLOAK_CLIENT_SECRET=your-client-secret
KEYCLOAK_BASE_URL=http://keycloak:8080/
KEYCLOAK_ADMIN_USER=admin
KEYCLOAK_ADMIN_PASSWORD=admin

# Session
SESSION_SECRET=your-session-secret
```

## Development

### Run Locally
```bash
# Start only DB and Keycloak
docker-compose up -d db keycloak

# Update .env to use localhost
# Then run dev server
npm run dev
```

### Build
```bash
npm run build
```

### Run Migrations
```bash
npm run migration:run
npm run migration:revert  # Rollback
```

## How It Works

### 1. Registration
- User registers via `/api/signup/:role`
- If super_admin: Auto-approved, can login immediately
- If other role: Created but disabled in Keycloak, awaits approval

### 2. Approval
- Manager logs in and gets JWT token
- Manager calls `/api/approvals/pending` to see users in their scope
- Manager approves or rejects
- Approved users are enabled in Keycloak and can login

### 3. Scope Filtering
- Managers only see users within their organizational scope
- Example: HOD in DEPT001 cannot approve students from DEPT002

## Security

- ✅ JWT token validation on all protected routes
- ✅ Role-based access control via Keycloak
- ✅ Organizational scope validation
- ✅ Disabled accounts for unapproved users
- ✅ Audit trail for all approvals
- ✅ Service account with minimal permissions

## Testing

See [APPROVAL_WORKFLOW.md](APPROVAL_WORKFLOW.md) for complete test scenarios.

**Quick Test:**
```bash
# 1. Register super admin
curl -X POST http://localhost:3000/api/signup/super_admin \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.com","password":"Pass123!","fullname":"Admin","mobileNumber":"+1234567890"}'

# 2. Login
curl -X POST http://localhost:8080/realms/erpai-realm/protocol/openid-connect/token \
  -d "grant_type=password&client_id=erpai-client&client_secret=YOUR_SECRET&username=admin@test.com&password=Pass123!"

# 3. Access protected route
curl http://localhost:3000/api/protected \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Keycloak won't start | Wait 30-60 seconds, check logs: `docker-compose logs keycloak` |
| Can't login after approval | Verify user is enabled in Keycloak admin console |
| No pending approvals | Check organizational scope matches |
| Migration fails | Enable UUID extension: See [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) |

## Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -am 'Add feature'`
4. Push to branch: `git push origin feature-name`
5. Submit pull request

## License

MIT

## Support

For issues and questions:
- Check documentation files
- Review [QUICK_REFERENCE.md](QUICK_REFERENCE.md)
- See [TROUBLESHOOTING section in SETUP.md](SETUP.md#troubleshooting)

## Roadmap

- [ ] Email notifications for approvals
- [ ] Bulk approval functionality
- [ ] Approval dashboard UI
- [ ] Multi-level approval workflow
- [ ] Approval expiration/auto-reject
- [ ] Enhanced audit logging

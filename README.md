# CIMB Niaga Backend API

Backend API untuk aplikasi CIMB Niaga Digital Banking.

## Deploy ke Railway

### 1. Persiapan Database

Railway menyediakan MySQL. Buat database baru di Railway:
1. Buka [Railway](https://railway.app)
2. New Project → Add MySQL
3. Copy connection string

### 2. Deploy Backend

1. Push backend ke GitHub (buat repo baru untuk backend saja)
2. Di Railway: New Project → Deploy from GitHub repo
3. Pilih repository backend Anda

### 3. Set Environment Variables

Di Railway Dashboard → Variables, tambahkan:

```
PORT=3000
NODE_ENV=production
DB_HOST=<dari Railway MySQL>
DB_PORT=3306
DB_USER=<dari Railway MySQL>
DB_PASSWORD=<dari Railway MySQL>
DB_NAME=railway
JWT_SECRET=your_super_secret_jwt_key_change_this
JWT_EXPIRES_IN=7d
OTP_EXPIRY_MINUTES=5
EMAIL_ENABLED=false
```

### 4. Setup Database Tables

Setelah deploy, jalankan SQL dari `config/database-setup.js` di Railway MySQL console.

## API Endpoints

- `POST /api/auth/send-otp` - Send OTP
- `POST /api/auth/verify-otp` - Verify OTP
- `POST /api/auth/register` - Register
- `POST /api/session/login` - Login
- `POST /api/session/logout` - Logout
- `GET /api/accounts` - Get accounts
- `GET /api/customer/profile` - Get profile

## Local Development

```bash
npm install
cp .env.example .env
# Edit .env with your local MySQL credentials
npm run dev
```

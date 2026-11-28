# Vibe Coding API

Backend API untuk registrasi user, login berbasis session, dan pengelolaan
profil user. Aplikasi menggunakan Bun dan ElysiaJS, dengan MySQL sebagai
database dan Drizzle ORM untuk schema, query, serta migration.

## Fitur

- Registrasi user dengan password yang di-hash menggunakan bcrypt.
- Login dengan pembuatan session token UUID.
- Melihat profil user berdasarkan Bearer token.
- Logout dengan menghapus session aktif.
- Swagger UI dan OpenAPI JSON untuk eksplorasi API.

## Teknologi dan Library

| Teknologi / library | Kegunaan |
| --- | --- |
| Bun | Runtime JavaScript/TypeScript, package manager, dan test runner |
| TypeScript | Bahasa implementasi aplikasi |
| ElysiaJS | Framework HTTP API dan validasi request |
| `@elysiajs/swagger` | Swagger UI dan pembuatan OpenAPI specification |
| Drizzle ORM | Schema database dan akses data bertipe |
| Drizzle Kit | Generate dan menjalankan migration |
| MySQL | Database relasional |
| `mysql2` | Driver koneksi MySQL untuk Drizzle |
| `bcryptjs` | Hash dan verifikasi password |
| `dotenv` | Memuat konfigurasi dari file `.env` |

## Struktur dan Arsitektur Project

```text
.
├── index.ts                    # Entry point; menjalankan server Elysia
├── package.json                # Scripts dan dependency
├── bun.lock                    # Lockfile Bun
├── tsconfig.json               # Konfigurasi TypeScript
├── drizzle.config.ts           # Konfigurasi Drizzle Kit
├── .env.example                # Contoh konfigurasi environment
├── drizzle/                    # SQL migration dan snapshot schema
├── src/
│   ├── app.ts                  # Registrasi plugin dan endpoint aplikasi
│   ├── config/
│   │   └── env.ts              # Membaca konfigurasi environment
│   ├── db/
│   │   ├── index.ts            # Pool MySQL dan instance Drizzle
│   │   └── schema.ts           # Definisi tabel dan relasi
│   ├── routes/
│   │   └── users-route.ts      # Route, validasi input, dan HTTP response
│   └── services/
│       └── users-service.ts    # Logic bisnis user dan session
└── test/
    └── api.test.ts             # Test API dengan Bun test
```

### Konvensi

- Route diletakkan di `src/routes` dan menggunakan pola nama
  `<resource>-route.ts`, misalnya `users-route.ts`.
- Logic bisnis dan operasi database terkait use case diletakkan di
  `src/services`, menggunakan pola `<resource>-service.ts`.
- `src/db/schema.ts` adalah sumber definisi schema Drizzle; perubahan schema
  database perlu disertai migration.
- `src/app.ts` menggabungkan plugin dan route. `index.ts` hanya menginisialisasi
  server dan mendengarkan pada port yang dikonfigurasi.
- Test disimpan dalam folder `test` dan dijalankan melalui Bun test.

## Schema Database

Migration aktif berada di folder `drizzle/`.

### `users`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | integer | Primary key, auto increment |
| `name` | varchar(255) | Wajib diisi |
| `email` | varchar(255) | Wajib diisi dan unik |
| `password` | varchar(255) | Wajib diisi; menyimpan bcrypt hash, bukan password asli |
| `created_at` | timestamp | Default waktu pembuatan record |

### `sessions`

| Kolom | Tipe | Aturan |
| --- | --- | --- |
| `id` | integer | Primary key, auto increment |
| `token` | varchar(255) | Wajib diisi dan unik; berisi UUID session |
| `user_id` | integer | Foreign key ke `users.id`, wajib diisi |
| `created_at` | timestamp | Default waktu pembuatan session |

Relasi `sessions.user_id` menggunakan penghapusan cascade: session user ikut
dihapus saat user terkait dihapus. Logout menghapus session yang tokennya
digunakan.

## API

Swagger UI tersedia di `http://localhost:3000/swagger` dan dokumen OpenAPI JSON
tersedia di `http://localhost:3000/swagger/json` setelah aplikasi dijalankan.
Untuk mencoba API protected dari Swagger UI:

1. Buat akun melalui `POST /api/users`.
2. Login melalui `POST /api/users/login` dan salin token UUID pada `data`.
3. Klik **Authorize** di Swagger UI dan masukkan token tersebut.
4. Jalankan `GET /api/users/current` atau `DELETE /api/users/logout`.

Jangan menyertakan awalan `Bearer ` pada field Authorize; Swagger UI
menambahkannya sesuai konfigurasi HTTP Bearer.

| Method | Path | Keterangan | Auth |
| --- | --- | --- | --- |
| `GET` | `/` | Informasi status dasar API | Tidak |
| `GET` | `/health` | Status aplikasi dan koneksi database | Tidak |
| `GET` | `/api/users` | Daftar user tanpa password | Tidak |
| `POST` | `/api/users` | Registrasi user | Tidak |
| `POST` | `/api/users/login` | Login dan membuat session | Tidak |
| `GET` | `/api/users/current` | Mengambil profil user dari token | Bearer |
| `DELETE` | `/api/users/logout` | Menghapus session aktif | Bearer |

### Registrasi — `POST /api/users`

Request:

```json
{
  "name": "aab",
  "email": "aab@example.com",
  "password": "ajarkan"
}
```

`name`, `email`, dan `password` wajib diisi dan maksimal 255 karakter.
Password di-hash dengan bcrypt sebelum disimpan.

Response sukses (`201`):

```json
{
  "data": "ok"
}
```

Jika email telah digunakan, API mengembalikan `409`:

```json
{
  "error": "email sudah terdaftar"
}
```

### Login — `POST /api/users/login`

Request:

```json
{
  "email": "aab@example.com",
  "password": "ajarkan"
}
```

Response sukses (`200`) berisi UUID token:

```json
{
  "data": "session-uuid-token"
}
```

Kredensial tidak valid menghasilkan `401`:

```json
{
  "error": "email atau password salah"
}
```

### User saat ini — `GET /api/users/current`

Kirim header:

```text
Authorization: Bearer <token>
```

Response sukses berisi profil tanpa password atau token:

```json
{
  "data": {
    "id": 1,
    "name": "aab",
    "email": "aab@example.com",
    "created_at": "timestamp"
  }
}
```

Token tidak ada atau tidak valid menghasilkan `401` dengan
`{ "error": "unauthorized" }`.

### Logout — `DELETE /api/users/logout`

Kirim header `Authorization: Bearer <token>`. Response sukses (`200`):

```json
{
  "data": "ok"
}
```

Session dengan token tersebut akan dihapus. Token yang tidak ada atau tidak
valid menghasilkan `401` dengan `{ "error": "unauthorized" }`.

## Setup Project

### Prasyarat

- Bun telah terpasang.
- MySQL telah berjalan dan dapat diakses.
- Database aplikasi sudah dibuat, misalnya `app_db`.

### Install dan konfigurasi

Install dependency:

```bash
bun install
```

Salin `.env.example` menjadi `.env`, lalu sesuaikan konfigurasi:

```env
PORT=3000
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_DATABASE=app_db
MYSQL_USER=root
MYSQL_PASSWORD=
```

Jalankan migration ke database yang dikonfigurasi:

```bash
bunx drizzle-kit migrate
```

## Menjalankan Aplikasi

```bash
bun run index.ts
```

Server berjalan di `http://localhost:3000` secara default. Swagger dapat dibuka
di `http://localhost:3000/swagger`.

## Menjalankan Test

Jalankan seluruh test:

```bash
bun test
```

atau gunakan script project:

```bash
bun run test
```

Test validasi request dan Swagger dapat berjalan tanpa koneksi database.
Integration test database bersifat opt-in dan memerlukan database test yang
sudah dimigrasi. Aktifkan dengan PowerShell:

```powershell
$env:RUN_INTEGRATION_TESTS = "1"
bun test
```

Integration test menggunakan email berawalan `bun-test-` dan membersihkan
session serta user test sebelum dan sesudah skenario. Gunakan hanya database
khusus pengujian saat menjalankan integration test.

import { Elysia } from 'elysia';
import { swagger } from '@elysiajs/swagger';

import { db, ensureDatabaseReady, schema } from './db/index.ts';
import { usersRoute } from './routes/users-route.ts';

export const app = new Elysia()
  .use(
    swagger({
      documentation: {
        info: {
          title: 'Vibe Coding API',
          version: '1.0.0',
          description:
            'API untuk registrasi user, autentikasi berbasis session, dan pengelolaan user.',
        },
        tags: [
          { name: 'System', description: 'Status aplikasi dan database.' },
          { name: 'Users', description: 'Registrasi dan pengelolaan user.' },
          { name: 'Authentication', description: 'Login dan session user.' },
        ],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'UUID',
            },
          },
        },
      },
      path: '/swagger',
      specPath: '/swagger/json',
      provider: 'swagger-ui',
    }),
  )
  .use(usersRoute);

app.get(
  '/',
  () => ({
    name: 'vibe-coding-api',
    status: 'running',
    message: 'Welcome to the Bun + Elysia + Drizzle + MySQL starter project.',
  }),
  {
    detail: {
      tags: ['System'],
      summary: 'Get API status',
      description: 'Mengembalikan informasi dasar bahwa API sedang berjalan.',
      responses: {
        200: {
          description: 'API berjalan dan dapat menerima request.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'status', 'message'],
                properties: {
                  name: { type: 'string' },
                  status: { type: 'string', example: 'running' },
                  message: { type: 'string' },
                },
              },
              example: {
                name: 'vibe-coding-api',
                status: 'running',
                message:
                  'Welcome to the Bun + Elysia + Drizzle + MySQL starter project.',
              },
            },
          },
        },
      },
    },
  },
);

app.get(
  '/health',
  async () => {
    const dbStatus = await ensureDatabaseReady();

    return {
      status: dbStatus.ready ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      database: dbStatus,
    };
  },
  {
    detail: {
      tags: ['System'],
      summary: 'Check API and database health',
      description:
        'Memeriksa status server dan konektivitas MySQL. Status dapat bernilai ok atau degraded.',
      responses: {
        200: {
          description: 'Health check selesai, termasuk saat database degraded.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status', 'timestamp', 'database'],
                properties: {
                  status: { type: 'string', enum: ['ok', 'degraded'] },
                  timestamp: { type: 'string', format: 'date-time' },
                  database: {
                    type: 'object',
                    required: ['ready', 'message'],
                    properties: {
                      ready: { type: 'boolean' },
                      message: { type: 'string' },
                    },
                  },
                },
              },
              example: {
                status: 'ok',
                timestamp: '2026-01-01T10:00:00.000Z',
                database: { ready: true, message: 'MySQL connection is ready.' },
              },
            },
          },
        },
      },
    },
  },
);

app.get(
  '/api/users',
  async () => {
    if (!db) {
      return {
        message: 'Database client is not available.',
        users: [],
      };
    }

    try {
      const users = await db
        .select({
          id: schema.users.id,
          name: schema.users.name,
          email: schema.users.email,
          createdAt: schema.users.createdAt,
        })
        .from(schema.users);

      return {
        users,
      };
    } catch (error) {
      return {
        message:
          error instanceof Error ? error.message : 'Failed to fetch users.',
        users: [],
      };
    }
  },
  {
    detail: {
      tags: ['Users'],
      summary: 'List users',
      description:
        'Mengembalikan daftar user tanpa password. Jika query database gagal, endpoint saat ini mengembalikan daftar kosong beserta pesan error.',
      responses: {
        200: {
          description: 'Daftar user atau fallback ketika database tidak tersedia.',
          content: {
            'application/json': {
              schema: {
                oneOf: [
                  {
                    type: 'object',
                    required: ['users'],
                    properties: {
                      users: {
                        type: 'array',
                        items: {
                          type: 'object',
                          required: ['id', 'name', 'email', 'createdAt'],
                          properties: {
                            id: { type: 'integer' },
                            name: { type: 'string' },
                            email: { type: 'string' },
                            createdAt: { type: 'string', format: 'date-time' },
                          },
                        },
                      },
                    },
                  },
                  {
                    type: 'object',
                    required: ['message', 'users'],
                    properties: {
                      message: { type: 'string' },
                      users: { type: 'array', items: {} },
                    },
                  },
                ],
              },
              examples: {
                success: {
                  summary: 'Daftar user',
                  value: {
                    users: [
                      {
                        id: 1,
                        name: 'Alya Putri',
                        email: 'alya@example.com',
                        createdAt: '2026-01-01T10:00:00.000Z',
                      },
                    ],
                  },
                },
                unavailable: {
                  summary: 'Database tidak tersedia',
                  value: { message: 'Database unavailable.', users: [] },
                },
              },
            },
          },
        },
      },
    },
  },
);

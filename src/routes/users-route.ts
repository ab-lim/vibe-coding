import { Elysia, t } from 'elysia';

import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../services/users-service.ts';

const registerUserBody = t.Object({
  name: t.String({
    minLength: 1,
    maxLength: 255,
    description: 'Nama user, 1 sampai 255 karakter.',
    examples: ['Alya Putri'],
  }),
  email: t.String({
    minLength: 1,
    maxLength: 255,
    format: 'email',
    description: 'Alamat email unik user.',
    examples: ['alya@example.com'],
  }),
  password: t.String({
    minLength: 1,
    maxLength: 255,
    description: 'Password plain text untuk registrasi; server menyimpan bcrypt hash.',
    examples: ['example-password'],
    writeOnly: true,
  }),
});

const loginUserBody = t.Object({
  email: t.String({
    minLength: 1,
    maxLength: 255,
    description: 'Email yang digunakan saat registrasi.',
    examples: ['alya@example.com'],
  }),
  password: t.String({
    minLength: 1,
    maxLength: 255,
    description: 'Password plain text untuk verifikasi; tidak pernah dikembalikan.',
    examples: ['example-password'],
    writeOnly: true,
  }),
});

const unauthorizedResponse = {
  description: 'Header Bearer tidak ada atau token tidak valid.',
  content: {
    'application/json': {
      schema: {
        type: 'object' as const,
        required: ['error'],
        properties: {
          error: { type: 'string' as const, example: 'unauthorized' },
        },
      },
      example: { error: 'unauthorized' },
    },
  },
};

const validationErrorResponse = {
  description: 'Request body tidak memenuhi validasi.',
  content: {
    'application/json': {
      schema: {
        type: 'object' as const,
        required: ['type', 'on', 'message', 'errors'],
        properties: {
          type: { type: 'string' as const, example: 'validation' },
          on: { type: 'string' as const, example: 'body' },
          property: { type: 'string' as const, example: '/email' },
          message: { type: 'string' as const, example: 'Expected string' },
          summary: { type: 'string' as const },
          expected: { type: 'object' as const, additionalProperties: true },
          found: { type: 'object' as const, additionalProperties: true },
          errors: {
            type: 'array' as const,
            items: { type: 'object' as const, additionalProperties: true },
          },
        },
      },
      example: {
        type: 'validation',
        on: 'body',
        property: '/name',
        message: 'Expected string',
        summary: "Expected property 'name' to be string but found: undefined",
        expected: {},
        found: {},
        errors: [],
      },
    },
  },
};

export const usersRoute = new Elysia({ prefix: '/api' }).post(
  '/users',
  async ({ body, set }) => {
    const result = await registerUser(body);

    if (!result.ok) {
      set.status = 409;
      return { error: 'email sudah terdaftar' };
    }

    set.status = 201;
    return { data: 'ok' };
  },
  {
    body: registerUserBody,
    detail: {
      tags: ['Users'],
      summary: 'Register a user',
      description: 'Membuat user baru dan menyimpan password sebagai bcrypt hash.',
      responses: {
        201: {
          description: 'User berhasil dibuat.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['data'],
                properties: { data: { type: 'string', example: 'ok' } },
              },
              example: { data: 'ok' },
            },
          },
        },
        409: {
          description: 'Email telah terdaftar.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['error'],
                properties: {
                  error: {
                    type: 'string',
                    example: 'email sudah terdaftar',
                  },
                },
              },
              example: { error: 'email sudah terdaftar' },
            },
          },
        },
        422: validationErrorResponse,
      },
    },
  },
);

usersRoute.post(
  '/users/login',
  async ({ body, set }) => {
    const result = await loginUser(body);

    if (!result.ok) {
      set.status = 401;
      return { error: 'email atau password salah' };
    }

    return { data: result.token };
  },
  {
    body: loginUserBody,
    detail: {
      tags: ['Authentication'],
      summary: 'Log in a user',
      description: 'Memverifikasi kredensial dan membuat UUID session token.',
      responses: {
        200: {
          description: 'Login berhasil; token UUID dapat digunakan sebagai Bearer token.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['data'],
                properties: {
                  data: {
                    type: 'string',
                    format: 'uuid',
                    example: '550e8400-e29b-41d4-a716-446655440000',
                  },
                },
              },
              example: {
                data: '550e8400-e29b-41d4-a716-446655440000',
              },
            },
          },
        },
        401: {
          description: 'Email atau password salah.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['error'],
                properties: {
                  error: {
                    type: 'string',
                    example: 'email atau password salah',
                  },
                },
              },
              example: { error: 'email atau password salah' },
            },
          },
        },
        422: validationErrorResponse,
      },
    },
  },
);

usersRoute.get(
  '/users/current',
  async ({ headers, set }) => {
    const authorization = headers.authorization;
    const bearerMatch = authorization?.match(/^Bearer\s+(\S+)$/i);

    const token = bearerMatch?.[1];
    if (!token) {
      set.status = 401;
      return { error: 'unauthorized' };
    }

    const result = await getCurrentUser(token);
    if (!result.ok) {
      set.status = 401;
      return { error: 'unauthorized' };
    }

    return {
      data: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        created_at: result.user.createdAt,
      },
    };
  },
  {
    detail: {
      tags: ['Authentication'],
      summary: 'Get the current user',
      security: [{ bearerAuth: [] }],
      responses: {
        200: {
          description: 'Profil user yang terkait dengan session token.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['data'],
                properties: {
                  data: {
                    type: 'object',
                    required: ['id', 'name', 'email', 'created_at'],
                    properties: {
                      id: { type: 'integer', example: 1 },
                      name: { type: 'string', example: 'Alya Putri' },
                      email: { type: 'string', example: 'alya@example.com' },
                      created_at: {
                        type: 'string',
                        format: 'date-time',
                        example: '2026-01-01T10:00:00.000Z',
                      },
                    },
                  },
                },
              },
              example: {
                data: {
                  id: 1,
                  name: 'Alya Putri',
                  email: 'alya@example.com',
                  created_at: '2026-01-01T10:00:00.000Z',
                },
              },
            },
          },
        },
        401: unauthorizedResponse,
      },
    },
  },
);

usersRoute.delete(
  '/users/logout',
  async ({ headers, set }) => {
    const authorization = headers.authorization;
    const bearerMatch = authorization?.match(/^Bearer\s+(\S+)$/i);
    const token = bearerMatch?.[1];

    if (!token) {
      set.status = 401;
      return { error: 'unauthorized' };
    }

    const result = await logoutUser(token);
    if (!result.ok) {
      set.status = 401;
      return { error: 'unauthorized' };
    }

    return { data: 'ok' };
  },
  {
    detail: {
      tags: ['Authentication'],
      summary: 'Log out a user',
      security: [{ bearerAuth: [] }],
      responses: {
        200: {
          description: 'Session berhasil dihapus.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['data'],
                properties: { data: { type: 'string', example: 'ok' } },
              },
              example: { data: 'ok' },
            },
          },
        },
        401: unauthorizedResponse,
      },
    },
  },
);

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Team Task Tracker API',
    version: '1.0.0',
    description: 'NxtWave SDE II assignment backend API'
  },
  servers: [{ url: 'http://localhost:5000/api' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          status: { type: 'integer', example: 400 },
          code: { type: 'string', example: 'VALIDATION_ERROR' },
          message: { type: 'string', example: 'due_date must be a future date' }
        }
      }
    }
  },
  paths: {
    '/health': {
      get: {
        summary: 'Health check',
        responses: { 200: { description: 'API is running' } }
      }
    },
    '/auth/register': {
      post: {
        summary: 'Register user. organizationName creates the first ADMIN; organizationId joins as MEMBER.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string' },
                  password: { type: 'string' },
                  organizationName: { type: 'string' },
                  organizationId: { type: 'string' }
                }
              }
            }
          }
        },
        responses: { 201: { description: 'Registered' }, 400: { description: 'Validation error' } }
      }
    },
    '/auth/login': {
      post: {
        summary: 'Login and receive access and refresh tokens',
        responses: { 200: { description: 'Logged in' }, 401: { description: 'Invalid credentials' } }
      }
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate refresh token and issue a new token pair',
        responses: { 200: { description: 'Token pair issued' }, 401: { description: 'Invalid refresh token' } }
      }
    },
    '/users': {
      get: {
        summary: 'List organization users (ADMIN only)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Users' }, 403: { description: 'Forbidden' } }
      }
    },
    '/projects': {
      get: {
        summary: 'List organization projects',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Projects' } }
      },
      post: {
        summary: 'Create project (ADMIN/MANAGER)',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Project created' }, 403: { description: 'Forbidden' } }
      }
    },
    '/tasks': {
      get: {
        summary: 'List tasks with page, limit, status, priority, assignee filters',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'BLOCKED'] } },
          { name: 'priority', in: 'query', schema: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] } },
          { name: 'assignee', in: 'query', schema: { type: 'string' } }
        ],
        responses: { 200: { description: 'Tasks' } }
      },
      post: {
        summary: 'Create task (ADMIN/MANAGER)',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Task created' } }
      }
    },
    '/tasks/{id}/status': {
      patch: {
        summary: 'Advance task status using server-enforced transitions',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Task updated' }, 400: { description: 'Invalid transition' } }
      }
    },
    '/tasks/analytics': {
      get: {
        summary: 'Bonus analytics: overdue task count and average completion time',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Analytics' } }
      }
    }
  }
};

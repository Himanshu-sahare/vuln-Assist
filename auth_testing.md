# Auth testing notes
- JWT Bearer token auth. Login: POST /api/auth/login {email,password} -> {token, user}.
- Frontend stores token in localStorage and sends `Authorization: Bearer <token>`.
- Protected routes: GET /api/auth/me returns the user for a valid token.
- Seeded admin: admin@vulnassist.io / Admin@12345 (see /app/memory/test_credentials.md).
- Tenant isolation: every /api/findings query is scoped to the authenticated user_id.

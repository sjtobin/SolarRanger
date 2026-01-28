## Authentication API

All authentication endpoints are grouped under the following base path:

/api/v1/auth

## Register User

Endpoint

POST /api/v1/auth/register


* Description

- Registers a new user account.
- The first registered user is automatically assigned the admin role.
- All subsequent users receive the user role.
- Passwords are securely hashed before being stored.
- Email addresses must be unique.

Request Body
{
  "email": "user@example.com",
  "password": "strongpassword",
  "fullName": "Jane Doe",
  "locale": "en"
}

Response – 201 Created
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "user@example.com",
  "fullName": "Jane Doe",
  "role": "admin",
  "avatarUrl": null,
  "locale": "en",
  "oauthProvider": null,
  "totpEnabled": false,
  "isActive": true,
  "isVerified": false,
  "isOnline": false,
  "lastSeen": null,
  "createdAt": "2026-01-27T12:00:00Z",
  "updatedAt": null
}


⚠️ The role field will be "admin" only for the first user created in an empty database.

# Error Responses

- 400 Bad Request
  when user enters not a EmailStr in email field

{
  "error_key": "validation.invalid_request",
  "message": "value is not a valid email address: An email address must have an @-sign.",
  "details": {
    "field": "email"
  }
}

- 409 Conflict
  Returned when the email address is already registered.

{
  "error_key": "auth.email_exists",
  "message": "Email already registered",
  "details": {
    "field": "email"
  }
}



* Security Notes

- Passwords are never stored in plain text
- Password hashing is handled via utils.hash_password
- This endpoint does not return authentication tokens (yet)

## Swagger UI

This endpoint is available and testable via Swagger UI:

http://localhost:8000/docs

Navigate to the auth tag to find the registration endpoint.

## Future Auth Endpoints (Planned)

Likely next additions:

POST /api/v1/auth/login

GET /api/v1/auth/me

POST /api/v1/auth/logout

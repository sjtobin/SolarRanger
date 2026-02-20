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
  "error\_key": "validation.invalid\_request",
  "message": "value is not a valid email address: An email address must have an @-sign.",
  "details": {
    "field": "email"
  }
}

- 409 Conflict
  Returned when the email address is already registered.

{
  "error\_key": "auth.email\_exists",
  "message": "Email already registered",
  "details": {
    "field": "email"
  }
}



* Security Notes

- Passwords are never stored in plain text
- Password hashing is handled via utils.hash\_password
- This endpoint does not return authentication tokens (yet)

## Login User

Endpoint

POST /api/v1/auth/login

* Description

- Authenticates an existing user using email and password.
- Returns a JSON Web Token (JWT) as an HTTP-only cookie if login is successful.
- If the user has two-factor authentication (TOTP) enabled, a 2FA challenge response is returned instead of a token.

Request Body
{
  "email": "user@example.com",
  "password": "strongpassword"
}

Response – 200 OK
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "user@example.com",
  "fullName": "Jane Doe",
  "role": "user",
  "avatarUrl": null,
  "locale": "en",
  "oauthProvider": null,
  "totpEnabled": false,
  "isActive": true,
  "isVerified": true,
  "isOnline": false,
  "lastSeen": "2026-02-04T08:00:00Z",
  "createdAt": "2026-01-27T12:00:00Z",
  "updatedAt": null
}

Response – 202 Accepted (2FA Required)
{
  "require2fa": true,
  "userId": "550e8400-e29b-41d4-a716-446655440000"
}

Error Responses

400 Bad Request
Validation errors for missing or invalid fields:

{
  "error\_key": "validation.invalid\_request",
  "message": "value is not a valid email address: An email address must have an @-sign.",
  "details": {
    "field": "email"
  }
}

401 Unauthorized
Returned when email or password is incorrect:

{
  "error\_key": "auth.invalid\_credentials",
  "message": "Invalid email or password",
  "details": {}
}

* Security Notes

- Passwords are never stored or transmitted in plain text.
- The login endpoint sets a secure, HTTP-only cookie containing a JWT token.
- sers with TOTP enabled must complete 2FA before receiving a token.

## Two-Factor Authentication (2FA) API

All 2FA endpoints are grouped under the following base path:

/api/v1/auth/2fa


## Generate 2FA Secret

Endpoint

POST /api/v1/auth/2fa/generate

* Description

- Generates a new TOTP secret for the current user.
- Returns a QR code URL, raw secret, and a human-readable manual entry key.
- The QR code can be scanned in any standard authenticator app (e.g., Google Authenticator).

Response – 200 OK

{
  "secret": "OYBDCF4D23VFUA5P2S5VZ2TJ6RZXU3DP",
  "qrCodeUrl": "https://api.qrserver.com/v1/create-qr-code/?data=otpauth%3A//totp/SolarScout%3Auser%2540example.com%3Fsecret%3DOYBDCF4D23VFUA5P2S5VZ2TJ6RZXU3DP%26issuer%3DSolarScout",
  "manualEntryKey": "OYBD-CF4D-23VF-UA5P-2S5V-Z2TJ-6RZX-U3DP"
}

Error Responses

401 Unauthorized
Returned if the user is not authenticated.

## Verify 2FA Code

Endpoint

POST /api/v1/auth/2fa/verify

* Description

- Verifies a TOTP code for the current user.
- Must be called after generating a secret and before enabling 2FA.

Request Body
{
  "code": "123456"
}

Response – 200 OK
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "user@example.com",
  "fullName": "Jane Doe",
  "role": "user",
  "avatarUrl": null,
  "locale": "en",
  "oauthProvider": null,
  "totpEnabled": false,
  "isActive": true,
  "isVerified": true,
  "isOnline": false,
  "lastSeen": "2026-02-04T08:00:00Z",
  "createdAt": "2026-01-27T12:00:00Z",
  "updatedAt": null
}

and a cookie gets set

    response.set_cookie(
        key="auth_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=60 * 60 * 24
    )

# Error Responses

400 Bad Request
Returned if 2FA is not set up:
{
  "error\_key": "auth.2fa\_not\_setup",
  "message": "Two-factor authentication is not configured for this user",
  "details": { "field": "totpSecret" }
}

401 Unauthorized
Returned if the provided 2FA code is invalid:
{
  "error\_key": "auth.2fa\_invalid",
  "message": "Code does not match",
  "details": { "field": "code" }
}

## Enable 2FA

Endpoint

POST /api/v1/auth/2fa/enable

* Description

- Enables 2FA for a user who has a valid TOTP secret.
- Generates a set of backup codes that can be used if the authenticator app is unavailable.

Request Body
{
  "userId": "550e8400-e29b-41d4-a716-446655440000"
}

Response – 200 OK
{
  "codes": [
    "ABCD-1234",
    "EFGH-5678",
    "IJKL-9012",
    "MNOP-3456",
    "QRST-7890"
  ],
  "createdAt": "2026-02-04T08:15:00Z"
}

# Error Responses

404 Not Found
User does not exist:
{
  "error\_key": "auth.user\_not\_found",
  "message": "User not found",
  "details": { "field": "userId" }
}

400 Bad Request
TOTP secret not set up:
{
  "error\_key": "auth.2fa\_not\_setup",
  "message": "Two-factor authentication is not configured for this user",
  "details": { "field": "totpSecret" }
}

## Disable 2FA

Endpoint

POST /api/v1/auth/2fa/disable

* Description

- Disables 2FA for a user after verifying their password.
- Removes the TOTP secret and any backup codes.

Request Body
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "password": "strongpassword"
}

Response – 200 OK
{
  "status": "2FA disabled"
}

# Error Responses

401 Unauthorized
Returned if user credentials are invalid:
{
  "error\_key": "auth.invalid\_credentials",
  "message": "Invalid email or password",
  "details": {}
}


## Swagger UI

This endpoint is available and testable via Swagger UI:

http://localhost:8000/docs

Navigate to the auth tag to find the registration endpoint.

## Future Auth Endpoints (Planned)

Likely next additions:

GET /api/v1/auth/me

POST /api/v1/auth/logout


## NGINX CONFIG

{
    location /media/ {
        alias /app/media/;
        autoindex off;
    }
    
    server {
        listen 443 ssl;
        ssl\_certificate /etc/nginx/cert.pem;
        ssl\_certificatei\_key /etc/nginx/key.pem;
    
    location /media/ {
        alias /app/media/;
        expires 30d;
        add\_header Cache-Control "public";
    }

    location /api/v1 {
        proxy_pass https://account-service:8000;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_ssl_verify off;  # if using self-signed internally
    }
}

## UVICORN

uvicorn app.main:app \
  --host 0.0.0.0 \
  --port 8000 \
  --ssl-certfile=/certs/cert.pem \
  --ssl-keyfile=/certs/key.pem \
  --proxy-headers


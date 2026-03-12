# Account Service

The Account Service is responsible for user management and authentication for the Solar Scout platform.
It handles user accounts, authentication flows, and security features such as OAuth login and Two-Factor Authentication.

This service is implemented using FastAPI and provides a REST API for managing users and their associated solar assessments.

# Overview

## The account-service provides the following core functionality:

- User registration and authentication

- JWT-based authentication

- Google OAuth 2.0 login

- TOTP-based Two-Factor Authentication (2FA)

- User profile management

- Admin user management

- Team invitations

- Storage of user solar assessments

The service exposes multiple API routes that are consumed by the frontend and other services in the Solar Scout system.


# Tech Stack

Backend Framework

- FastAPI

Application Server

- Uvicorn

Database

- PostgreSQL

ORM

- SQLAlchemy

Authentication

- JSON Web Token

- OAuth 2.0

- Time-based One-Time Password

Containerization

- Docker

# Project Structure

```

account-service
├── app
│   ├── database.py        # Database connection and session management
│   ├── error.py           # Custom API error handling
│   ├── main.py            # FastAPI application entry point
│   ├── models.py          # SQLAlchemy database models
│   ├── schemas.py         # Pydantic request/response schemas
│   │
│   ├── routers            # API route modules
│   │   ├── admin.py       # Admin operations
│   │   ├── auth.py        # Email/password authentication
│   │   ├── auth_OAuth.py  # Google OAuth authentication
│   │   ├── auth_2fa.py    # Two-Factor Authentication endpoints
│   │   ├── users.py       # User management
│   │   └── team.py        # Team invitation management
│   │
│   └── utils              # Security and helper utilities
│       ├── auth.py        # Authentication helpers
│       ├── passwords.py   # Password hashing utilities
│       ├── tokens.py      # JWT token generation and validation
│       ├── two_factor.py  # TOTP generation and verification
│       └── settings.py    # Application configuration
│
├── Dockerfile
└── requirements.txt
```


# Authentication

The account-service uses JSON Web Token for authentication.
JWT tokens are issued after successful login and stored in a secure HTTP cookie.

This allows the browser to automatically include the token in subsequent requests without requiring the client to manually attach an Authorization header.

## Authentication Flow

- User authenticates via:

  - Email/password

  - Google OAuth

- Server validates credentials

- Server generates a signed JWT

- JWT is stored in a secure HTTP-only cookie

- Browser automatically sends the cookie with future requests

- Protected endpoints verify the JWT and authorize the request

```
### Authentication Flow Diagram

User Login Flow:

       ┌─────────────┐
       │   Browser   │
       └─────┬───────┘
             │
             ▼
   ┌───────────────────┐
   │  Account Service  │
   └────────┬──────────┘
            │
   Validate credentials or OAuth
            │
            ▼
   ┌───────────────────┐
   │ Generate JWT Token│
   └────────┬──────────┘
            │
   Store JWT in HttpOnly Cookie
            │
            ▼
       ┌─────────────┐
       │   Browser   │
       └─────────────┘
   Automatically sends cookie on future requests
```

```
If 2FA enabled → prompt for TOTP → verify → then issue JWT cookie
```


## Cookie Configuration

Authentication cookies are configured with secure defaults:

Attribute	Purpose
HttpOnly	Prevents JavaScript access to the token
Secure	Cookie only sent over HTTPS
SameSite	Protects against CSRF attacks

Example cookie:


```
Set-Cookie: access_token=<jwt>; HttpOnly=True; Secure=True; SameSite=Lax;
```


# Database Models

The service uses PostgreSQL with SQLAlchemy models.

## User

Represents a platform user.

Key fields:

`id` – UUID primary key

`email` – unique email address

`fullName` – display name

`role` – user or admin

`avatarUrl` – optional profile image

`locale` – language preference

`oauthProvider` – OAuth provider (if used)

`totpEnabled` – 2FA status

`isActive` – account status

`isVerified` – email verification state

`isOnline` – presence indicator

`lastSeen` – last activity timestamp

`hashedPassword` – password hash

`totpSecret` – TOTP secret

`backupCodes` – recovery codes

relationships:

```
User 1 ---- * Assessments
```

## Assessment

Represents a solar project feasibility assessment created by a user.

Stored data includes:

- project name

- geographic coordinates

- system size

- energy production

- revenue estimation

- CO₂ savings

- payback period

- monthly production data

## Invite

Stores invitation records for onboarding new users.

Fields:

- `email`

- `role`

- `status`


# Environment Variables

Example configuration:

```
# Postgres database
POSTGRES_USER=account_service
POSTGRES_PASSWORD=_insert_password_here_
POSTGRES_DB=account_db

# JWT signing key
SECRET_KEY=_insert_key_here_

# Google OAuth
GOOGLE_CLIENT_ID=_insert_client_id_here_
GOOGLE_CLIENT_SECRET=_insert_secret_here_
GOOGLE_REDIRECT_URI=https://localhost/api/v1/auth/oauth/google/callback
```


# Security Features

The account-service implements several security best practices:

- hashed and salted passwords (bcrypt)

- signed JWT tokens

- OAuth identity verification

- optional two-factor authentication

- backup recovery codes

- role-based access control

- UUID-based identifiers



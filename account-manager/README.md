
## Account Service

This is the account-service, a FastAPI-based backend service responsible for authentication and account-related logic.
It runs in Docker, uses PostgreSQL as its database, and is designed to be used alongside a frontend (e.g. React).


## Tech Stack

FastAPI – API framework

PostgreSQL 16 – database

SQLAlchemy – ORM

Docker & Docker Compose – containerization

Swagger UI – API documentation (dev)


## Project Structure (simplified)
.
├── docker-compose.yml
├── .env
├── account-service/
│   ├── app/
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── routers/
│   │   │   └── auth.py
│   │   └── ...
│   └── Dockerfile
└── README.md


## Docker Services

Postgres (postgresdb)

- Uses the official postgres:16 image
- Persists data using a Docker volume
- Exposes a health check to ensure the DB is ready before the app starts

Account Service (account-service)

- Built from ./account-service
- Waits for Postgres to become healthy
- Uses DATABASE_URL for DB connection
- Exposes port 8000 (dev only)
- Mounts source code for hot reload

## Running the Project

change example.env file and store it as .env

- Start all services:

docker compose up --build

- Stop services:

docker compose down

- To remove volumes as well (⚠️ deletes DB data):

docker compose down -v


## API Access

Once running:

- **API**: http://localhost:8000  
- **Swagger UI**: http://localhost:8000/docs  

## CORS Configuration

The service allows requests from:

http://localhost:3000

This is intended for a React development server (CRA).
Update allow_origins in main.py for production.

## Development Notes

- Code is mounted into the container for hot reload
- Port 8000 is exposed only for development
- Swagger UI is enabled by default

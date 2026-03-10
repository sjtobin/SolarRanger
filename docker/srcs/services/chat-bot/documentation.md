# Chatbot Service Documentation

This document provides an overview of the Chatbot service, explaining its technology stack, how its internal workflows operate, and some practical examples for interacting with its API.

## Tech Stack

The Chatbot service is a modern, AI-powered Retrieval-Augmented Generation (RAG) backend application built with Python. 

- **Language:** Python 3.11
- **Web Framework:** [FastAPI](https://fastapi.tiangolo.com/) - High-performance framework for building APIs.
- **ASGI Server:** Uvicorn - Serves the FastAPI application.
- **ORM:** [Prisma Client Python](https://prisma-client-py.readthedocs.io/) - Used for type-safe database access (typically connected to PostgreSQL).
- **RAG & AI Framework:** [LlamaIndex](https://www.llamaindex.ai/) - Handles data orchestration, embeddings, and connecting to the LLMs.
- **Vector Database:** [Pinecone](https://www.pinecone.io/) - Used as the vector store for RAG embeddings.
- **LLM & Embeddings:** [OpenAI](https://openai.com/) - Specifically uses `text-embedding-3-small` for generating embeddings and `gpt-4o-mini` as the core reasoning engine.

## Environment & Configuration

The service leverages `dotenv` for configuration and expects certain environment variables to be set, primarily:
- `OPENAI_API_KEY`: For generative capabilities and embeddings.
- `PINECONE_API_KEY`: To authenticate with your Pinecone instance.
- `PINECONE_INDEX_NAME`: The target index inside Pinecone (default is "chatbot").

## How the Flow Works

### 1. Application Startup
When the Docker container starts, it runs `entrypoint.sh` which executes `prisma db push` to synchronize the database schema. Once the FastAPI app boots via Uvicorn, its lifespan lifecycle event creates a connection to the primary database using the Prisma client.

### 2. Chat Conversation Flow
When a user targets the `/api/chat` endpoint:
1. **Session Management:** The service checks if a `session_id` is provided (or generates a new UUID). It verifies or creates this chat session in the relational database using the `ChatHistoryService`.
2. **User Message Persistence:** The user's input message is immediately saved to the relational database.
3. **Context & RAG Initialization:** `LlamaIndexService` checks if an active chat engine exists for the `session_id`. If not, it provisions one loaded with a `ChatMemoryBuffer` (making it context-aware of past interactions) and binds it to the Pinecone `VectorStoreIndex`.
4. **Streaming Response (SSE):** The Chatbot starts processing the query and streams the LLM's response back to the client using **Server-Sent Events (SSE)**. This creates a typewriter effect on the frontend.
5. **AI Message Persistence:** Once the AI completes its streamed response, the fully assembled AI answer is collected and persisted to the relational database.

> If no relevant RAG context is found (the vector store yields nothing), the system falls back to querying the base OpenAI capabilities directly.

### 3. Data Ingestion Flow
Data can be fed into the Pinecone vector database via two endpoints: `/api/ingest` (raw text) and `/api/upload` (files).
1. Upon receiving files or text, the data is decoded and converted into LlamaIndex `Document` structures, complete with metadata (like source or filename).
2. The documents are hashed, embedded using OpenAI's embedding model, and pushed sequentially to Pinecone.
3. To ensure that ongoing conversations immediately benefit from the newly ingested knowledge, the service resets cached vector indexes and clears out current session engines.

## API Usage Examples

### 1. Chat Completion (Server-Sent Events)

**Endpoint:** `POST /api/chat`

**Request Body:**
```json
{
  "message": "What is the primary benefit of solar energy?",
  "session_id": "abc-123",
  "user_id": "user_456"
}
```

Because this uses SSE, the response stream will look something like this over the wire:
```text
data: {"token": "Solar"}

data: {"token": " energy"}

data: {"token": " reduces"}

...

data: {"done": true}
```

### 2. Retrieve Chat History

**Endpoint:** `GET /api/chat/history/{session_id}`

**Response:**
```json
[
  {
    "role": "user",
    "content": "What is the primary benefit of solar energy?",
    "created_at": "2023-10-01T12:00:00Z"
  },
  {
    "role": "ai",
    "content": "Solar energy reduces carbon footprint...",
    "created_at": "2023-10-01T12:00:05Z"
  }
]
```

### 3. Ingest Raw Text

**Endpoint:** `POST /api/ingest`

**Request Body:**
```json
{
  "text": "SolarScout is a premier platform for analyzing solar panel efficiency in residential areas.",
  "metadata": {
    "source": "manual_entry",
    "author": "admin"
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Text successfully ingested into vector store",
  "files_processed": null
}
```

### 4. Upload Files for Ingestion

**Endpoint:** `POST /api/upload`
**Content-Type:** `multipart/form-data`

You can attach multiple files under the `files` key (only `.md`, `.txt`, and `.markdown` are supported).

**Response:**
```json
{
  "success": true,
  "message": "Successfully processed 2 file(s)",
  "files_processed": 2
}
```

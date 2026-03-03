import os
import logging
from typing import Optional, AsyncGenerator
from pinecone import Pinecone
from llama_index.core import VectorStoreIndex, Document, Settings as LlamaSettings
from llama_index.core.memory import ChatMemoryBuffer
from llama_index.embeddings.openai import OpenAIEmbedding
from llama_index.llms.openai import OpenAI
from llama_index.vector_stores.pinecone import PineconeVectorStore

from ..config import settings

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class LlamaIndexService:
    """Service for LlamaIndex RAG operations with Pinecone.

    The index and Pinecone client are shared (class-level singletons).
    Chat engines are created **per session** so that each session has its own
    conversation memory and doesn't leak context across users/sessions.
    """

    _index: Optional[VectorStoreIndex] = None
    _llm: Optional[OpenAI] = None
    _pinecone_client: Optional[Pinecone] = None
    _configured: bool = False

    # Per-session chat engines: session_id -> chat_engine
    _session_engines: dict = {}

    @classmethod
    def _configure_llama_index(cls) -> None:
        """Configure LlamaIndex with OpenAI embeddings and LLM (once)."""
        if cls._configured:
            return
        logger.info("Configuring LlamaIndex...")

        LlamaSettings.embed_model = OpenAIEmbedding(
            model=settings.EMBEDDING_MODEL,
            api_key=settings.OPENAI_API_KEY,
        )
        cls._llm = OpenAI(
            model=settings.LLM_MODEL,
            api_key=settings.OPENAI_API_KEY,
            temperature=0.7,
        )
        LlamaSettings.llm = cls._llm
        cls._configured = True
        logger.info("LlamaIndex configured successfully")

#    @classmethod
#    def _get_pinecone_client(cls) -> Pinecone:
#        """Get or create the Pinecone client."""
#        if cls._pinecone_client is None:
#            cls._pinecone_client = Pinecone(api_key=settings.PINECONE_API_KEY)
#        return cls._pinecone_client

    @classmethod
    def _get_pinecone_client(cls) -> Pinecone:
        """Get or create the Pinecone client."""
        if cls._pinecone_client is None:
            proxy_url = os.getenv("HTTPS_PROXY") or os.getenv("https_proxy")
            cls._pinecone_client = Pinecone(
                api_key=settings.PINECONE_API_KEY,
                proxy_url=proxy_url,
            )
        return cls._pinecone_client
      
    @classmethod
    def get_vector_store(cls) -> PineconeVectorStore:
        """Get the Pinecone vector store."""
        pc = cls._get_pinecone_client()
        pinecone_index = pc.Index(settings.PINECONE_INDEX_NAME)
        return PineconeVectorStore(pinecone_index=pinecone_index)

    @classmethod
    def get_index(cls) -> VectorStoreIndex:
        """Get or create the vector store index."""
        if cls._index is None:
            cls._configure_llama_index()
            vector_store = cls.get_vector_store()
            cls._index = VectorStoreIndex.from_vector_store(vector_store)
        return cls._index

    @classmethod
    def _get_chat_engine(cls, session_id: str):
        """Get or create a chat engine for a specific session."""
        if session_id not in cls._session_engines:
            logger.info("Creating new chat engine for session %s", session_id)
            index = cls.get_index()
            memory = ChatMemoryBuffer.from_defaults(token_limit=3900)

            engine = index.as_chat_engine(
                chat_mode="best",
                memory=memory,
                system_prompt=(
                    "You are a helpful AI assistant for SolarScout, a solar energy "
                    "analysis platform. If context is provided from documents, use it "
                    "to answer questions accurately. If no context is available, "
                    "respond based on your general knowledge. Be helpful and conversational."
                ),
                verbose=False,
            )
            cls._session_engines[session_id] = engine
            logger.info("Chat engine created for session %s", session_id)
        return cls._session_engines[session_id]

    @classmethod
    async def chat_stream(cls, message: str, session_id: str = "default", current_page: str = None) -> AsyncGenerator[str, None]:
        """Stream a chat response for a given session."""
        logger.info("Chat message [session=%s, page=%s]: %s", session_id, current_page, message[:80])

        # Prepend page context so the RAG engine can retrieve page-specific knowledge
        if current_page:
            contextual_message = f"[The user is currently on the '{current_page}' page] {message}"
        else:
            contextual_message = message

        try:
            chat_engine = cls._get_chat_engine(session_id)
            response = await chat_engine.astream_chat(contextual_message)

            token_count = 0
            async for token in response.async_response_gen():
                # Skip empty placeholder tokens
                if token.strip() == "Empty Response":
                    continue
                token_count += 1
                yield token

            logger.info("Stream done [session=%s] — %d tokens", session_id, token_count)

            # If the RAG engine returned nothing, fall back to direct LLM
            if token_count == 0:
                logger.warning("Empty response from RAG, falling back to direct LLM")
                cls._configure_llama_index()
                from llama_index.core.llms import ChatMessage, MessageRole

                messages = [
                    ChatMessage(role=MessageRole.SYSTEM, content="You are a helpful AI assistant for SolarScout."),
                    ChatMessage(role=MessageRole.USER, content=message),
                ]
                llm_response = await cls._llm.astream_chat(messages)
                async for chunk in llm_response:
                    if hasattr(chunk, "delta") and chunk.delta:
                        yield chunk.delta

        except Exception as e:
            logger.error("Error in chat_stream: %s: %s", type(e).__name__, e, exc_info=True)
            raise

    @classmethod
    async def ingest_text(cls, text: str, metadata: dict = None) -> bool:
        """Ingest text into the vector store."""
        logger.info("Ingesting text of length: %d", len(text))
        try:
            cls._configure_llama_index()
            vector_store = cls.get_vector_store()

            from llama_index.core import StorageContext
            storage_context = StorageContext.from_defaults(vector_store=vector_store)

            document = Document(text=text, metadata=metadata or {})
            VectorStoreIndex.from_documents(
                [document],
                storage_context=storage_context,
                show_progress=True,
            )

            # Reset cached index + all session engines so they pick up new data
            cls._index = None
            cls._session_engines.clear()

            logger.info("Text ingested successfully")
            return True
        except Exception as e:
            logger.error("Error ingesting text: %s: %s", type(e).__name__, e)
            return False

    @classmethod
    def remove_session(cls, session_id: str) -> None:
        """Drop a session's chat engine to free memory."""
        cls._session_engines.pop(session_id, None)

    @classmethod
    def reset(cls) -> None:
        """Reset the entire service state."""
        cls._index = None
        cls._session_engines.clear()
        cls._pinecone_client = None
        cls._configured = False


llama_index_service = LlamaIndexService()

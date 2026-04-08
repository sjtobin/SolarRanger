from ..db import db

class ChatHistoryService:
    """Service for managing chat history in the database."""
    
    @staticmethod
    async def create_or_get_session(session_id: str, user_id: str):
        """
        Create a new chat session or get an existing one.
        Updates the user_id if the session exists.
        """
        # Try to find existing session by session_id (which is unique in our schema)
        session = await db.chatsession.find_unique(
            where={
                'session_id': session_id
            }
        )
        
        if session:
            # Update user_id if changed (optional logic, but good for keeping data fresh)
            if session.user_id != user_id:
                session = await db.chatsession.update(
                    where={
                        'id': session.id
                    },
                    data={
                        'user_id': user_id
                    }
                )
            return session
            
        # Create new session
        return await db.chatsession.create(
            data={
                'session_id': session_id,
                'user_id': user_id
            }
        )

    @staticmethod
    async def add_message(session_id: str, role: str, content: str):
        """
        Add a message to the chat history.
        Finding the session by session_id first to get its PK UUID.
        """
        # We need the internal ID (PK) of the session
        session = await db.chatsession.find_unique(
            where={
                'session_id': session_id
            }
        )
        
        if not session:
            # Should normally not happen if create_or_get_session is called first
            # But we can handle it or raise error
            raise ValueError(f"Session {session_id} not found")
            
        return await db.chatmessage.create(
            data={
                'session_id': session.id, # Link using the PK UUID
                'role': role,
                'content': content
            }
        )

    @staticmethod
    async def get_session_messages(session_id: str):
        """
        Get all messages for a session.
        """
        # Find session first to get PK
        session = await db.chatsession.find_unique(
            where={
                'session_id': session_id
            }
        )
        
        if not session:
            return []
            
        return await db.chatmessage.find_many(
            where={
                'session_id': session.id
            },
            order_by=[
                {'created_at': 'asc'}
            ]
        )

    @staticmethod
    async def delete_user_sessions(user_id: str):
        """
        Delete all chat sessions and messages for a user.
        """
        return await db.chatsession.delete_many(
            where={
                'user_id': user_id
            }
        )

chat_history_service = ChatHistoryService()


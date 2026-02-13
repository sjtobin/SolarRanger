from prisma import Prisma

# Global Prisma client instance
db = Prisma(auto_register=True)

async def connect_db():
    """Connect to the database."""
    if not db.is_connected():
        await db.connect()

async def disconnect_db():
    """Disconnect from the database."""
    if db.is_connected():
        await db.disconnect()

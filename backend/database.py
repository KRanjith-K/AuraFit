import os
from pymongo import MongoClient

# Configure connection to MongoDB using environment variables or a local default
MONGO_URI = os.environ.get("MONGO_URI", "mongodb://localhost:27017/")
DB_NAME = os.environ.get("DB_NAME", "fitness_health")

def get_db_connection():
    """
    Establishes and returns a connection to the MongoDB database.
    In MongoDB, pymongo manages connection pooling automatically.
    """
    client = MongoClient(MONGO_URI)
    return client[DB_NAME]

def init_db():
    """
    Initializes database collection configurations and unique index constraints
    to ensure database integrity similar to SQL constraints.
    """
    db = get_db_connection()
    
    # 1. Ensure unique user constraints on username and email
    db.users.create_index("username", unique=True)
    db.users.create_index("email", unique=True)
    
    # 2. Ensure only one entry per user per day for metrics
    db.daily_metrics.create_index([("user_id", 1), ("date", 1)], unique=True)
    
    # 3. Ensure habits checklist is unique per user per day per habit
    db.habits.create_index([("user_id", 1), ("date", 1), ("habit_name", 1)], unique=True)
    
    print("MongoDB initialization complete. Indexes created successfully.")

if __name__ == '__main__':
    init_db()

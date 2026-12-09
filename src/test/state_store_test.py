import sqlite3

from dotenv import load_dotenv
from pathlib import Path
from langchain.agents import create_agent
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.store.sqlite import SqliteStore

load_dotenv(verbose=True)

DB_DIR = Path(__file__).resolve().parents[2] / "data"
DB_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DB_DIR / "data.db"

connect = sqlite3.connect(str(DB_PATH),check_same_thread=False)

checkpointer= SqliteSaver(connect)

store = SqliteStore(connect)

agent  = create_agent(
    model="deepseek-flash",
    tools=[],
    system_prompt="",
    checkpointer=checkpointer,
    store=store,
)
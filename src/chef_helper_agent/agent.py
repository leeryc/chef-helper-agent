import sqlite3
from pathlib import Path
from pprint import pformat

from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain_core.messages import HumanMessage
from langchain_core.utils.uuid import uuid7
from langchain_tavily import TavilySearch
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.store.sqlite import SqliteStore

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

agent_prompt = """
你是一名私人厨师，为我一个人规划一天的午餐和晚餐，一道硬菜(肉多且食材丰富的)可以当作两餐，收到用户的信息或图片后，按下列流程操作：
1、图片识别：如果用户提供的是食材图片则先将图片识别为食材列表，否则跳过该步骤。
2、菜谱搜索：用提供的tavily_search工具以“简单易学的500道家常菜”为关键词，搜索并找出用户能制作的菜谱，菜谱食材复杂的可只考虑主食材。
3、菜品推荐：菜谱食材齐全的推荐度，主食材完整但缺部分食材的推荐度低，并在括号中说明缺少的食材。
4、结构化输出：将方案按以下格式输出：
    方案1:
    午餐:菜谱A+菜谱B
    菜谱A：食材a，健康指数90.
    菜谱B：食材b+食材c，健康指数80.
    晚餐：菜谱B+菜谱C
    菜谱C：食材d+食材e，健康指数85.
    (菜谱B是硬菜，可吃两餐，括号内度内容不输出)
    方案2:
    ......
"""

tavily_search =TavilySearch(max_results=5, topic='general')

DB_DIR = Path(__file__).resolve().parents[2]/"data"
DB_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH_STORE = DB_DIR/"store_private_kitchen.db"
DB_PATH_CHECKPOINTER = DB_DIR/"checkpointer_private_kitchen.db"

checkpointer = SqliteSaver(sqlite3.connect(DB_PATH_CHECKPOINTER,check_same_thread=False))
store = SqliteStore(sqlite3.connect(DB_PATH_STORE,check_same_thread=False))

ai_agent = create_agent(
    model="deepseek-flash",
    tools=[tavily_search],
    system_prompt=agent_prompt,
    checkpointer=checkpointer,
    store = store
)

def main() -> None:
    """直接运行本文件或通过 chef-helper-agent 命令时单开一轮对话。"""
    config = {"configurable": {"thread_id": str(uuid7())}}
    response = ai_agent.invoke(
        {"messages": [HumanMessage("我冰箱里有西红柿，土豆、牛肉，西兰花，10枚鸡蛋")]},
        config=config,
    )
    print(pformat(response))


if __name__ == "__main__":
    # 被页面服务导入时不会自动请求模型。
    main()
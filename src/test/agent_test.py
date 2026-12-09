import os
from pprint import pformat

from langchain.agents import create_agent
from dotenv import load_dotenv
from langchain_core.stores import InMemoryStore

from langchain_core.utils.uuid import uuid7
from langchain_core.messages import *
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langsmith import BaseModel

load_dotenv()

@tool
def query_weather(city:str)->str:
    """"query the weather of the city"""
    return "sun"

llm = ChatOpenAI(
    model="deepseek-chat",
    openai_api_key = os.getenv("DEEPSEEK_API_KEY"),
    openai_api_base = "https://api.deepseek.com/v1"
)

class Answer(BaseModel):
    summary: str
    confidence: float

agent = create_agent(
    model = llm,
    tools=[query_weather],
    checkpointer=InMemorySaver(),
    store=InMemoryStore(),
    response_format=Answer
)

config = {"configurable":{"thread_id":str(uuid7())}}

response = agent.invoke(
    {
    "messages":[
        HumanMessage("我喜欢小猫小狗，我养了一只小狗")
    ]},
    config = config
)
print(pformat(response))

response = agent.invoke(
    {
    "messages":[HumanMessage("今天适合干些什么？")]
    },
    config = config
)
print(pformat(response))
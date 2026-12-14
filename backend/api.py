"""Thin FastAPI wrapper around brew_buddy.answer(). Run: uvicorn api:app --reload --port 8000"""
import os
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import brew_buddy, content

app = FastAPI(title="Brew Buddy")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:3000").split(","), allow_methods=["*"], allow_headers=["*"])

class ChatContext(BaseModel):
    """Optional page context. Prices and offers are always looked up server-side from /content, never taken from the client."""
    page: Optional[str] = Field(None, max_length=32)                                          # "product", "home", ...
    product_slug: Optional[str] = Field(None, max_length=64, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

class ChatIn(BaseModel):
    question: str
    context: Optional[ChatContext] = None   # omitted -> exactly the original behaviour and response

@app.on_event("startup")
def warm():
    brew_buddy.retriever()

@app.post("/api/chat")
def chat(body: ChatIn):
    q = body.question.strip()
    if not q: raise HTTPException(400, "question is empty")
    ctx = body.context.model_dump() if body.context is not None else None
    try:
        return brew_buddy.answer(q, ctx) if ctx is not None else brew_buddy.answer(q)
    except content.ContentError as e:   # unreadable/invalid /content file: a config problem, not the LLM
        raise HTTPException(500, f"content error: {str(e)[:200]}")
    except Exception as e:
        raise HTTPException(502, f"LLM error: {str(e)[:200]}")

@app.get("/api/health")
def health():
    return {"ok": True}

@app.get("/api/offer")
def offer(product_slug: Optional[str] = None):
    """The offer the backend would ground answers on right now (same rules as the banner). Handy for checking both agree."""
    p = content.get_product(product_slug) if product_slug else None
    o = content.get_active_offer(content.get_offers(), content.now_ist(), p["slug"] if p else None)
    return {"product_slug": p["slug"] if p else None, "offer": content.offer_public(o, p)}

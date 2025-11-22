@echo off
python -m venv venv
call venv\Scripts\activate
pip install fastapi uvicorn httpx pydantic > nul 2>&1
pip install duckduckgo-search
uvicorn app:app --reload
pause
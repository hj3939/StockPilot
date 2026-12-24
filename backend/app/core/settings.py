from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://stockpilot:stockpilot@localhost:5432/stockpilot"
    frontend_origin: str = "http://localhost:5173"
    session_cookie_name: str = "stockpilot_session"
    session_ttl_hours: int = 12
    cookie_secure: bool = False
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    mcp_service_token: str = ""
    mcp_server_url: str = "http://mcp:8001/mcp"


settings = Settings()

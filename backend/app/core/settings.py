from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://stockpilot:stockpilot@localhost:5432/stockpilot"
    frontend_origin: str = "http://localhost:5173"
    session_cookie_name: str = "stockpilot_session"
    session_ttl_hours: int = 12
    cookie_secure: bool = False
    openrouter_api_key: str = ""
    openrouter_model: str = "openrouter/free"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    mcp_service_token: str = ""


settings = Settings()

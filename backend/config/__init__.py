from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Azure OpenAI
    AZURE_OPENAI_API_KEY: str = ""
    AZURE_OPENAI_ENDPOINT: str = ""
    AZURE_OPENAI_DEPLOYMENT_NAME: str = "gpt-4.1"
    AZURE_OPENAI_API_VERSION: str = "2025-04-01-preview"

    # SerpAPI
    SERPAPI_API_KEY: str = ""

    # App Config
    BACKEND_PORT: int = 8000
    FRONTEND_PORT: int = 5173
    LOG_LEVEL: str = "INFO"
    MAX_SEARCH_RESULTS_PER_QUERY: int = 10
    MAX_UPLOAD_SIZE_MB: int = 25


settings = Settings()

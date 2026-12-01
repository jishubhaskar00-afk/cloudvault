import time
from typing import Dict, Tuple, Optional
import redis
from app.core.config import settings


class CacheService:
    def __init__(self):
        self._memory: Dict[str, Tuple[str, float]] = {}
        self._redis: Optional[redis.Redis] = None
        try:
            client = redis.from_url(settings.REDIS_URL, socket_connect_timeout=0.5, decode_responses=True)
            client.ping()
            self._redis = client
        except Exception:
            self._redis = None

    def get(self, key: str) -> Optional[str]:
        if self._redis:
            try:
                return self._redis.get(key)
            except Exception:
                pass
        entry = self._memory.get(key)
        if not entry:
            return None
        val, exp = entry
        if time.time() > exp:
            self._memory.pop(key, None)
            return None
        return val

    def set(self, key: str, value: str, ttl_seconds: int = 300) -> None:
        if self._redis:
            try:
                self._redis.setex(key, ttl_seconds, value)
                return
            except Exception:
                pass
        self._memory[key] = (value, time.time() + ttl_seconds)

    def check_rate_limit(self, identifier: str, limit: int = 120, window_seconds: int = 60) -> bool:
        key = f"rl:{identifier}"
        current = self.get(key)
        if current is None:
            self.set(key, "1", window_seconds)
            return True
        count = int(current)
        if count >= limit:
            return False
        self.set(key, str(count + 1), window_seconds)
        return True


cache_service = CacheService()

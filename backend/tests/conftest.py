import os
import tempfile

# Throwaway database so tests never touch a developer's testpilot.db.
_db = os.path.join(tempfile.mkdtemp(prefix="testpilot-tests-"), "test.db")
os.environ.setdefault("DATABASE_URL", f"sqlite+aiosqlite:///{_db}")
os.environ.setdefault("LLM_PROVIDER", "mock")

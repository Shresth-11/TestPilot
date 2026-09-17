import logging
import uuid
from typing import AsyncGenerator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import settings

logger = logging.getLogger(__name__)

db_url = settings.get_database_url()

connect_args = {}
if "sqlite" in db_url:
    connect_args = {"check_same_thread": False}

engine = create_async_engine(
    db_url,
    echo=False,
    future=True,
    connect_args=connect_args,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


class Base(DeclarativeBase):
    pass


_tables_initialized = False


async def seed_initial_data(session: AsyncSession) -> None:
    """Populates initial sample workspaces and test cases if database is fresh."""
    try:
        from app.models import Project, APISpec, Endpoint, TestCase, TestRun

        stmt = select(Project)
        res = await session.execute(stmt)
        if res.scalars().first() is not None:
            return  # Already seeded

        # 1. E-Commerce Project
        proj_ecom = Project(
            id=str(uuid.uuid4()),
            name="E-Commerce & Orders API",
            description="Production REST API for customer authentication, product catalog, shopping cart operations, checkout payments, and discount codes.",
            base_url="https://api.store.example.com",
        )
        session.add(proj_ecom)
        await session.flush()

        spec_ecom = APISpec(
            id=str(uuid.uuid4()),
            project_id=proj_ecom.id,
            title="E-Commerce Storefront & Checkout Specification",
            version="1.4.2",
            spec_format="json",
            raw_spec='{"openapi": "3.0.0", "info": {"title": "E-Commerce API"}}',
        )
        session.add(spec_ecom)
        await session.flush()

        ep_login = Endpoint(
            id=str(uuid.uuid4()),
            spec_id=spec_ecom.id,
            project_id=proj_ecom.id,
            path="/api/v1/auth/login",
            method="POST",
            summary="Authenticate User & Grant Bearer JWT",
            description="Accepts email and password, returning an access token upon validation.",
            parameters=[],
            responses={"200": {"description": "Login successful"}, "401": {"description": "Unauthorized"}},
        )
        ep_products = Endpoint(
            id=str(uuid.uuid4()),
            spec_id=spec_ecom.id,
            project_id=proj_ecom.id,
            path="/api/v1/products",
            method="GET",
            summary="Search & List Products",
            description="Fetch paginated product catalog with category and keyword search.",
            parameters=[{"name": "category", "in": "query", "required": False, "param_type": "string"}],
            responses={"200": {"description": "List of products"}},
        )
        ep_checkout = Endpoint(
            id=str(uuid.uuid4()),
            spec_id=spec_ecom.id,
            project_id=proj_ecom.id,
            path="/api/v1/checkout/orders",
            method="POST",
            summary="Process Order Checkout & Payment",
            description="Authorizes payment intent and generates order confirmation invoice.",
            parameters=[],
            responses={"201": {"description": "Order created"}, "422": {"description": "Validation failed"}},
        )
        session.add_all([ep_login, ep_products, ep_checkout])
        await session.flush()

        # Test Cases
        tc1 = TestCase(
            id=str(uuid.uuid4()),
            endpoint_id=ep_login.id,
            project_id=proj_ecom.id,
            name="Verify User Login with Valid Credentials",
            description="Validates that submitting registered credentials yields HTTP 200 with JWT access token.",
            category="functional",
            method="POST",
            endpoint_path="/api/v1/auth/login",
            headers={"Content-Type": "application/json"},
            body={"email": "alex.chen@example.com", "password": "P@ssw0rd2026!"},
            expected_status_code=200,
            assertions=[
                {"type": "status_code", "target": "status", "operator": "equals", "expected_value": 200},
                {"type": "json_field_exists", "target": "access_token", "operator": "exists", "expected_value": True},
            ],
            priority="high",
            status="passed",
        )
        tc2 = TestCase(
            id=str(uuid.uuid4()),
            endpoint_id=ep_login.id,
            project_id=proj_ecom.id,
            name="Reject Login with Invalid Password",
            description="Ensures system returns HTTP 401 Unauthorized on invalid password.",
            category="negative",
            method="POST",
            endpoint_path="/api/v1/auth/login",
            headers={"Content-Type": "application/json"},
            body={"email": "alex.chen@example.com", "password": "WrongPassword999!"},
            expected_status_code=401,
            assertions=[
                {"type": "status_code", "target": "status", "operator": "equals", "expected_value": 401},
            ],
            priority="high",
            status="passed",
        )
        tc3 = TestCase(
            id=str(uuid.uuid4()),
            endpoint_id=ep_products.id,
            project_id=proj_ecom.id,
            name="SQL Injection Resiliency in Product Search Query",
            description="Injects SQL parameter `' OR 1=1--` to ensure no database exfiltration occurs.",
            category="security",
            method="GET",
            endpoint_path="/api/v1/products",
            query_params={"q": "' OR 1=1--"},
            expected_status_code=200,
            assertions=[
                {"type": "status_code", "target": "status", "operator": "equals", "expected_value": 200},
            ],
            priority="high",
            status="passed",
        )
        tc4 = TestCase(
            id=str(uuid.uuid4()),
            endpoint_id=ep_checkout.id,
            project_id=proj_ecom.id,
            name="Prevent Checkout on Empty Cart",
            description="Ensures checkout attempt with zero items returns HTTP 422 Unprocessable Entity.",
            category="negative",
            method="POST",
            endpoint_path="/api/v1/checkout/orders",
            headers={"Content-Type": "application/json", "Authorization": "Bearer eyJhbGci..."},
            body={"cart_id": "cart_empty_000"},
            expected_status_code=422,
            assertions=[
                {"type": "status_code", "target": "status", "operator": "equals", "expected_value": 422},
            ],
            priority="high",
            status="passed",
        )
        session.add_all([tc1, tc2, tc3, tc4])

        # 2. Sentinel Auth Project
        proj_auth = Project(
            id=str(uuid.uuid4()),
            name="Cloud Sentinel Auth & Identity",
            description="Enterprise OAuth2/OIDC identity provider with JWT token rotation, TOTP MFA verification, and RBAC policies.",
            base_url="https://auth.cloudsentinel.io",
        )
        session.add(proj_auth)
        await session.flush()

        spec_auth = APISpec(
            id=str(uuid.uuid4()),
            project_id=proj_auth.id,
            title="Sentinel Identity Spec",
            version="2.1.0",
            spec_format="json",
            raw_spec='{"openapi": "3.0.0", "info": {"title": "Sentinel Auth"}}',
        )
        session.add(spec_auth)

        # 3. Logistics Project
        proj_log = Project(
            id=str(uuid.uuid4()),
            name="HyperFreight Logistics & Tracking",
            description="Real-time courier dispatch engine, package milestone tracking, address validation, and carrier event ingestion.",
            base_url="https://logistics.hyperfreight.com",
        )
        session.add(proj_log)

        await session.commit()
        logger.info("Successfully seeded initial demo workspaces & test cases.")
    except Exception as e:
        logger.warning(f"Demo seed notice: {e}")
        await session.rollback()


async def init_db() -> None:
    global _tables_initialized
    if _tables_initialized:
        return
    try:
        import app.models
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        _tables_initialized = True
        logger.info("Database tables initialized successfully.")

        # Run initial seeding
        async with AsyncSessionLocal() as session:
            await seed_initial_data(session)
    except Exception as e:
        logger.warning(f"Database init warning: {e}")
        _tables_initialized = True


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    global _tables_initialized
    if not _tables_initialized:
        await init_db()

    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()

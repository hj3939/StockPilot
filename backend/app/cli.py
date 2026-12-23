import argparse
import getpass
import os
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.security import hash_password, normalize_email
from app.db.models import User
from app.db.session import engine


def create_user(email: str, password: str | None = None) -> None:
    password = password or os.getenv("STOCKPILOT_ADMIN_PASSWORD")
    if not password:
        password = getpass.getpass("Password: ")
    if len(password) < 12:
        raise SystemExit("Password must be at least 12 characters")
    normalized = normalize_email(email)
    with Session(engine) as db:
        existing = db.scalar(select(User).where(User.email == normalized))
        if existing:
            raise SystemExit("User already exists")
        db.add(User(email=normalized, password_hash=hash_password(password), active=True))
        db.commit()
    print(f"Created user {normalized}")


def grant_runtime_role() -> None:
    statements = [
        "GRANT CONNECT ON DATABASE stockpilot TO stockpilot_app",
        "GRANT USAGE ON SCHEMA public TO stockpilot_app",
        "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO stockpilot_app",
        "GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO stockpilot_app",
        "ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO stockpilot_app",
        "ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO stockpilot_app",
    ]
    with engine.begin() as connection:
        for statement in statements:
            connection.exec_driver_sql(statement)
    print("Granted application table and sequence privileges")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    add = sub.add_parser("create-user")
    add.add_argument("--email", required=True)
    add.add_argument("--password")
    sub.add_parser("grant-runtime-role")
    args = parser.parse_args()
    if args.command == "create-user":
        create_user(args.email, args.password)
    elif args.command == "grant-runtime-role":
        grant_runtime_role()

import argparse
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.security import hash_password, normalize_email
from app.db.models import User
from app.db.session import engine


def create_user(email: str, password: str) -> None:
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    add = sub.add_parser("create-user")
    add.add_argument("--email", required=True)
    add.add_argument("--password", required=True)
    args = parser.parse_args()
    if args.command == "create-user":
        create_user(args.email, args.password)

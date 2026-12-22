import hashlib
import argparse
from sentence_transformers import SentenceTransformer
from app.db.session import SessionLocal
from app.db.models import InventoryRecord


MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"


def embed_all():
    model = SentenceTransformer(MODEL_NAME)
    with SessionLocal() as db:
        rows = db.query(InventoryRecord).all()
        changed = []
        for row in rows:
            context_hash = hashlib.sha256(row.assistant_context.encode("utf-8")).hexdigest()
            if row.embedding is None or row.embedding_model != MODEL_NAME or row.context_hash != context_hash:
                changed.append((row, context_hash))
        if not changed:
            return {"embedded": 0, "model": MODEL_NAME, "total": len(rows)}
        vectors = model.encode([row.assistant_context for row, _ in changed], normalize_embeddings=True, show_progress_bar=True)
        for (row, context_hash), vector in zip(changed, vectors):
            row.embedding = vector.tolist()
            row.embedding_model = MODEL_NAME
            row.context_hash = context_hash
        db.commit()
        return {"embedded": len(changed), "model": MODEL_NAME, "total": len(rows)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    args = parser.parse_args()
    print(embed_all())

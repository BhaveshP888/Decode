-- Non-breaking composite B-tree and pgvector HNSW indexes for hot query paths.
-- Safe and idempotent to run against existing production databases.

CREATE INDEX IF NOT EXISTS "ProductEmbedding_category_purityScore_idx"
  ON "ProductEmbedding" ("category", "purityScore");

CREATE INDEX IF NOT EXISTS "Comparison_userId_createdAt_idx"
  ON "Comparison" ("userId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "Scan_userId_createdAt_idx"
  ON "Scan" ("userId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "ExposureTracking_userId_ingredientId_idx"
  ON "ExposureTracking" ("userId", "ingredientId");

CREATE INDEX IF NOT EXISTS "ExposureTracking_userId_exposureCount_idx"
  ON "ExposureTracking" ("userId", "exposureCount" DESC);

CREATE INDEX IF NOT EXISTS "ChatSession_userId_updatedAt_idx"
  ON "ChatSession" ("userId", "updatedAt" DESC);

CREATE INDEX IF NOT EXISTS "ChatMessage_sessionId_createdAt_idx"
  ON "ChatMessage" ("sessionId", "createdAt");

-- HNSW cosine distance indexes for pgvector similarity searches
CREATE INDEX IF NOT EXISTS "ProductEmbedding_embedding_hnsw_idx"
  ON "ProductEmbedding" USING hnsw ("embedding" vector_cosine_ops);

CREATE INDEX IF NOT EXISTS "ToxicologyMonograph_embedding_hnsw_idx"
  ON "ToxicologyMonograph" USING hnsw ("embedding" vector_cosine_ops);

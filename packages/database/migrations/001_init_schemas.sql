-- 001: Initialize extensions and isolated microservice schemas
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS vocab_service;
CREATE SCHEMA IF NOT EXISTS quiz_service;

CREATE TABLE IF NOT EXISTS public._studye_migrations (
  id SERIAL PRIMARY KEY,
  filename VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

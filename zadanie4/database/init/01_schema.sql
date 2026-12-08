
CREATE TABLE IF NOT EXISTS zamestnanci (
    id SERIAL PRIMARY KEY,
    meno VARCHAR(100) NOT NULL,
    oddelenie VARCHAR(100) NOT NULL,
    vek INTEGER NOT NULL CHECK (vek BETWEEN 18 AND 70),
    plat NUMERIC(10, 2) NOT NULL CHECK (plat > 0)
);

CREATE OR REPLACE VIEW zamestnanci_verejni AS
    SELECT id, meno, oddelenie, vek FROM zamestnanci;

CREATE TABLE IF NOT EXISTS protection_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    min_group_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    min_group_size INTEGER NOT NULL DEFAULT 5 CHECK (min_group_size BETWEEN 2 AND 20),
    similar_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    similar_limit INTEGER NOT NULL DEFAULT 1 CHECK (similar_limit BETWEEN 1 AND 5),
    rounding_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    rounding_step INTEGER NOT NULL DEFAULT 500 CHECK (rounding_step IN (100, 250, 500, 1000)),
    noise_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    noise_amplitude INTEGER NOT NULL DEFAULT 500 CHECK (noise_amplitude BETWEEN 1 AND 5000)
);

INSERT INTO protection_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS query_history (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    history_key TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('manual', 'attack', 'experiment')),
    aggregation TEXT NOT NULL CHECK (aggregation IN ('COUNT', 'SUM', 'AVG')),
    filters JSONB NOT NULL,
    sql_text TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('allowed', 'denied')),
    published_value NUMERIC,
    published_count INTEGER,
    denial_reason TEXT,
    employee_ids INTEGER[]
);

CREATE INDEX IF NOT EXISTS idx_query_history_key ON query_history (history_key, id);

CREATE TABLE IF NOT EXISTS experiments (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    run_id UUID NOT NULL,
    employee_id INTEGER NOT NULL REFERENCES zamestnanci (id),
    scenario TEXT NOT NULL,
    protection JSONB NOT NULL,
    query1_status TEXT NOT NULL,
    query2_status TEXT NOT NULL,
    derived_salary NUMERIC,
    status TEXT NOT NULL,
    explanation TEXT NOT NULL
);

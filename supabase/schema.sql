-- ============================================================================
-- PASEBODA SAAS — ESQUEMA OFICIAL POSTGRESQL / SUPABASE
-- Compatible con Supabase y Neon Serverless Postgres
-- ============================================================================

CREATE TABLE IF NOT EXISTS planners (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    agency_name TEXT NOT NULL,
    planner_name TEXT NOT NULL,
    phone TEXT,
    password_hash TEXT,
    temp_password TEXT,
    has_permanent_password BOOLEAN DEFAULT FALSE,
    plan_tier TEXT NOT NULL DEFAULT 'trial_30_days',
    billing_cycle TEXT DEFAULT 'month',
    max_weddings INTEGER DEFAULT 1,
    monthly_fee NUMERIC(10,2) DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'trial_30_days',
    is_suspended BOOLEAN DEFAULT FALSE,
    suspension_notice TEXT DEFAULT '',
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    last_payment_date DATE,
    next_due_date DATE,
    trial_end_ms BIGINT,
    can_send_whatsapp BOOLEAN DEFAULT FALSE,
    can_download_reports BOOLEAN DEFAULT FALSE,
    can_view_reports BOOLEAN DEFAULT TRUE,
    welcome_kit_sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_history (
    id TEXT PRIMARY KEY,
    planner_email TEXT NOT NULL,
    agency_name TEXT,
    plan_tier TEXT,
    plan_name TEXT,
    amount NUMERIC(10,2) NOT NULL,
    currency TEXT DEFAULT 'MXN',
    method TEXT DEFAULT 'Stripe Checkout',
    status TEXT DEFAULT 'succeeded',
    stripe_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS weddings (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    couple TEXT NOT NULL,
    couple_user TEXT,
    couple_pass TEXT,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weddings_owner_email ON weddings (LOWER(owner_email));
CREATE INDEX IF NOT EXISTS idx_weddings_couple_user ON weddings (LOWER(couple_user));

CREATE TABLE IF NOT EXISTS rsvps (
    id TEXT PRIMARY KEY,
    wedding_id TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    attendance TEXT NOT NULL,
    passes INTEGER DEFAULT 1,
    companion TEXT,
    menu TEXT,
    allergies TEXT,
    song TEXT,
    message TEXT,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rsvps_wedding_id ON rsvps (LOWER(wedding_id));

CREATE TABLE IF NOT EXISTS album_photos (
    id TEXT PRIMARY KEY,
    wedding_id TEXT NOT NULL,
    person_name TEXT,
    author TEXT,
    table_name TEXT,
    url TEXT NOT NULL,
    caption TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_album_wedding_id ON album_photos (LOWER(wedding_id));

CREATE TABLE IF NOT EXISTS radar_locks (
    id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    wedding_name TEXT,
    template_name TEXT,
    start_timestamp BIGINT NOT NULL,
    end_timestamp BIGINT NOT NULL,
    protected_end_timestamp BIGINT NOT NULL,
    status TEXT NOT NULL DEFAULT 'scheduled',
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS processed_webhooks (
    event_id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    processed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — DENEGACIÓN POR DEFECTO EN POSTGREST / SUPABASE
-- ============================================================================
ALTER TABLE planners ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE weddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE album_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE processed_webhooks ENABLE ROW LEVEL SECURITY;

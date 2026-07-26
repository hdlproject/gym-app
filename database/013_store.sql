CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price_idr INTEGER NOT NULL CHECK (price_idr >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  regular_suggestion BOOLEAN NOT NULL DEFAULT FALSE,
  equipment_tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_requests (
  id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL,
  requester_role TEXT NOT NULL CHECK (requester_role IN ('trainer', 'trainee')),
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS purchase_requests_status_idx ON purchase_requests(status);

INSERT INTO products (id, name, description, price_idr, stock, regular_suggestion, equipment_tags) VALUES
  ('whey_protein', 'Whey Protein 1kg', 'Post-workout recovery protein', 350000, 40, TRUE, '{}'),
  ('multivitamin', 'Daily Multivitamin (60 caps)', 'General health support', 120000, 60, TRUE, '{}'),
  ('creatine', 'Creatine Monohydrate 300g', 'Strength & power support', 180000, 50, TRUE, '{}'),
  ('lifting_gloves', 'Lifting Gloves', 'Grip protection for barbell & dumbbell work', 150000, 30, FALSE, '{barbell,dumbbell}'),
  ('wrist_wraps', 'Wrist Wraps', 'Wrist support for heavy pressing', 95000, 30, FALSE, '{barbell,dumbbell}'),
  ('lifting_straps', 'Lifting Straps', 'Grip assistance for pulling movements', 85000, 30, FALSE, '{barbell,cable_machine}'),
  ('resistance_band', 'Resistance Band Set', 'Mobility & activation work', 130000, 25, FALSE, '{mat}')
ON CONFLICT (id) DO NOTHING;

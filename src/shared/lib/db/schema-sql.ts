export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  hashed_password text NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'comum',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz
);

CREATE TABLE IF NOT EXISTS beneficiary (
  id serial PRIMARY KEY,
  name text NOT NULL,
  document text NOT NULL,
  street text NOT NULL,
  number text,
  neighborhood text NOT NULL,
  city text DEFAULT 'Pindamonhangaba',
  state text DEFAULT 'SP',
  zip_code text,
  complement text,
  contact text NOT NULL,
  mother_name text,
  birth_date text,
  qtd_dogs integer DEFAULT 0,
  qtd_castred_dogs integer DEFAULT 0,
  qtd_cats integer DEFAULT 0,
  qtd_castred_cats integer DEFAULT 0,
  government_benefit boolean DEFAULT false,
  receives_basic_basket boolean DEFAULT false,
  receives_bpc_loas boolean DEFAULT false,
  cadunico_code text,
  income_range text,
  how_did_you_hear text,
  observations text,
  old boolean NOT NULL DEFAULT false,
  created_by integer REFERENCES users(id),
  updated_by integer REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz
);

CREATE TABLE IF NOT EXISTS ration_stock (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  description text NOT NULL,
  unit text NOT NULL,
  stock double precision NOT NULL,
  created_by integer REFERENCES users(id),
  updated_by integer REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz
);

CREATE TABLE IF NOT EXISTS ration_input (
  id serial PRIMARY KEY,
  ration_stock_id integer NOT NULL REFERENCES ration_stock(id),
  amount double precision NOT NULL,
  date timestamp NOT NULL,
  description text NOT NULL,
  created_by integer REFERENCES users(id),
  updated_by integer REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz
);

CREATE TABLE IF NOT EXISTS distribution (
  id serial PRIMARY KEY,
  ration_id integer NOT NULL REFERENCES ration_stock(id),
  beneficiary_id integer NOT NULL REFERENCES beneficiary(id),
  amount double precision NOT NULL,
  date timestamp NOT NULL,
  observations text,
  old boolean NOT NULL DEFAULT false,
  created_by integer REFERENCES users(id),
  updated_by integer REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id serial PRIMARY KEY,
  user_id integer,
  user_email text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id integer,
  description text,
  changes json,
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);
`

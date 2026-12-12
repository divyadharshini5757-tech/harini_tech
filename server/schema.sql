-- USERS (all roles)
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(10) NOT NULL CHECK (role IN ('diner','donor','ngo','admin')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- DONORS (restaurants, bakeries, grocers)
CREATE TABLE donors (
  id SERIAL PRIMARY KEY,
  user_id INT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  business_name VARCHAR(150) NOT NULL,
  business_type VARCHAR(30),
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  phone VARCHAR(20)
);

-- NGOS
CREATE TABLE ngos (
  id SERIAL PRIMARY KEY,
  user_id INT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  org_name VARCHAR(150) NOT NULL,
  registration_no VARCHAR(50),
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  capacity_meals INT DEFAULT 50,
  verified BOOLEAN DEFAULT FALSE,
  phone VARCHAR(20)
);

-- FOOD LISTINGS (FreshRoute core)
CREATE TABLE food_listings (
  id SERIAL PRIMARY KEY,
  donor_id INT REFERENCES donors(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  category VARCHAR(30),
  quantity INT NOT NULL,
  unit VARCHAR(20) DEFAULT 'meals',
  prepared_at TIMESTAMPTZ,
  expiry_time TIMESTAMPTZ NOT NULL,
  pickup_start TIMESTAMPTZ NOT NULL,
  pickup_end TIMESTAMPTZ NOT NULL,
  status VARCHAR(15) DEFAULT 'listed'
    CHECK (status IN ('listed','claimed','picked_up','completed','expired','cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- PICKUPS
CREATE TABLE pickups (
  id SERIAL PRIMARY KEY,
  listing_id INT UNIQUE REFERENCES food_listings(id) ON DELETE CASCADE,
  ngo_id INT REFERENCES ngos(id),
  scheduled_time TIMESTAMPTZ,
  status VARCHAR(15) DEFAULT 'claimed'
    CHECK (status IN ('claimed','picked_up','completed','no_show')),
  claimed_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- DISCOVERY SIDE
CREATE TABLE restaurants (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  cuisine VARCHAR(50),
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  rating NUMERIC(2,1)
);

CREATE TABLE dishes (
  id SERIAL PRIMARY KEY,
  restaurant_id INT REFERENCES restaurants(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  price NUMERIC(8,2),
  is_veg BOOLEAN DEFAULT TRUE,
  tags TEXT[],
  mood_tags TEXT[]
);

-- ANALYTICS EVENTS
CREATE TABLE events (
  id BIGSERIAL PRIMARY KEY,
  event_type VARCHAR(40) NOT NULL,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- INDEXES
CREATE INDEX idx_listings_status_expiry ON food_listings(status, expiry_time);
CREATE INDEX idx_events_type_time ON events(event_type, created_at);
-- TECHFOOD Complete Database Schema
-- Smart Food Discovery & Surplus Food Redistribution Platform

-- USERS (all roles)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(10) NOT NULL CHECK (role IN ('diner','donor','ngo','admin')),
  phone VARCHAR(25),
  dietary_pref VARCHAR(30) DEFAULT 'all',
  bio TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- DONORS (hotels, restaurants, bakeries, grocers, home kitchens)
CREATE TABLE IF NOT EXISTS donors (
  id SERIAL PRIMARY KEY,
  user_id INT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  business_name VARCHAR(150) NOT NULL,
  business_type VARCHAR(30),
  cuisine VARCHAR(60),
  description TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  phone VARCHAR(20),
  verified BOOLEAN DEFAULT TRUE
);

-- NGOS
CREATE TABLE IF NOT EXISTS ngos (
  id SERIAL PRIMARY KEY,
  user_id INT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  org_name VARCHAR(150) NOT NULL,
  registration_no VARCHAR(50),
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  capacity_meals INT DEFAULT 50,
  demand_categories TEXT[] DEFAULT ARRAY['cooked','bakery','produce','packaged','home_food'],
  verified BOOLEAN DEFAULT FALSE,
  phone VARCHAR(20)
);

-- FOOD LISTINGS (Surplus food redistribution core)
CREATE TABLE IF NOT EXISTS food_listings (
  id SERIAL PRIMARY KEY,
  donor_id INT REFERENCES donors(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  category VARCHAR(30),
  description TEXT,
  is_veg BOOLEAN DEFAULT TRUE,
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
CREATE TABLE IF NOT EXISTS pickups (
  id SERIAL PRIMARY KEY,
  listing_id INT UNIQUE REFERENCES food_listings(id) ON DELETE CASCADE,
  ngo_id INT REFERENCES ngos(id),
  scheduled_time TIMESTAMPTZ,
  status VARCHAR(15) DEFAULT 'claimed'
    CHECK (status IN ('claimed','picked_up','completed','no_show')),
  claimed_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- DISCOVERY SIDE: RESTAURANTS & HOME KITCHENS
CREATE TABLE IF NOT EXISTS restaurants (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  cuisine VARCHAR(50),
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  rating NUMERIC(2,1) DEFAULT 4.4,
  phone VARCHAR(25),
  opening_hours VARCHAR(60) DEFAULT '09:00 AM - 10:30 PM',
  is_home_kitchen BOOLEAN DEFAULT FALSE,
  verified BOOLEAN DEFAULT TRUE,
  description TEXT,
  price_range VARCHAR(10) DEFAULT '₹₹'
);

-- DISCOVERY SIDE: DISHES
CREATE TABLE IF NOT EXISTS dishes (
  id SERIAL PRIMARY KEY,
  restaurant_id INT REFERENCES restaurants(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  price NUMERIC(8,2),
  is_veg BOOLEAN DEFAULT TRUE,
  tags TEXT[],
  mood_tags TEXT[],
  craving_tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  ingredients TEXT[] DEFAULT ARRAY[]::TEXT[],
  description TEXT,
  rating NUMERIC(2,1) DEFAULT 4.5,
  calories INT DEFAULT 320,
  prep_time_min INT DEFAULT 20,
  is_home_food BOOLEAN DEFAULT FALSE,
  wellness_note TEXT
);

-- FAVORITES (dishes & restaurants)
CREATE TABLE IF NOT EXISTS favorites (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type VARCHAR(15) NOT NULL CHECK (item_type IN ('dish','restaurant')),
  item_id INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, item_type, item_id)
);

-- NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(20) DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ANALYTICS EVENTS
CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  event_type VARCHAR(40) NOT NULL,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_listings_status_expiry ON food_listings(status, expiry_time);
CREATE INDEX IF NOT EXISTS idx_events_type_time ON events(event_type, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id, item_type);

const bcrypt = require('bcryptjs');
const pool = require('./db');

async function runMigration() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Add missing columns to existing tables safely
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(25);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS dietary_pref VARCHAR(30) DEFAULT 'all';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

      ALTER TABLE donors ADD COLUMN IF NOT EXISTS cuisine VARCHAR(60);
      ALTER TABLE donors ADD COLUMN IF NOT EXISTS description TEXT;
      ALTER TABLE donors ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT TRUE;

      ALTER TABLE ngos ADD COLUMN IF NOT EXISTS demand_categories TEXT[] DEFAULT ARRAY['cooked','bakery','produce','packaged','home_food'];

      ALTER TABLE food_listings ADD COLUMN IF NOT EXISTS description TEXT;
      ALTER TABLE food_listings ADD COLUMN IF NOT EXISTS is_veg BOOLEAN DEFAULT TRUE;

      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS phone VARCHAR(25);
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS opening_hours VARCHAR(60) DEFAULT '09:00 AM - 10:30 PM';
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS is_home_kitchen BOOLEAN DEFAULT FALSE;
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT TRUE;
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS description TEXT;
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS price_range VARCHAR(10) DEFAULT '₹₹';

      ALTER TABLE dishes ADD COLUMN IF NOT EXISTS craving_tags TEXT[] DEFAULT ARRAY[]::TEXT[];
      ALTER TABLE dishes ADD COLUMN IF NOT EXISTS ingredients TEXT[] DEFAULT ARRAY[]::TEXT[];
      ALTER TABLE dishes ADD COLUMN IF NOT EXISTS description TEXT;
      ALTER TABLE dishes ADD COLUMN IF NOT EXISTS rating NUMERIC(2,1) DEFAULT 4.5;
      ALTER TABLE dishes ADD COLUMN IF NOT EXISTS calories INT DEFAULT 320;
      ALTER TABLE dishes ADD COLUMN IF NOT EXISTS prep_time_min INT DEFAULT 20;
      ALTER TABLE dishes ADD COLUMN IF NOT EXISTS is_home_food BOOLEAN DEFAULT FALSE;
      ALTER TABLE dishes ADD COLUMN IF NOT EXISTS wellness_note TEXT;
    `);

    // 2. Create new tables if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS favorites (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        item_type VARCHAR(15) NOT NULL CHECK (item_type IN ('dish','restaurant')),
        item_id INT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (user_id, item_type, item_id)
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(150) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(20) DEFAULT 'info',
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id, item_type);
    `);

    // 3. Enrich existing restaurants with metadata if missing
    await client.query(`
      UPDATE restaurants SET
        phone = COALESCE(phone, '+91 98401 2200' || id::text),
        description = COALESCE(description,
          CASE
            WHEN cuisine = 'South Indian' THEN 'Authentic traditional South Indian tiffin, filter coffee, and aromatic curries prepared fresh.'
            WHEN cuisine = 'Italian' THEN 'Artisanal stone-baked pizzas, slow-simmered sauces, and handmade comfort pasta.'
            WHEN cuisine = 'Chinese' THEN 'Wok-tossed Indo-Chinese classics bursting with bold spices and crispy textures.'
            WHEN cuisine = 'Desserts' THEN 'Small-batch patisserie, warm brownies, dark chocolate treats, and fresh fruit bowls.'
            ELSE 'Freshly curated kitchen serving delicious handcrafted dishes.'
          END
        )
      WHERE description IS NULL OR phone IS NULL;
    `);

    // 4. Add rich new restaurants (including Home Food kitchens & Wellness cafes) if not present
    const extraRestaurants = [
      {
        name: "Amma's Home Kitchen",
        cuisine: 'Home Food',
        address: 'Adyar, Chennai',
        latitude: 13.0012,
        longitude: 80.2565,
        rating: 4.8,
        phone: '+91 98402 11021',
        opening_hours: '07:30 AM - 09:30 PM',
        is_home_kitchen: true,
        price_range: '₹',
        description: 'Wholesome, low-oil home-cooked meals, rasam rice, khichdi, and comforting tiffins made with love.',
      },
      {
        name: 'Bloom Wellness Kitchen',
        cuisine: 'Wellness & Healthy',
        address: 'Velachery, Chennai',
        latitude: 12.9756,
        longitude: 80.2207,
        rating: 4.7,
        phone: '+91 98402 44890',
        opening_hours: '08:00 AM - 10:00 PM',
        is_home_kitchen: false,
        price_range: '₹₹',
        description: 'Nutritionist-crafted iron-rich period care bowls, magnesium dark-cocoa smoothies, and gut-healing broths.',
      },
      {
        name: "Grandma's Tiffin Box",
        cuisine: 'Home Food',
        address: 'OMR Karapakkam, Chennai',
        latitude: 12.9181,
        longitude: 80.2301,
        rating: 4.7,
        phone: '+91 98402 55112',
        opening_hours: '08:00 AM - 09:00 PM',
        is_home_kitchen: true,
        price_range: '₹',
        description: 'Nostalgic home-style dal tadka, soft phulkas, curd rice, and warm jaggery payasam delivered fresh.',
      },
      {
        name: 'Crunchy & Co. Street Bites',
        cuisine: 'Snacks & Fusion',
        address: 'T. Nagar, Chennai',
        latitude: 13.0418,
        longitude: 80.2341,
        rating: 4.5,
        phone: '+91 98402 77812',
        opening_hours: '11:00 AM - 11:00 PM',
        is_home_kitchen: false,
        price_range: '₹',
        description: 'Crispy salted snacks, peri-peri fries, chaats, and celebration platters for joyful get-togethers.',
      },
    ];

    const restaurantIdByName = {};
    const existingRests = await client.query('SELECT id, name FROM restaurants');
    for (const r of existingRests.rows) restaurantIdByName[r.name] = r.id;

    for (const r of extraRestaurants) {
      if (!restaurantIdByName[r.name]) {
        const res = await client.query(
          `INSERT INTO restaurants (name, cuisine, address, latitude, longitude, rating, phone, opening_hours, is_home_kitchen, verified, description, price_range)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,$10,$11) RETURNING id`,
          [r.name, r.cuisine, r.address, r.latitude, r.longitude, r.rating, r.phone, r.opening_hours, r.is_home_kitchen, r.description, r.price_range]
        );
        restaurantIdByName[r.name] = res.rows[0].id;
      }
    }

    // 5. Enrich existing seeded dishes with rich mood/craving tags, ingredients, descriptions
    const dishEnrichments = [
      {
        name: 'Masala Dosa',
        mood_tags: ['happy', 'comfort', 'light'],
        craving_tags: ['comfort', 'salty', 'spicy'],
        ingredients: ['Fermented Rice Batter', 'Urad Dal', 'Spiced Potato Masala', 'Curry Leaves', 'Coconut Chutney'],
        description: 'Crisp golden crepe filled with warm turmeric-spiced potato mash and served with fresh sambar.',
        rating: 4.6,
        calories: 340,
        prep_time_min: 15,
        is_home_food: false,
        wellness_note: 'Naturally fermented batter supports gut health.',
      },
      {
        name: 'Chicken Chettinad',
        mood_tags: ['excited', 'happy', 'spicy', 'hearty'],
        craving_tags: ['spicy', 'salty', 'comfort'],
        ingredients: ['Tender Chicken', 'Roasted Black Pepper', 'Star Anise', 'Shallots', 'Curry Leaves'],
        description: 'Aromatic South Indian pepper-spice curry slow-cooked with freshly ground Chettinad masala.',
        rating: 4.7,
        calories: 460,
        prep_time_min: 25,
        is_home_food: false,
        wellness_note: 'High protein and warming spices boost circulation.',
      },
      {
        name: 'Curd Rice',
        mood_tags: ['stressed', 'sad', 'comfort', 'light'],
        craving_tags: ['comfort', 'wellness', 'healthy', 'home_food'],
        ingredients: ['Steamed Ponni Rice', 'Fresh Probiotic Yogurt', 'Mustard Tempering', 'Ginger', 'Pomegranate Seeds'],
        description: 'Cool, soothing home-style curd rice tempered with curry leaves, green chili, and ruby pomegranate.',
        rating: 4.5,
        calories: 260,
        prep_time_min: 10,
        is_home_food: true,
        wellness_note: 'Rich in probiotics to calm digestion and ease stress.',
      },
      {
        name: 'Penne Arrabbiata',
        mood_tags: ['stressed', 'excited', 'spicy', 'comfort'],
        craving_tags: ['spicy', 'comfort', 'salty'],
        ingredients: ['Durum Wheat Penne', 'San Marzano Tomatoes', 'Garlic', 'Red Chili Flakes', 'Fresh Basil'],
        description: 'Al dente penne tossed in a fiery garlic-infused tomato sauce finished with extra-virgin olive oil.',
        rating: 4.3,
        calories: 410,
        prep_time_min: 20,
        is_home_food: false,
        wellness_note: 'Lycopene-rich tomato base with energizing capsaicin.',
      },
      {
        name: 'Margherita Pizza',
        mood_tags: ['happy', 'excited', 'comfort', 'celebration'],
        craving_tags: ['comfort', 'salty'],
        ingredients: ['Sourdough Crust', 'Fresh Mozzarella', 'Crushed Plum Tomatoes', 'Sweet Basil', 'Olive Oil'],
        description: 'Classic thin-crust pizza bubbling with fresh mozzarella and aromatic sweet basil leaves.',
        rating: 4.5,
        calories: 520,
        prep_time_min: 22,
        is_home_food: false,
        wellness_note: 'Perfect mood-lifter for sharing during happy moments.',
      },
      {
        name: 'Veg Hakka Noodles',
        mood_tags: ['excited', 'happy', 'hearty', 'quick'],
        craving_tags: ['salty', 'spicy', 'comfort'],
        ingredients: ['Noodles', 'Crunchy Bell Peppers', 'Cabbage', 'Spring Onion', 'Soy & Sesame Oil'],
        description: 'Smoky high-flame wok noodles loaded with crisp colorful vegetables and savory soy glaze.',
        rating: 4.2,
        calories: 380,
        prep_time_min: 15,
        is_home_food: false,
        wellness_note: 'Quick energy boost packed with crisp stir-fried veggies.',
      },
      {
        name: 'Schezwan Fried Rice',
        mood_tags: ['stressed', 'excited', 'spicy', 'hearty'],
        craving_tags: ['spicy', 'salty'],
        ingredients: ['Jasmine Rice', 'House Schezwan Chili Paste', 'Roasted Garlic', 'Carrots', 'Scallions'],
        description: 'Bold, fiery garlic-chili fried rice that hits every spicy craving.',
        rating: 4.4,
        calories: 420,
        prep_time_min: 18,
        is_home_food: false,
        wellness_note: 'Capsaicin triggers endorphins to help shake off a rough day.',
      },
      {
        name: 'Chocolate Brownie',
        mood_tags: ['sad', 'stressed', 'sweet', 'comfort'],
        craving_tags: ['sweet', 'periods', 'comfort'],
        ingredients: ['70% Dark Belgian Chocolate', 'Cocoa Butter', 'Walnuts', 'Organic Cane Sugar', 'Sea Salt Flake'],
        description: 'Warm, fudgy dark-chocolate brownie with a crackly top and soothing magnesium-rich cocoa.',
        rating: 4.8,
        calories: 350,
        prep_time_min: 12,
        is_home_food: false,
        wellness_note: '70% dark chocolate provides magnesium to ease cramps and uplift mood.',
      },
      {
        name: 'Fruit Salad',
        mood_tags: ['happy', 'stressed', 'light', 'sweet'],
        craving_tags: ['healthy', 'wellness', 'sweet', 'periods'],
        ingredients: ['Seasonal Papaya', 'Pomegranate', 'Kiwi', 'Mint Leaves', 'Raw Honey & Chia Seeds'],
        description: 'Vibrant chilled bowl of vitamin-packed seasonal fruits finished with chia seeds and mint.',
        rating: 4.6,
        calories: 180,
        prep_time_min: 10,
        is_home_food: false,
        wellness_note: 'Hydrating antioxidants and natural sweetness without refined sugar.',
      },
    ];

    for (const d of dishEnrichments) {
      await client.query(
        `UPDATE dishes
         SET mood_tags = $1, craving_tags = $2, ingredients = $3, description = $4,
             rating = $5, calories = $6, prep_time_min = $7, is_home_food = $8, wellness_note = $9
         WHERE name = $10`,
        [d.mood_tags, d.craving_tags, d.ingredients, d.description, d.rating, d.calories, d.prep_time_min, d.is_home_food, d.wellness_note, d.name]
      );
    }

    // 6. Insert new dishes for Periods Care, Wellness, Home Food, Salty, Sweet, Spicy, Healthy across all moods
    const extraDishes = [
      {
        restaurant: 'Bloom Wellness Kitchen',
        name: 'Period Care Dark Cocoa & Almond Bowl',
        price: 220,
        is_veg: true,
        tags: ['periods', 'smoothie-bowl', 'magnesium'],
        mood_tags: ['sad', 'stressed', 'comfort'],
        craving_tags: ['periods', 'sweet', 'wellness', 'healthy'],
        ingredients: ['Raw Dark Cacao', 'Roasted Almonds', 'Banana', 'Pumpkin Seeds', 'Warm Cinnamon', 'Oat Milk'],
        description: 'Creamy magnesium- and iron-rich cacao bowl specifically designed to soothe menstrual cramps and sugar cravings.',
        rating: 4.9,
        calories: 310,
        prep_time_min: 12,
        is_home_food: false,
        wellness_note: 'Magnesium + potassium + warming cinnamon help relax muscles during periods.',
      },
      {
        restaurant: 'Bloom Wellness Kitchen',
        name: 'Ginger Turmeric Healing Broth & Millet Bowl',
        price: 240,
        is_veg: true,
        tags: ['wellness', 'anti-inflammatory', 'periods'],
        mood_tags: ['stressed', 'sad', 'comfort'],
        craving_tags: ['periods', 'wellness', 'healthy', 'comfort'],
        ingredients: ['Fresh Ginger Root', 'Organic Turmeric', 'Foxtail Millet', 'Spinach', 'Roasted Garlic', 'Lemon'],
        description: 'Warming anti-inflammatory golden broth poured over iron-rich spinach and fluffy millet.',
        rating: 4.8,
        calories: 280,
        prep_time_min: 18,
        is_home_food: false,
        wellness_note: 'Ginger and turmeric reduce bloating and inflammation naturally.',
      },
      {
        restaurant: 'Bloom Wellness Kitchen',
        name: 'Avocado Quinoa Glow Salad',
        price: 290,
        is_veg: true,
        tags: ['healthy', 'protein', 'wellness'],
        mood_tags: ['happy', 'excited', 'light'],
        craving_tags: ['healthy', 'wellness', 'salty'],
        ingredients: ['Tri-Color Quinoa', 'Hass Avocado', 'Roasted Chickpeas', 'Cherry Tomatoes', 'Lemon Tahini'],
        description: 'Clean, nutrient-dense bowl packed with plant protein, healthy fats, and bright citrus crunch.',
        rating: 4.7,
        calories: 360,
        prep_time_min: 15,
        is_home_food: false,
        wellness_note: 'Balanced omega-3s and complex carbs for sustained calm energy.',
      },
      {
        restaurant: "Amma's Home Kitchen",
        name: 'Warm Moong Dal Khichdi with Ghee',
        price: 140,
        is_veg: true,
        tags: ['home-food', 'comfort', 'ayurvedic'],
        mood_tags: ['sad', 'stressed', 'comfort'],
        craving_tags: ['comfort', 'home_food', 'wellness', 'periods', 'healthy'],
        ingredients: ['Split Yellow Moong Dal', 'Sona Masoori Rice', 'A2 Cow Ghee', 'Cumin', 'Asafoetida', 'Turmeric'],
        description: 'Soul-warming, melt-in-the-mouth home khichdi finished with fragrant cumin ghee tadka and roasted papad.',
        rating: 4.9,
        calories: 320,
        prep_time_min: 18,
        is_home_food: true,
        wellness_note: 'Gentle on the stomach, deeply nourishing during cramps or stressful days.',
      },
      {
        restaurant: "Amma's Home Kitchen",
        name: 'Pepper Rasam Rice & Potato Roast',
        price: 130,
        is_veg: true,
        tags: ['home-food', 'south-indian', 'spicy'],
        mood_tags: ['sad', 'stressed', 'comfort'],
        craving_tags: ['home_food', 'comfort', 'spicy', 'wellness'],
        ingredients: ['Crushed Black Pepper', 'Tamarind', 'Garlic', 'Steamed Rice', 'Crispy Baby Potatoes'],
        description: 'Authentic grandmother-style pepper garlic rasam served piping hot with crispy homestyle potato fry.',
        rating: 4.8,
        calories: 350,
        prep_time_min: 16,
        is_home_food: true,
        wellness_note: 'Black pepper and garlic warm the body and boost immunity.',
      },
      {
        restaurant: "Grandma's Tiffin Box",
        name: 'Homestyle Dal Tadka & 3 Soft Phulkas',
        price: 150,
        is_veg: true,
        tags: ['home-food', 'tiffin', 'healthy'],
        mood_tags: ['happy', 'stressed', 'comfort'],
        craving_tags: ['home_food', 'healthy', 'comfort', 'wellness'],
        ingredients: ['Whole Wheat Phulkas', 'Toor Dal', 'Desi Tomato', 'Coriander', 'Roasted Jeera'],
        description: 'Light, zero-soda everyday home meal with fluffy puffed rotis and comforting yellow lentil dal.',
        rating: 4.7,
        calories: 380,
        prep_time_min: 20,
        is_home_food: true,
        wellness_note: 'High fiber and plant protein just like a home-packed lunchbox.',
      },
      {
        restaurant: "Grandma's Tiffin Box",
        name: 'Warm Jaggery & Cardamom Payasam',
        price: 110,
        is_veg: true,
        tags: ['home-food', 'sweet', 'periods'],
        mood_tags: ['happy', 'sad', 'excited', 'comfort'],
        craving_tags: ['sweet', 'home_food', 'periods', 'comfort'],
        ingredients: ['Organic Palm Jaggery', 'Roasted Vermicelli', 'Green Cardamom', 'Cashews', 'Coconut Milk'],
        description: 'Iron-rich traditional palm jaggery kheer slow-simmered in creamy coconut milk with toasted cashews.',
        rating: 4.8,
        calories: 270,
        prep_time_min: 14,
        is_home_food: true,
        wellness_note: 'Natural palm jaggery replenishes iron and satisfies sweet cravings gently.',
      },
      {
        restaurant: 'Crunchy & Co. Street Bites',
        name: 'Sea Salt & Peri-Peri Loaded Fries',
        price: 160,
        is_veg: true,
        tags: ['salty', 'crunchy', 'snack'],
        mood_tags: ['excited', 'happy', 'stressed'],
        craving_tags: ['salty', 'spicy', 'comfort'],
        ingredients: ['Hand-Cut Potatoes', 'Smoked Paprika', 'Flaky Sea Salt', 'Garlic Herb Dip'],
        description: 'Ultra-crisp skin-on fries dusted with tangy peri-peri spice and flaky sea salt.',
        rating: 4.5,
        calories: 410,
        prep_time_min: 12,
        is_home_food: false,
        wellness_note: 'Hits instant salty-crunchy cravings for movie nights and hangouts.',
      },
      {
        restaurant: 'Crunchy & Co. Street Bites',
        name: 'Crispy Paneer Tikka Chaat Platter',
        price: 230,
        is_veg: true,
        tags: ['celebration', 'spicy', 'salty'],
        mood_tags: ['excited', 'happy'],
        craving_tags: ['spicy', 'salty', 'comfort'],
        ingredients: ['Charred Cottage Cheese', 'Mint Chutney', 'Tamarind Glaze', 'Pomegranate', 'Sev'],
        description: 'Smoky tandoor paneer tossed with zesty chutneys, crunch, and bold festive flavors.',
        rating: 4.6,
        calories: 390,
        prep_time_min: 18,
        is_home_food: false,
        wellness_note: 'Protein-rich celebratory street-style favorite.',
      },
    ];

    for (const d of extraDishes) {
      const restId = restaurantIdByName[d.restaurant];
      if (!restId) continue;
      const exists = await client.query('SELECT id FROM dishes WHERE name = $1 AND restaurant_id = $2', [d.name, restId]);
      if (exists.rows.length === 0) {
        await client.query(
          `INSERT INTO dishes (restaurant_id, name, price, is_veg, tags, mood_tags, craving_tags, ingredients, description, rating, calories, prep_time_min, is_home_food, wellness_note)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
          [restId, d.name, d.price, d.is_veg, d.tags, d.mood_tags, d.craving_tags, d.ingredients, d.description, d.rating, d.calories, d.prep_time_min, d.is_home_food, d.wellness_note]
        );
      }
    }

    // 7. Ensure ready-to-use demo accounts exist (without overwriting existing users)
    const demoPassHash = await bcrypt.hash('demo1234', 10);
    const demoUsers = [
      { name: 'Priya Sharma (Diner)', email: 'diner@techfood.app', role: 'diner', phone: '+91 98400 10001' },
      { name: 'Spice Garden Kitchen', email: 'donor@techfood.app', role: 'donor', phone: '+91 98400 10002' },
      { name: 'Hope Meals Foundation', email: 'ngo@techfood.app', role: 'ngo', phone: '+91 98400 10003' },
      { name: 'TECHFOOD Admin', email: 'admin@techfood.app', role: 'admin', phone: '+91 98400 10000' },
    ];

    let demoDonorId = null;
    let demoNgoUserId = null;
    for (const u of demoUsers) {
      let existing = await client.query('SELECT id FROM users WHERE email = $1', [u.email]);
      let userId;
      if (existing.rows.length === 0) {
        const ins = await client.query(
          'INSERT INTO users (name, email, password_hash, role, phone) VALUES ($1,$2,$3,$4,$5) RETURNING id',
          [u.name, u.email, demoPassHash, u.role, u.phone]
        );
        userId = ins.rows[0].id;
      } else {
        userId = existing.rows[0].id;
      }

      if (u.role === 'donor') {
        const dRes = await client.query('SELECT id FROM donors WHERE user_id = $1', [userId]);
        if (dRes.rows.length === 0) {
          const insD = await client.query(
            `INSERT INTO donors (user_id, business_name, business_type, cuisine, description, address, latitude, longitude, phone, verified)
             VALUES ($1,'Spice Garden Kitchen','restaurant','South Indian','Neighborhood kitchen committed to zero food waste.','Sholinganallur, Chennai',12.9010,80.2279,$2,TRUE)
             RETURNING id`,
            [userId, u.phone]
          );
          demoDonorId = insD.rows[0].id;
        } else {
          demoDonorId = dRes.rows[0].id;
        }
      }

      if (u.role === 'ngo') {
        demoNgoUserId = userId;
        const nRes = await client.query('SELECT id FROM ngos WHERE user_id = $1', [userId]);
        if (nRes.rows.length === 0) {
          await client.query(
            `INSERT INTO ngos (user_id, org_name, registration_no, address, latitude, longitude, capacity_meals, verified, phone)
             VALUES ($1,'Hope Meals Foundation','TN-NGO-2026-441','Perungudi, Chennai',12.9580,80.2410,80,TRUE,$2)`,
            [userId, u.phone]
          );
        }
      }
    }

    // 8. Ensure there are always fresh active surplus food listings for demo/testing if none are currently active
    const activeListings = await client.query(
      "SELECT COUNT(*)::int AS c FROM food_listings WHERE status = 'listed' AND expiry_time > NOW() AND pickup_end > NOW()"
    );
    if (activeListings.rows[0].c < 2 && demoDonorId) {
      const now = Date.now();
      const sampleListings = [
        {
          title: 'Fresh Veg Biryani & Raita Packs',
          category: 'cooked',
          description: 'Prepared for lunch banquet, sealed in food-grade trays. Hygienic and warm.',
          is_veg: true,
          quantity: 35,
          unit: 'meals',
          expiry_time: new Date(now + 3 * 3600 * 1000),
          pickup_start: new Date(now),
          pickup_end: new Date(now + 2.5 * 3600 * 1000),
        },
        {
          title: 'Artisan Multigrain Bread & Croissants',
          category: 'bakery',
          description: 'Same-day baked loaves and butter croissants from evening counter.',
          is_veg: true,
          quantity: 24,
          unit: 'packs',
          expiry_time: new Date(now + 8 * 3600 * 1000),
          pickup_start: new Date(now),
          pickup_end: new Date(now + 6 * 3600 * 1000),
        },
        {
          title: 'Homestyle Sambar Rice & Curd Rice Trays',
          category: 'home_food',
          description: 'Wholesome freshly cooked home-style meals ready for immediate distribution.',
          is_veg: true,
          quantity: 50,
          unit: 'meals',
          expiry_time: new Date(now + 4.5 * 3600 * 1000),
          pickup_start: new Date(now),
          pickup_end: new Date(now + 3.5 * 3600 * 1000),
        },
      ];

      for (const item of sampleListings) {
        await client.query(
          `INSERT INTO food_listings (donor_id, title, category, description, is_veg, quantity, unit, prepared_at, expiry_time, pickup_start, pickup_end, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),$8,$9,$10,'listed')`,
          [demoDonorId, item.title, item.category, item.description, item.is_veg, item.quantity, item.unit, item.expiry_time, item.pickup_start, item.pickup_end]
        );
      }

      if (demoNgoUserId) {
        const notifCheck = await client.query('SELECT COUNT(*)::int AS c FROM notifications WHERE user_id = $1', [demoNgoUserId]);
        if (notifCheck.rows[0].c === 0) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, type)
             VALUES ($1, 'High-Priority Surplus Match Available', '35 meals of Fresh Veg Biryani & Raita Packs expire in 3 hours nearby. Claim soon!', 'urgent')`,
            [demoNgoUserId]
          );
        }
      }
    }

    await client.query('COMMIT');
    console.log('TECHFOOD database migration & seed check complete.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration error:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  runMigration()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { runMigration };

INSERT INTO restaurants (name, cuisine, address, latitude, longitude, rating) VALUES
('Spice Garden', 'South Indian', 'Sholinganallur, Chennai', 12.9010, 80.2279, 4.4),
('Pasta Corner', 'Italian', 'Navalur, Chennai', 12.8450, 80.2260, 4.1),
('Wok Express', 'Chinese', 'Thoraipakkam, Chennai', 12.9400, 80.2360, 4.0),
('Sweet Tooth', 'Desserts', 'Perungudi, Chennai', 12.9650, 80.2460, 4.6);

INSERT INTO dishes (restaurant_id, name, price, is_veg, tags, mood_tags) VALUES
(1, 'Masala Dosa', 120, TRUE, ARRAY['dosa','breakfast'], ARRAY['comfort','light']),
(1, 'Chicken Chettinad', 280, FALSE, ARRAY['curry','spicy'], ARRAY['spicy','hearty']),
(1, 'Curd Rice', 90, TRUE, ARRAY['rice'], ARRAY['comfort','light']),
(2, 'Penne Arrabbiata', 320, TRUE, ARRAY['pasta'], ARRAY['spicy','comfort']),
(2, 'Margherita Pizza', 350, TRUE, ARRAY['pizza'], ARRAY['comfort','celebration']),
(3, 'Veg Hakka Noodles', 190, TRUE, ARRAY['noodles'], ARRAY['hearty','quick']),
(3, 'Schezwan Fried Rice', 210, TRUE, ARRAY['rice','spicy'], ARRAY['spicy','hearty']),
(4, 'Chocolate Brownie', 150, TRUE, ARRAY['dessert'], ARRAY['sweet','comfort']),
(4, 'Fruit Salad', 130, TRUE, ARRAY['dessert','healthy'], ARRAY['light','sweet']);
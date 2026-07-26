INSERT INTO trainers (id, name, phone, specialty, capacity) VALUES
  ('trainer_maya', 'Maya Kusuma', '+62 812 5511 3300', 'Strength & mobility', 8),
  ('trainer_bima', 'Bima Pratama', '+62 813 6622 4411', 'Football & conditioning', 8),
  ('trainer_sari', 'Sari Anindya', '+62 878 7733 5522', 'Swimming & endurance', 7)
ON CONFLICT (id) DO NOTHING;

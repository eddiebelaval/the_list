insert into categories (scope, name) values
  ('production', 'Stop Scrolling'),
  ('production', 'BelaCruz'),
  ('production', 'Resonance 88'),
  ('production', 'The Astrologers Ephemeris'),
  ('production', 'Id8Labs'),
  ('production', 'Wealth Codes'),
  ('preview', 'Stop Scrolling'),
  ('preview', 'BelaCruz'),
  ('preview', 'Resonance 88'),
  ('preview', 'The Astrologers Ephemeris'),
  ('preview', 'Id8Labs'),
  ('preview', 'Wealth Codes')
on conflict do nothing;

-- Phase 6a: panda outfits (head, face, neck). The six Gem-priced ones go into the server price list
-- so buy_item can sell them; the Bamboo-priced ones are bought on the phone like other Bamboo items.
-- Prices must match src/features/shop/catalog.ts (a Jest test compares them).

alter table public.shop_gem_items drop constraint shop_gem_items_kind_check;
alter table public.shop_gem_items add constraint shop_gem_items_kind_check
  check (kind in ('banner', 'frame', 'theme', 'head', 'face', 'neck'));

insert into public.shop_gem_items (id, kind, gems) values
  ('head_wizard', 'head', 40),
  ('head_crown', 'head', 50),
  ('face_star', 'face', 30),
  ('face_heart', 'face', 30),
  ('neck_bandana', 'neck', 25),
  ('neck_medal', 'neck', 40);

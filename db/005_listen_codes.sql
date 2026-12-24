-- A printed QR code opens one story, and nothing else of the family.
alter table stories add column listen_code text not null unique default replace(gen_random_uuid()::text, '-', '');

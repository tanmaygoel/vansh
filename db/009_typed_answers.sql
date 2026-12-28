-- An answer can be typed by someone who cannot talk just now. It is a clip with no recording.
alter table clips alter column storage_path drop not null;

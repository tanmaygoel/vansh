-- Families started without the passcode. Each can call Sarvam only this many more times. Null means no limit.
alter table families add column uses_left int check (uses_left >= 0);

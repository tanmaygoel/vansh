-- 24 calls ended a trial after two or three answers, because every pause makes a new piece. Trials already started get the new limit too.
update families set uses_left = uses_left + 76 where uses_left is not null;

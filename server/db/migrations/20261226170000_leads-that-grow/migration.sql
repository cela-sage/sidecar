CREATE TEMP TABLE `plants` (`was` text NOT NULL, `plant` text NOT NULL);
--> statement-breakpoint
INSERT INTO `plants` (`was`, `plant`) VALUES
  ('clipboard', 'grapes'),
  ('megaphone', 'tulip'),
  ('hard-hat', 'cactus'),
  ('plug', 'tree'),
  ('parcel', 'mushroom'),
  ('lens', 'acorn'),
  ('bars', 'corn'),
  ('tag', 'sunflower'),
  ('headset', 'radish'),
  ('money-bag', 'pumpkin'),
  ('scales', 'fir'),
  ('beret', 'pear'),
  ('chip', 'onion'),
  ('padlock', 'artichoke'),
  ('cap', 'blueberry'),
  ('briefcase', 'clover'),
  ('piggy-bank', 'chestnut'),
  ('heart', 'strawberry'),
  ('house', 'houseplant'),
  ('suitcase', 'pineapple'),
  ('pencil', 'carrot');
--> statement-breakpoint
UPDATE `documents`
SET `value` = json_set(`value`, '$.worn', json((
  SELECT json_object('id', `plant`, 'object', `plant`, 'wear', `plant`)
  FROM `plants`
  WHERE `was` = json_extract(`documents`.`value`, '$.worn.wear')
)))
WHERE `kind` = 'look' AND json_extract(`value`, '$.worn.wear') IN (SELECT `was` FROM `plants`);
--> statement-breakpoint
UPDATE `documents`
SET `value` = json_set(`value`, '$.before', json((
  SELECT json_object('id', `plant`, 'object', `plant`, 'wear', `plant`)
  FROM `plants`
  WHERE `was` = json_extract(`documents`.`value`, '$.before.wear')
)))
WHERE `kind` = 'look' AND json_extract(`value`, '$.before.wear') IN (SELECT `was` FROM `plants`);
--> statement-breakpoint
UPDATE `documents`
SET `value` = json_remove(json_set(`value`, '$.before', json_extract(`value`, '$.worn'), '$.drawn', json('[]')), '$.worn')
WHERE `kind` = 'look' AND json_extract(`value`, '$.worn.wear') LIKE '<%';
--> statement-breakpoint
DROP TABLE `plants`;

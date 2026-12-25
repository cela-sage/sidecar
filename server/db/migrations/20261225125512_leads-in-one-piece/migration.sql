CREATE TEMP TABLE `renamed` (`was` text NOT NULL, `id` text NOT NULL, `object` text NOT NULL);
--> statement-breakpoint
INSERT INTO `renamed` (`was`, `id`, `object`) VALUES
  ('wrench', 'hard-hat', 'hard hat'),
  ('palette', 'beret', 'beret'),
  ('coin', 'money-bag', 'money bag'),
  ('quill', 'pencil', 'pencil');
--> statement-breakpoint
UPDATE `documents`
SET `value` = json_set(`value`, '$.worn', json((
  SELECT json_object('id', `id`, 'object', `object`, 'wear', `id`)
  FROM `renamed`
  WHERE `was` = json_extract(`documents`.`value`, '$.worn.wear')
)))
WHERE `kind` = 'look' AND json_extract(`value`, '$.worn.wear') IN (SELECT `was` FROM `renamed`);
--> statement-breakpoint
UPDATE `documents`
SET `value` = json_set(`value`, '$.before', json((
  SELECT json_object('id', `id`, 'object', `object`, 'wear', `id`)
  FROM `renamed`
  WHERE `was` = json_extract(`documents`.`value`, '$.before.wear')
)))
WHERE `kind` = 'look' AND json_extract(`value`, '$.before.wear') IN (SELECT `was` FROM `renamed`);
--> statement-breakpoint
UPDATE `documents`
SET `value` = json_remove(json_set(`value`, '$.before', json_extract(`value`, '$.worn')), '$.worn')
WHERE `kind` = 'look' AND json_extract(`value`, '$.worn.wear') LIKE '<%';
--> statement-breakpoint
DROP TABLE `renamed`;

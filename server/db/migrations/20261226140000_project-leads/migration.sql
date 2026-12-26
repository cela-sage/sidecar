CREATE TEMP TABLE `leads` (`key` text PRIMARY KEY);
--> statement-breakpoint
WITH RECURSIVE `held` (`key`) AS (
  SELECT `key` FROM `documents`
  WHERE `kind` = 'seat' AND json_extract(`value`, '$.role') = 'EA' AND json_extract(`value`, '$.project') IS NOT NULL
  UNION
  SELECT json_extract(`entries`.`body`, '$.to')
  FROM `entries` JOIN `held` ON json_extract(`entries`.`body`, '$.from') = `held`.`key`
  WHERE `entries`.`stream` = 'moves'
)
INSERT INTO `leads` SELECT `key` FROM `held`;
--> statement-breakpoint
DELETE FROM `documents` WHERE `kind` = 'face' AND `key` IN (SELECT `key` FROM `leads`);
--> statement-breakpoint
UPDATE `documents`
SET `value` = json_set(`value`, '$.role', 'PL', '$.agent', 'project-lead')
WHERE `kind` = 'seat' AND `key` IN (SELECT `key` FROM `leads`);
--> statement-breakpoint
UPDATE `entries`
SET `body` = json_set(`body`, '$.role', 'PL')
WHERE `stream` LIKE 'channel:%' AND json_extract(`body`, '$.kind') = 'join' AND json_extract(`body`, '$.role') = 'EA';
--> statement-breakpoint
DROP TABLE `leads`;

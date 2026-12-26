UPDATE `documents`
SET `value` = json_remove(`value`, '$.role', '$.agent', '$.domain', '$.team', '$.ticket')
WHERE `kind` = 'seat' AND json_extract(`value`, '$.role') = 'SL';
--> statement-breakpoint
DELETE FROM `entries`
WHERE `stream` LIKE 'channel:%' AND json_extract(`body`, '$.role') = 'SL';
--> statement-breakpoint
UPDATE `entries`
SET `body` = json_remove(`body`, '$.role')
WHERE `stream` LIKE 'history:%' AND json_extract(`body`, '$.role') = 'SL';
--> statement-breakpoint
UPDATE `entries`
SET `body` = json_set(`body`, '$.who', 'UNSEATED')
WHERE (`stream` LIKE 'history:%' OR `stream` LIKE 'ticket-receipts:%') AND json_extract(`body`, '$.who') = 'SL';

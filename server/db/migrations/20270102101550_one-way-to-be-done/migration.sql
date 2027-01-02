UPDATE `entries`
SET `body` = json_set(`body`, '$.move.was', 'finished')
WHERE `stream` LIKE 'history:%' AND json_extract(`body`, '$.move.was') = 'review';
--> statement-breakpoint
UPDATE `entries`
SET `body` = json_set(`body`, '$.move.now', 'finished')
WHERE `stream` LIKE 'history:%' AND json_extract(`body`, '$.move.now') = 'review';
--> statement-breakpoint
DELETE FROM `documents` WHERE `kind` = 'ticket-worktree';

UPDATE `entries` SET `body` = json_set(`body`, '$.move.was', 'backlog') WHERE json_valid(`body`) AND json_extract(`body`, '$.move.was') IN ('assigned', 'assessed');
--> statement-breakpoint
UPDATE `entries` SET `body` = json_set(`body`, '$.move.now', 'backlog') WHERE json_valid(`body`) AND json_extract(`body`, '$.move.now') IN ('assigned', 'assessed');
--> statement-breakpoint
UPDATE `events` SET `data` = json_set(`data`, '$.state', 'backlog') WHERE `topic` = 'task.changed' AND json_valid(`data`) AND json_extract(`data`, '$.state') IN ('assigned', 'assessed');

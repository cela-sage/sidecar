UPDATE `entries`
SET `body` = json_remove(json_set(
  `body`,
  '$.mentions.user', json('true'),
  '$.text', replace(replace(replace(json_extract(`body`, '$.text'), '@boss', '@user'), '@Boss', '@user'), '@BOSS', '@user')
), '$.mentions.boss')
WHERE `stream` LIKE 'channel:%' AND json_extract(`body`, '$.mentions.boss') = 1;
--> statement-breakpoint
UPDATE `asks`
SET `body` = json_set(
  `body`,
  '$.detail.text', replace(replace(replace(json_extract(`body`, '$.detail.text'), '@boss', '@user'), '@Boss', '@user'), '@BOSS', '@user')
)
WHERE `kind` = 'mention' AND json_extract(`body`, '$.detail.text') LIKE '%@boss%';

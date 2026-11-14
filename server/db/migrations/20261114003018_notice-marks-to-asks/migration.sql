CREATE TEMP TABLE `marks` AS
SELECT
  `key` AS `id`,
  substr(`key`, 1, instr(`key`, ':') - 1) AS `prefix`,
  substr(`key`, instr(`key`, ':') + 1) AS `rest`,
  CASE `kind` WHEN 'notice.done' THEN 'done' ELSE 'read' END AS `how`,
  strftime('%Y-%m-%dT%H:%M:%fZ', `at` / 1000.0, 'unixepoch') AS `stamp`,
  `at` AS `ms`,
  CASE `kind` WHEN 'notice.done' THEN json_extract(`value`, '$.who') ELSE '' END AS `who`,
  CASE `kind` WHEN 'notice.done' THEN json_extract(`value`, '$.where') ELSE '' END AS `place`,
  CASE `kind` WHEN 'notice.done' THEN json_extract(`value`, '$.what') ELSE '' END AS `what`
FROM `documents`
WHERE `kind` IN ('notice.done', 'notice.read') AND instr(`key`, ':') > 0;
--> statement-breakpoint
CREATE TEMP TABLE `shaped` AS
SELECT
  `id`, `how`, `stamp`, `ms`, `who`, `what`,
  CASE `prefix`
    WHEN 'raise' THEN 'mention'
    WHEN 'ask' THEN 'escalation'
    WHEN 'finished' THEN 'finished'
    WHEN 'prompt' THEN 'prompt'
    WHEN 'claude' THEN 'update'
  END AS `kind`,
  CASE
    WHEN `prefix` IN ('ask', 'finished') THEN substr(`rest`, 1, instr(`rest`, ':') - 1)
    WHEN `prefix` = 'raise' AND substr(`place`, 1, 1) = '#' THEN substr(`place`, 2)
    ELSE ''
  END AS `slug`,
  `rest` AS `source`,
  CASE WHEN instr(`rest`, ':') > 0 THEN substr(`rest`, 1, instr(`rest`, ':') - 1) ELSE `rest` END AS `head`,
  CASE WHEN instr(`rest`, ':') > 0 THEN substr(`rest`, instr(`rest`, ':') + 1) ELSE '' END AS `tail`
FROM `marks`
WHERE `prefix` IN ('raise', 'ask', 'finished', 'prompt', 'claude');
--> statement-breakpoint
INSERT OR IGNORE INTO `asks` (`id`, `kind`, `slug`, `state`, `at`, `closed`, `body`)
SELECT
  `id`,
  `kind`,
  NULLIF(`slug`, ''),
  'answered',
  `stamp`,
  `stamp`,
  json_object(
    'id', `id`,
    'kind', `kind`,
    'from', `who`,
    'slug', `slug`,
    'source', `source`,
    'what', `what`,
    'detail', CASE `kind`
      WHEN 'mention' THEN json_object('slug', `slug`, 'title', '', 'post', `source`, 'from', `who`, 'text', `what`, 'at', `stamp`)
      WHEN 'escalation' THEN json_object('slug', `slug`, 'title', '', 'thread', `tail`, 'kind', 'escalation', 'question', `what`, 'options', json('[]'), 'at', `stamp`)
      WHEN 'finished' THEN json_object('slug', `slug`, 'title', `what`, 'at', `tail`)
      WHEN 'prompt' THEN json_object('key', `head`)
      ELSE json_object('from', '', 'to', `source`, 'at', `ms`)
    END,
    'state', 'answered',
    'at', `stamp`,
    'outcome', json_object('how', `how`, 'at', `stamp`)
  )
FROM `shaped`
ORDER BY `how`;
--> statement-breakpoint
DROP TABLE `marks`;
--> statement-breakpoint
DROP TABLE `shaped`;
--> statement-breakpoint
DELETE FROM `documents` WHERE `kind` IN ('notice.done', 'notice.read');

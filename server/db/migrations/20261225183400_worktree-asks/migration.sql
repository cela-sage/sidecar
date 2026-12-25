INSERT INTO `documents` (`kind`, `key`, `at`, `value`)
SELECT 'worktree-ask', `key`, `at`, json_patch('{}', json_object(
  'id', lower(hex(randomblob(3))),
  'path', json_extract(`value`, '$.path'),
  'base', json_extract(`value`, '$.base'),
  'branch', json_extract(`value`, '$.branch'),
  'at', json_extract(`value`, '$.askedAt'),
  'files', json('[]')
))
FROM `documents`
WHERE `kind` = 'worktree' AND json_extract(`value`, '$.askedAt') IS NOT NULL;
--> statement-breakpoint
UPDATE `documents`
SET `value` = json_remove(`value`, '$.askedAt')
WHERE `kind` = 'worktree';

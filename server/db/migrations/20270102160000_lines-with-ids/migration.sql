UPDATE `documents`
SET `value` = json_set(`value`, '$.memory', json((
  SELECT json_group_array(json(json_set(`line`.`value`, '$.id', lower(hex(randomblob(6))))))
  FROM json_each(`documents`.`value`, '$.memory') AS `line`
)))
WHERE `kind` = 'person' AND json_array_length(`value`, '$.memory') > 0;

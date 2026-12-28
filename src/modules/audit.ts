import type { Sql } from '@/lib/db'

export const audit = (db: Sql, actorId: number | null, action: string, entity: string, entityId: number | null, data: Record<string, string | number | boolean | null> = {}) =>
  db`INSERT INTO audit_log (actor_id, action, entity, entity_id, data)
     VALUES (${actorId}, ${action}, ${entity}, ${entityId}, ${db.json(data)})`

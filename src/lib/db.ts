import postgres from 'postgres'

type Db = postgres.Sql<{ bigint: number }>

function connect(): Db {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  return postgres(url, {
    max: Number(process.env.DB_POOL ?? 10),
    onnotice: () => {},
    types: {
      // الأرقام عندنا (ids وقروش) أصغر بكتير من 2^53
      bigint: { to: 20, from: [20], parse: Number, serialize: String },
      // التاريخ من غير وقت بيفضل نص YYYY-MM-DD عشان المنطقة الزمنية ماتغيرش اليوم
      date: { to: 1082, from: [1082], parse: (v: string) => v, serialize: (v: string) => v },
    },
  }) as unknown as Db
}

const store = globalThis as unknown as { __db?: Db }
let instance: Db | undefined

/** الاتصال بيتفتح مع أول استعلام، مش وقت الـ build. */
function db(): Db {
  if (store.__db) return store.__db
  instance = connect()
  store.__db = instance
  return instance
}

export const sql = new Proxy(function () {} as unknown as Db, {
  apply: (_t, _this, args) => (db() as unknown as (...a: unknown[]) => unknown)(...args),
  get: (_t, prop) => Reflect.get(db(), prop),
})

export type Tx = postgres.TransactionSql<{ bigint: number }>
export type Sql = Db | Tx

export function tx<T>(fn: (t: Tx) => Promise<T>): Promise<T> {
  return sql.begin(fn) as Promise<T>
}

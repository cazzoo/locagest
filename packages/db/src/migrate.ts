import { initDb } from './client.ts'

async function main(): Promise<void> {
  const db = initDb()
  console.log('Database initialized successfully')

  const { migrate } = await import('drizzle-orm/libsql/migrator')
  migrate(db, { migrationsFolder: './drizzle' })
  console.log('Migrations applied')
}

main().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})

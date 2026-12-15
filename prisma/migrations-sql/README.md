Versioned SQL migrations, applied automatically at startup (in filename order) to databases that already exist.

Workflow when you change prisma/schema.prisma:
1. Create the SQL that turns the OLD schema into the NEW one, e.g.
   npx prisma migrate diff --from-schema-datamodel <old-schema.prisma> --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations-sql/002_add_something.sql
   (use the next number; the old schema is `git show <last-release-tag>:prisma/schema.prisma`)
2. Re-generate the baseline for brand-new installs: scripts/build-installer.ps1 does this automatically (prisma/init.sql).
3. Commit both. Never edit or rename a migration after it has been released.

import path from "node:path";

// Load Next-style local env files before importing the DB layer (tsx does not load them).
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.resolve(process.cwd(), file));
  } catch {
    // file not present — ignore
  }
}

async function main() {
  const { connectDB } = await import("@/lib/db");
  const { seedDatabase } = await import("@/lib/seed");
  const mongoose = (await import("mongoose")).default;

  console.log("Connecting to database…");
  await connectDB();
  await seedDatabase();
  const db = mongoose.connection.db;
  if (db) {
    const collections = await db.listCollections().toArray();
    console.log(`Database ready with ${collections.length} collections:`);
    for (const c of collections) {
      const count = await db.collection(c.name).countDocuments();
      console.log(`  • ${c.name}: ${count} documents`);
    }
  }
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});

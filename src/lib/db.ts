import mongoose from "mongoose";

const MONGO_URI = process.env.MONGODB_URI?.trim();

type MemoryServer = { getUri: (dbName?: string) => string; stop: () => Promise<boolean> };

type DbState = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  memory: MemoryServer | null;
  seedPromise: Promise<void> | null;
};

const globalForDb = globalThis as unknown as { __caresyncDb?: DbState };
const state: DbState = (globalForDb.__caresyncDb ??= {
  conn: null,
  promise: null,
  memory: null,
  seedPromise: null,
});

mongoose.set("strictQuery", true);

async function resolveUri(): Promise<string> {
  if (MONGO_URI) return MONGO_URI;

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_IN_MEMORY_DB !== "true") {
    throw new Error(
      "MONGODB_URI is not configured. Add your MongoDB Atlas connection string to the environment."
    );
  }

  if (!state.memory) {
    // Zero-setup local development: run a real MongoDB in memory when no URI is provided.
    // Pin a stable binary version (override with MONGOMS_VERSION / MONGOMS_SYSTEM_BINARY).
    const env = process.env as Record<string, string | undefined>;
    const systemBinary = env.MONGOMS_SYSTEM_BINARY?.trim().replace(/^"|"$/g, "");
    if (systemBinary) {
      env.MONGOMS_SYSTEM_BINARY = systemBinary;
      // Keep MONGOMS_VERSION in sync with the binary (e.g. 7.0.24) to avoid a spurious
      // "possible version conflict" warning from mongodb-memory-server.
    } else {
      env["MONGOMS_VERSION"] ||= "7.0.24";
    }
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    state.memory = await MongoMemoryServer.create({
      instance: { dbName: "caresync" },
      binary: systemBinary
        ? { systemBinary }
        : { version: process.env.MONGOMS_VERSION },
    });
    console.info("[caresync] Started in-memory MongoDB for local development.");
  }
  return state.memory.getUri("caresync");
}

export async function connectDB(): Promise<typeof mongoose> {
  if (state.conn) return state.conn;

  if (!state.promise) {
    state.promise = (async () => {
      const uri = await resolveUri();
      const conn = await mongoose.connect(uri, {
        dbName: process.env.MONGODB_DB || "caresync",
        serverSelectionTimeoutMS: 15000,
        maxPoolSize: 10,
      });
      state.conn = conn;

      if (process.env.AUTO_SEED !== "false") {
        const { seedDatabase } = await import("./seed");
        await seedDatabase();
      }
      return conn;
    })().catch((error) => {
      state.promise = null;
      throw error;
    });
  }

  return state.promise;
}

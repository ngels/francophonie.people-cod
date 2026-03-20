import "server-only";
import { MongoClient } from "mongodb";

const mongoUrl = process.env.MONGO_URL;

if (!mongoUrl) {
  throw new Error("Missing MONGO_URL environment variable.");
}

type GlobalWithMongo = typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

const globalWithMongo = globalThis as GlobalWithMongo;

const mongoClientPromise =
  globalWithMongo.mongoClientPromise ?? new MongoClient(mongoUrl).connect();

if (process.env.NODE_ENV !== "production") {
  globalWithMongo.mongoClientPromise = mongoClientPromise;
}

export async function getMongoClient() {
  return mongoClientPromise;
}

export async function getMongoDb() {
  const client = await getMongoClient();

  return client.db();
}

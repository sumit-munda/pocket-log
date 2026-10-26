import Dexie, { type EntityTable } from "dexie";
import type { Activity, JournalEntry } from "@pocket-log/shared";

class PocketLogDatabase extends Dexie {
  journalEntries!: EntityTable<JournalEntry, "id">;
  activities!: EntityTable<Activity, "id">;

  constructor() {
    super("PocketLogDatabase");

    this.version(2).stores({
      journalEntries: "id, createdAt, updatedAt",
      activities: "id, name, completedAt, createdAt",
    });
  }
}

export const db = new PocketLogDatabase();

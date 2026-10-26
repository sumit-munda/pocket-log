import type { Activity } from "@pocket-log/shared";
import { db } from "./database";

export type CreateActivityInput = Pick<
  Activity,
  "name" | "durationMinutes" | "completedAt"
>;

export type UpdateActivityInput = Partial<CreateActivityInput>;

export async function createActivity(
  input: CreateActivityInput,
): Promise<Activity> {
  const name = input.name.trim();

  if (!name) {
    throw new Error("Activity name cannot be empty.");
  }

  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes <= 0) {
    throw new Error("Activity duration must be a positive number.");
  }

  if (!Number.isFinite(Date.parse(input.completedAt))) {
    throw new Error("Activity completion date must be valid.");
  }

  const activity: Activity = {
    id: crypto.randomUUID(),
    name,
    durationMinutes: input.durationMinutes,
    completedAt: input.completedAt,
    createdAt: new Date().toISOString(),
  };

  await db.activities.add(activity);
  return activity;
}

export async function getActivities(): Promise<Activity[]> {
  return db.activities.orderBy("completedAt").reverse().toArray();
}

export async function getActivityById(
  id: string,
): Promise<Activity | undefined> {
  return db.activities.get(id);
}

export async function updateActivity(
  id: string,
  changes: UpdateActivityInput,
): Promise<Activity> {
  const existingActivity = await db.activities.get(id);

  if (!existingActivity) {
    throw new Error(`Activity not found: ${id}`);
  }

  const updatedActivity: Activity = {
    ...existingActivity,
    ...changes,
    name: changes.name?.trim() ?? existingActivity.name,
  };

  if (!updatedActivity.name) {
    throw new Error("Activity name cannot be empty.");
  }

  if (
    !Number.isFinite(updatedActivity.durationMinutes) ||
    updatedActivity.durationMinutes <= 0
  ) {
    throw new Error("Activity duration must be a positive number.");
  }

  if (!Number.isFinite(Date.parse(updatedActivity.completedAt))) {
    throw new Error("Activity completion date must be valid.");
  }

  await db.activities.put(updatedActivity);

  return updatedActivity;
}

export async function deleteActivity(id: string) {
  await db.activities.delete(id);
}

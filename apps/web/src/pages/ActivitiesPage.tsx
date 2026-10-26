import type { Activity } from "@pocket-log/shared";
import { useEffect, useState } from "react";
import {
  createActivity,
  deleteActivity,
  getActivities,
  updateActivity,
} from "../lib/storage/activity-storage";

function formatDateTime(dateString: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(dateString));
}

const ActivitiesPage = () => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [sortBy, setSortBy] = useState<
    "newest" | "oldest" | "name" | "created"
  >("newest");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("30");
  const [completedAt, setCompletedAt] = useState(
    new Date().toISOString().slice(0, 16),
  );
  const [isSaving, setIsSaving] = useState(false);

  const filteredActivities = activities
    .filter((activity) => {
      const matchesSearch = activity.name
        .toLocaleLowerCase()
        .includes(searchTerm.trim().toLowerCase());

      const activityDate = activity.completedAt.slice(0, 10);

      const matchesStartDate = !startDate || activityDate >= startDate;
      const matchesEndDate = !endDate || activityDate <= endDate;

      return matchesSearch && matchesStartDate && matchesEndDate;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "newest":
          return (
            new Date(b.completedAt).getTime() -
            new Date(a.completedAt).getTime()
          );

        case "oldest":
          return (
            new Date(a.completedAt).getTime() -
            new Date(b.completedAt).getTime()
          );

        case "name":
          return a.name.localeCompare(b.name, undefined, {
            sensitivity: "base",
          });

        case "created":
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );

        default:
          return 0;
      }
    });

  const totalActivities = filteredActivities.length;

  const totalMinutes = filteredActivities.reduce(
    (total, activity) => total + activity.durationMinutes,
    0,
  );

  const averageMinutes =
    totalActivities > 0 ? totalMinutes / totalActivities : 0;

  useEffect(() => {
    let isActive = true;

    async function loadActivities() {
      try {
        const entries = await getActivities();

        if (isActive) {
          setActivities(entries);
        }
      } catch {
        if (isActive) {
          setError("Unable to load activities. Please try again.");
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadActivities();

    return () => {
      isActive = false;
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setName("");
    setDuration("30");
    setCompletedAt(new Date().toISOString().slice(0, 16));
    setError(null);
  }

  function handleEdit(activity: Activity) {
    setEditingId(activity.id);
    setName(activity.name);
    setDuration(String(activity.durationMinutes));
    setCompletedAt(activity.completedAt.slice(0, 16));
    setError(null);
    setSuccess(null);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const durationMinutes = Number(duration);
    const completedDate = new Date(completedAt);

    if (!trimmedName) {
      setError("Please enter an activity name.");
      return;
    }

    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
      setError("Duration must be greater than zero.");
      return;
    }

    if (!completedAt || Number.isNaN(completedDate.getTime())) {
      setError("Please enter a valid completion date and time.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      if (editingId) {
        const updatedActivity = await updateActivity(editingId, {
          name: trimmedName,
          durationMinutes,
          completedAt: completedDate.toISOString(),
        });

        setActivities((current) =>
          current.map((activity) =>
            activity.id === editingId ? updatedActivity : activity,
          ),
        );

        setSuccess("Activity updated successfully.");
      } else {
        const newActivity = await createActivity({
          name: trimmedName,
          durationMinutes,
          completedAt: completedDate.toISOString(),
        });

        setActivities((current) => [newActivity, ...current]);
        setSuccess("Activity added successfully.");
      }

      resetForm();
    } catch {
      setError("Unable to save the activity. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(activity: Activity) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${activity.name}"? This action cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      await deleteActivity(activity.id);

      setActivities((current) =>
        current.filter((item) => item.id !== activity.id),
      );

      if (editingId === activity.id) {
        resetForm();
      }

      setSuccess(`"${activity.name}" was deleted successfully.`);
    } catch {
      setError("Unable to delete the activity. Please try again.");
    }
  }

  return (
    <div className="dashboard activities-page">
      <section className="welcome-section">
        <div>
          <p className="eyebrow">YOUR ROUTINES</p>
          <h1>Activities</h1>
          <p className="welcome-description">
            Keep track of the things you do and the time you spend doing them.
          </p>
        </div>
      </section>

      <section
        className="content-panel activity-editor"
        aria-labelledby="activity-form-title"
      >
        <div className="section-heading">
          <div>
            <p className="eyebrow">MAKE IT COUNT</p>
            <h2 id="activity-form-title">
              {editingId ? "Edit activity" : "Log an activity"}
            </h2>
          </div>
        </div>

        <div className="activity-statistics">
          <div className="activity-stat-card">
            <h3>Total Activities</h3>
            <p>{activities.length}</p>
          </div>

          <div className="activity-stat-card">
            <h3>Total Time Spent</h3>
            <p>
              {Math.floor(totalMinutes / 60)} hr {totalMinutes % 60} min
            </p>
          </div>

          <div className="activity-stat-card">
            <h3>Average Activity Duration</h3>
            <p>{averageMinutes.toFixed(1)} minutes</p>
          </div>
        </div>

        <form onSubmit={(event) => void handleSave(event)}>
          <div className="journal-form-field">
            <label htmlFor="activity-name">Activity name</label>

            <input
              id="activity-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Morning walk"
              maxLength={200}
              required
            />
          </div>

          <div className="journal-form-field">
            <label htmlFor="activity-duration">Duration (minutes)</label>

            <input
              id="activity-duration"
              type="number"
              min="1"
              step="1"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              required
            />
          </div>

          <div className="journal-form-field">
            <label htmlFor="activity-completed-at">Completed at</label>
            <input
              id="activity-completed-at"
              type="datetime-local"
              value={completedAt}
              onChange={(event) => setCompletedAt(event.target.value)}
            />
          </div>

          {error && <p role="alert">{error}</p>}

          {success && <p role="status">{success}</p>}

          <div className="journal-form-actions">
            {editingId && (
              <button type="button" onClick={resetForm} disabled={isSaving}>
                Cancel edit
              </button>
            )}

            <button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving..."
                : editingId
                  ? "Update activity"
                  : "Add activity"}
            </button>
          </div>
        </form>
      </section>

      <div className="content-panel" aria-labelledby="activity-list-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR RECORDS</p>
            <h2 id="activity-list-title">All activities</h2>
          </div>

          <span>{filteredActivities.length}</span>
        </div>

        <div className="journal-form-field activity-search">
          <label htmlFor="activity-search">Search activities</label>

          <input
            id="activity-search"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by activity name..."
          />
        </div>

        <div className="journal-form-field activity-sort">
          <label htmlFor="activity-sort">Sort activities by</label>

          <select
            id="activity-sort"
            value={sortBy}
            onChange={(event) =>
              setSortBy(
                event.target.value as "newest" | "oldest" | "name" | "created",
              )
            }
          >
            <option value="newest">Newest completed first</option>
            <option value="oldest">Oldest completed first</option>
            <option value="name">Activity name A-Z</option>
            <option value="created">Recently created first</option>
          </select>
        </div>

        <div className="activity-date-filters">
          <div className="journal-form-field">
            <label htmlFor="activity-start-date">Form date</label>

            <input
              id="activity-start-date"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </div>

          <div className="journal-form-field">
            <label htmlFor="activity-end-date">To date</label>

            <input
              id="activity-end-date"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </div>
        </div>

        <div className="journal-form-actions">
          <button
            type="button"
            onClick={() => {
              setStartDate("");
              setEndDate("");
            }}
            disabled={!startDate && !endDate}
          >
            Clear dates
          </button>
        </div>

        <div className="activity-list">
          {isLoading ? (
            <p className="empty-state" role="status">
              Loading activities...
            </p>
          ) : activities.length === 0 ? (
            <div className="journal-empty-state">
              <span className="empty-state-icon" aria-hidden="true">
                ◷
              </span>
              <h3>No activities yet</h3>
              <p>
                Add your first activity above. It will appear here after you
                save it.
              </p>
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="journal-empty-state">
              <span className="empty-state-icon" aria-hidden="true">
                {" "}
                🔎
              </span>
              <h3>No matching activities</h3>
              <p>
                Try another activity name or clear your search to see all
                activities.
              </p>
            </div>
          ) : (
            filteredActivities.map((activity) => (
              <article className="activity-item " key={activity.id}>
                <div className="activity-icon" aria-hidden="true">
                  📌
                </div>

                <div className="activity-details">
                  <h3>{activity.name}</h3>
                  <span>{formatDateTime(activity.completedAt)}</span>
                </div>

                <strong className="activity-duration">
                  {activity.durationMinutes}{" "}
                  {activity.durationMinutes === 1 ? "minute" : "minutes"}
                </strong>

                <button
                  type="button"
                  className="entry-edit-button"
                  onClick={() => handleEdit(activity)}
                  aria-label={`Edit activity: ${activity.name}`}
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="entry-delete-button"
                  onClick={() => void handleDelete(activity)}
                  aria-label={`Delete activity: ${activity.name}`}
                >
                  Delete
                </button>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default ActivitiesPage;

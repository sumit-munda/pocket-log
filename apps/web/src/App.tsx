import { useEffect, useState } from "react";
import "./App.css";
import type { Activity, JournalEntry } from "@pocket-log/shared";
import {
  createJournalEntry,
  deleteJournalEntry,
  getJournalEntries,
  updateJournalEntry,
} from "./lib/storage/journal-storage";
import { getActivities } from "./lib/storage/activity-storage";
import ActivitiesPage from "./pages/ActivitiesPage";

type JournalSortOption = "newest" | "oldest" | "title" | "updated";

function isToday(dateString: string): boolean {
  const date = new Date(dateString);
  const today = new Date();

  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function formatJournalDate(dateString: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(dateString));
}

function formatJournalTime(dateString: string): string {
  return new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(dateString));
}

function getJournalPreview(content: string, maxLength = 180): string {
  const normalizedContent = content.trim();

  if (normalizedContent.length <= maxLength) {
    return normalizedContent;
  }

  return `${normalizedContent.slice(0, maxLength).trimEnd()}...`;
}

const App = () => {
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);

  const [activityEntries, setActivityEntries] = useState<Activity[]>([]);
  const [isLoadingActivities, setIsLoadingActivities] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [sortOption, setSortOption] = useState<JournalSortOption>("newest");

  const [isLoadingEntries, setIsLoadingEntries] = useState(true);

  const [journalError, setJournalError] = useState<string | null>(null);

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState("overview");

  const todayEntryCount = journalEntries.filter((entry) =>
    isToday(entry.createdAt),
  ).length;

  const todayActivities = activityEntries.filter((activity) => {
    isToday(activity.completedAt);
  });

  const todayActivityCount = todayActivities.length;

  const todayActivityDuration = todayActivities.reduce(
    (total, activity) => total + activity.durationMinutes,
    0,
  );

  const formattedActivityDuration =
    todayActivityDuration >= 60
      ? `${Math.floor(todayActivityDuration / 60)}h ${todayActivityDuration % 60}m`
      : `${todayActivityDuration}m`;

  useEffect(() => {
    let isActive = true;

    async function loadJournalEntries() {
      try {
        const entries = await getJournalEntries();

        if (isActive) {
          setJournalEntries(entries);
        }
      } catch {
        if (isActive) {
          setJournalError("Unable to load your journal entries.");
        }
      } finally {
        if (isActive) {
          setIsLoadingEntries(false);
        }
      }
    }

    void loadJournalEntries();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    let isActive = true;

    async function loadActivities() {
      try {
        const entries = await getActivities();

        if (isActive) {
          setActivityEntries(entries);
        }
      } catch {
        if (isActive) {
          setActivityError("Unable to load your activities.");
        }
      } finally {
        if (isActive) {
          setIsLoadingActivities(false);
        }
      }
    }

    void loadActivities();

    return () => {
      isActive = false;
    };
  }, []);

  const today = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  function handleNewJournalEntry() {
    setEditingEntryId(null);
    setTitle("");
    setContent("");
    setSaveError(null);
    setSaveSuccess(null);
    setIsEditorOpen(true);
  }

  function handleEditJournalEntry(entry: JournalEntry) {
    setEditingEntryId(entry.id);
    setTitle(entry.title);
    setContent(entry.content);
    setSaveError(null);
    setSaveSuccess(null);
    setIsEditorOpen(true);
  }

  async function handleDeleteJournalEntry(entry: JournalEntry) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${entry.title}"? This action cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setDeletingEntryId(entry.id);
    setDeleteError(null);
    setDeleteSuccess(null);

    try {
      await deleteJournalEntry(entry.id);

      setJournalEntries((entries) =>
        entries.filter((existingEntry) => existingEntry.id !== entry.id),
      );

      setDeleteSuccess(`"${entry.title}" was deleted successfully.`);
    } catch {
      setDeleteError("Unable to delete your journal entry. Please try again.");
    } finally {
      setDeletingEntryId(null);
    }
  }

  async function handleSaveJournalEntry(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    if (!trimmedTitle || !trimmedContent) {
      setSaveError("Please enter both a title and your thoughts.");
      setSaveSuccess(null);
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      if (editingEntryId) {
        const updatedEntry = await updateJournalEntry(editingEntryId, {
          title: trimmedTitle,
          content: trimmedContent,
        });

        setJournalEntries((entries) =>
          entries.map((entry) =>
            entry.id === editingEntryId ? updatedEntry : entry,
          ),
        );
      } else {
        const newEntry = await createJournalEntry({
          title: trimmedTitle,
          content: trimmedContent,
        });

        setJournalEntries((entries) => [newEntry, ...entries]);
      }

      setTitle("");
      setContent("");
      setEditingEntryId(null);
      setIsEditorOpen(false);

      setSaveSuccess(
        editingEntryId
          ? "Journal entry updated successfully."
          : "Journal entry saved successfully.",
      );
    } catch {
      setSaveError(
        editingEntryId
          ? "Unable to update your journal entry. Please try again."
          : "Unable to save your journal entry. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const filteredJournalEntries = journalEntries.filter((entry) => {
    const query = searchQuery.trim().toLowerCase();

    const matchesSeach =
      !query ||
      entry.title.toLowerCase().includes(query) ||
      entry.content.toLowerCase().includes(query);

    const entryDate = entry.createdAt.slice(0, 10);

    const matchesStartDate = !startDate || entryDate >= startDate;

    const matchesEndDate = !endDate || entryDate <= endDate;

    return matchesSeach && matchesStartDate && matchesEndDate;
  });

  const sortedJournalEntries = [...filteredJournalEntries].sort((a, b) => {
    switch (sortOption) {
      case "newest":
        return b.createdAt.localeCompare(a.createdAt);

      case "oldest":
        return a.createdAt.localeCompare(b.createdAt);

      case "title":
        return a.title.localeCompare(b.title, undefined, {
          sensitivity: "base",
        });

      case "updated":
        return b.updatedAt.localeCompare(a.updatedAt);

      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        {/* Logo */}
        <a href="#overview" className="brand">
          <span className="brand-icon">P</span>
          <span>PocketLog</span>
        </a>

        <div className="sidebar-label">WORKSPACE</div>

        {/* Navbar */}
        <nav className="navigation" aria-label="Main navigation">
          <a
            href="#overview"
            className={`nav-link ${activeSection === "overview" ? "active" : ""}`}
            aria-current={activeSection === "overview" ? "page" : undefined}
            onClick={() => setActiveSection("overview")}
          >
            <span className="nav-icon" aria-hidden="true">
              ⌂
            </span>{" "}
            Overview
          </a>

          <a
            href="#journal"
            className={`nav-link ${activeSection === "journal" ? "active" : ""}`}
            aria-current={activeSection === "journal" ? "page" : undefined}
            onClick={() => setActiveSection("journal")}
          >
            <span className="nav-icon" aria-hidden="true">
              ▤
            </span>{" "}
            Journal
          </a>

          <a
            href="#activities"
            className={`nav-link ${activeSection === "activities" ? "active" : ""}`}
            aria-current={activeSection === "activities" ? "page" : undefined}
            onClick={() => setActiveSection("activities")}
          >
            <span className="nav-icon" aria-hidden="true">
              ◷
            </span>{" "}
            Activities
          </a>

          <a
            href="#calendar"
            className={`nav-link ${activeSection === "calendar" ? "active" : ""}`}
            aria-current={activeSection === "calendar" ? "page" : undefined}
            onClick={() => setActiveSection("calendar")}
          >
            <span className="nav-icon" aria-hidden="true">
              ▦
            </span>{" "}
            Calendar
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="offline-indicator">
            <span className="status-dot" />
            <div>
              <strong>Offline ready</strong>
              <span>Your space, always available.</span>
            </div>
          </div>

          <a href="#settings" className="nav-link settings-link">
            <span className="nav-icon">⚙</span> Settings
          </a>

          <div className="profile">
            <div className="avatar">Y</div>
            <div className="profile-info">
              <strong>Your space</strong>
              <span>Personal workspace</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main id={activeSection} className="main-content">
        {activeSection === "activities" ? (
          <>
            <header className="topbar">
              <div className="breadcrumb">
                My workspace <span>/</span> Activities
              </div>

              <div className="topbar-status">
                <span className="status-dot" />
                <span>Ready for today</span>
              </div>
            </header>

            <ActivitiesPage />
          </>
        ) : (
          <>
            <header className="topbar">
              <div className="breadcrumb">
                My workspace <span>/</span> Overview
              </div>

              <div className="topbar-status">
                <span className="status-dot" />
                <span>Ready for today</span>
              </div>
            </header>

            <div className="dashboard">
              {/* Welcome Section */}
              <section className="welcome-section">
                <div>
                  <p className="eyebrow">{today}</p>
                  <h1>A little space for your day.</h1>
                  <p className="welcome-description">
                    Capture your thoughts, track your activities, and make sense
                    of the little things that make up your life.
                  </p>
                </div>

                <div className="welcome-decoration" aria-hidden="true">
                  <div className="decoration-circle">
                    <span>✳</span>
                  </div>
                </div>
              </section>

              {/* Quick Actions */}
              <section className="quick-actions" aria-label="Quick actions">
                <button
                  type="button"
                  className="action-card journal-action"
                  onClick={handleNewJournalEntry}
                  aria-expanded={isEditorOpen}
                  aria-controls="journal-editor"
                >
                  <span className="action-text">✎</span>
                  <span className="action-text">
                    <strong>Write a journal entry</strong>
                    <span>Put your thoughts into words.</span>
                  </span>
                  <span className="action-arrow" aria-hidden="true">
                    ↗
                  </span>
                </button>

                <a href="#activities" className="action-card activity-action">
                  <span className="action-icon">◷</span>
                  <span className="action-text">
                    <strong>Log an activity</strong>
                    <span>Keep track of how you spend your time.</span>
                  </span>
                  <span className="action-arrow">↗</span>
                </a>
              </section>

              {/* Daily Overview */}
              <section className="stats-grid" aria-label="Today's overview">
                <article className="stat-card">
                  <div className="stat-heading">
                    <span>Journal entries</span>
                    <span className="stat-icon">✎</span>
                  </div>

                  <strong className="stat-number">
                    {isLoadingEntries ? "-" : todayEntryCount}
                  </strong>

                  <span className="stat-caption">
                    {todayEntryCount === 1
                      ? "Moment captured today"
                      : "Moments captured today"}
                  </span>
                </article>

                <article className="stat-card">
                  <div className="stat-heading">
                    <span>Activities logged</span>
                    <span className="stat-icon">◷</span>
                  </div>
                  <strong className="stat-number">
                    {isLoadingActivities ? "-" : todayActivityCount}
                  </strong>
                  <span className="stat-caption">Things you've been doing</span>
                </article>

                <article className="stat-card">
                  <div className="stat-heading">
                    <span>Time tracked</span>
                    <span className="stat-icon">◷</span>
                  </div>
                  <strong className="stat-number">
                    {isLoadingActivities ? "-" : formattedActivityDuration}
                  </strong>
                  <span className="stat-caption">Across your activities</span>
                </article>
              </section>

              {isEditorOpen && (
                <section
                  className="content-panel journal-editor"
                  id="journal-editor"
                  aria-labelledby="journal-editor-title"
                >
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">YOUR THOUGHTS</p>
                      <h2 id="journal-editor-title">
                        {editingEntryId
                          ? "Edit journal entry"
                          : "Write a journal entry"}
                      </h2>
                    </div>
                  </div>

                  <form onSubmit={handleSaveJournalEntry}>
                    <div className="journal-form-field">
                      <label htmlFor="journal-title">Title</label>

                      <input
                        id="journal-title"
                        name="title"
                        type="text"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        placeholder="Give this moment a title"
                        maxLength={200}
                        required
                      />
                    </div>

                    <div className="journal-form-field">
                      <label htmlFor="journal-content">Your thoughts</label>

                      <textarea
                        id="journal-content"
                        name="content"
                        value={content}
                        onChange={(event) => setContent(event.target.value)}
                        placeholder="What's on your mind?"
                        rows={5}
                        maxLength={10000}
                        required
                      ></textarea>
                    </div>

                    {saveError && <p role="alert">{saveError}</p>}

                    {saveSuccess && <p role="status">{saveSuccess}</p>}

                    <div className="journal-form-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditorOpen(false);
                          setEditingEntryId(null);
                          setTitle("");
                          setContent("");
                          setSaveError(null);
                        }}
                        disabled={isSaving}
                      >
                        Cancel
                      </button>

                      <button type="submit" disabled={isSaving}>
                        {isSaving
                          ? editingEntryId
                            ? "Updating..."
                            : "Saving..."
                          : editingEntryId
                            ? "Update entry"
                            : "Save entry"}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {/* Recent Activity */}
              <div className="content-grid">
                <section className="content-panel" id="journal">
                  {saveSuccess && (
                    <p role="status" aria-live="polite">
                      {saveSuccess}
                    </p>
                  )}

                  {deleteSuccess && (
                    <p role="status" aria-live="polite">
                      {deleteSuccess}
                    </p>
                  )}

                  <div className="section-heading journal-section-heading">
                    <div>
                      <p className="eyebrow">YOUR THOUGHTS</p>
                      <h2>Recent journal entries</h2>
                      <p className="journal-section-description">
                        Search, filter, and organize your captured moments.
                      </p>
                    </div>

                    <button
                      type="button"
                      className="journal-create-button"
                      onClick={handleNewJournalEntry}
                    >
                      + New entry
                    </button>
                  </div>

                  <div className="journal-toolbar">
                    <div className="journal-search">
                      <label htmlFor="journal-search-input">
                        Search journal entries
                      </label>

                      <input
                        id="journal-search-input"
                        type="search"
                        placeholder="Search titles and journal content..."
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                      />

                      {searchQuery && (
                        <button
                          type="button"
                          className="journal-control-button"
                          onClick={() => setSearchQuery("")}
                        >
                          Clear search
                        </button>
                      )}
                    </div>

                    <div className="journal-date-filters">
                      <div>
                        <label htmlFor="journal-start-date">From date</label>

                        <input
                          id="journal-start-date"
                          type="date"
                          value={startDate}
                          max={endDate || undefined}
                          onChange={(event) => setStartDate(event.target.value)}
                        />
                      </div>

                      <div>
                        <label htmlFor="journal-end-date">To date</label>

                        <input
                          id="journal-end-date"
                          type="date"
                          value={endDate}
                          min={startDate || undefined}
                          onChange={(event) => setEndDate(event.target.value)}
                        />
                      </div>
                    </div>

                    <div className="journal-sort-control">
                      <label htmlFor="journal-sort">Sort entries by</label>

                      <select
                        id="journal-sort"
                        value={sortOption}
                        onChange={(event) =>
                          setSortOption(event.target.value as JournalSortOption)
                        }
                      >
                        <option value="newest">Newest first</option>
                        <option value="oldest">Oldest first</option>
                        <option value="title">Title A-Z </option>
                        <option value="updated">Recently updated</option>
                      </select>
                    </div>

                    {(searchQuery || startDate || endDate) && (
                      <button
                        type="button"
                        className="journal-reset-button"
                        onClick={() => {
                          setSearchQuery("");
                          setStartDate("");
                          setEndDate("");
                        }}
                      >
                        Clear all filters
                      </button>
                    )}

                    <div className="journal-results-summary" aria-live="polite">
                      {isLoadingEntries
                        ? "Loading journal entries... "
                        : `${filteredJournalEntries.length} ${filteredJournalEntries.length === 1 ? "entry" : "entries"} found`}
                    </div>
                  </div>

                  <div className="entry-list">
                    {deleteError && <p role="alert">{deleteError}</p>}

                    {isLoadingEntries ? (
                      <p role="status">Loading your journal entries...</p>
                    ) : journalError ? (
                      <p role="alert">{journalError}</p>
                    ) : journalEntries.length === 0 ? (
                      <div className="journal-empty-state">
                        <span className="empty-state-icon" aria-hidden="true">
                          ✎
                        </span>

                        <h3>Your journal starts here</h3>

                        <p>
                          Capture a thought, remember a moment, or write about
                          your day. Your first entry will appear here.
                        </p>

                        <button
                          type="button"
                          className="empty-state-button"
                          onClick={handleNewJournalEntry}
                        >
                          Write your first entry
                        </button>
                      </div>
                    ) : filteredJournalEntries.length === 0 ? (
                      <div className="journal-empty-state" role="status">
                        <span className="empty-state-icon" aria-hidden="true">
                          ⌕
                        </span>

                        <h3>No matching entries</h3>

                        <p>
                          We couldn't find journal entries matching your current
                          search or date filters. Try adjusting them or clearing
                          your filters.
                        </p>

                        <button
                          type="button"
                          className="empty-state-buton"
                          onClick={() => {
                            setSearchQuery("");
                            setStartDate("");
                            setEndDate("");
                          }}
                        >
                          Clear search and filters
                        </button>
                      </div>
                    ) : (
                      sortedJournalEntries.map((entry) => (
                        <article className="entry-item" key={entry.id}>
                          <div className="entry-marker" />

                          <div className="entry-content">
                            <div className="entry-meta">
                              <span>Journal</span>

                              <time dateTime={entry.createdAt}>
                                {formatJournalDate(entry.createdAt)}
                              </time>

                              <time dateTime={entry.createdAt}>
                                {formatJournalTime(entry.createdAt)}
                              </time>

                              {entry.updatedAt > entry.createdAt && (
                                <span className="entry-updated">
                                  Edited {formatJournalDate(entry.updatedAt)}{" "}
                                  {formatJournalTime(entry.updatedAt)}
                                </span>
                              )}
                            </div>

                            <h3>{entry.title}</h3>
                            <p>
                              {entry.content.trim()
                                ? getJournalPreview(entry.content)
                                : "No additional details"}
                            </p>
                          </div>

                          <button
                            type="button"
                            className="entry-edit-button"
                            onClick={() => handleEditJournalEntry(entry)}
                            aria-label={`Edit journal entry: ${entry.title}`}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="entry-delete-button"
                            onClick={() => void handleDeleteJournalEntry(entry)}
                            disabled={deletingEntryId === entry.id}
                            aria-label={`Delete journal entry: ${entry.title}`}
                          >
                            {deletingEntryId === entry.id
                              ? "Deleting..."
                              : "Delete"}
                          </button>
                        </article>
                      ))
                    )}
                  </div>
                </section>

                <section className="content-panel" id="activities">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">YOUR DAY</p>
                      <h2>Recent activities</h2>
                    </div>
                    <a href="#activities" className="text-link">
                      View all <span>→</span>
                    </a>
                  </div>

                  <div className="activity-list">
                    {isLoadingActivities ? (
                      <p className="empty-state">Loading activities...</p>
                    ) : activityError ? (
                      <p className="empty-state">{activityError}</p>
                    ) : todayActivities.length === 0 ? (
                      <p className="empty-state">
                        No activities completed today. Your activites will
                        appear here.
                      </p>
                    ) : (
                      todayActivities.map((activity) => (
                        <article className="activity-item" key={activity.id}>
                          <div className="activity-icon">📌</div>

                          <div className="activity-details">
                            <h3>{activity.name}</h3>
                            <span>
                              {new Date(
                                activity.completedAt,
                              ).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>

                          <strong className="activity-duration">
                            {activity.durationMinutes}{" "}
                            {activity.durationMinutes === 1
                              ? "minute"
                              : "minutes"}
                          </strong>
                        </article>
                      ))
                    )}
                  </div>

                  <div className="activity-note">
                    <span>✳</span>
                    Every small step is worth remembering.
                  </div>
                </section>
              </div>

              {/* Footer */}
              <footer className="dashboard-footer">
                <span>Made for your everyday moments.</span>
                <span>
                  <span className="status-dot" />
                  Your personal space, designed for offline use.
                </span>
              </footer>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default App;

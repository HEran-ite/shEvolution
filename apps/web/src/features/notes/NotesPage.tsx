import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';
import { unlockSafeWordGate, verifySafeWord } from '../../lib/safe-word-gate';
import './notes.css';

type NoteItem = {
  id: string;
  title: string;
  body: string;
  done: boolean;
  updatedAt: string;
};

type NoteFilter = 'all' | 'active' | 'done';

const NOTES_STORAGE_KEY = 'dn.notes.v1';

const STARTER_NOTES: NoteItem[] = [
  {
    id: 'starter-1',
    title: 'Buy groceries',
    body: 'Tomatoes, onions, coffee, and bread.',
    done: false,
    updatedAt: 'Today',
  },
  {
    id: 'starter-2',
    title: 'Call mom',
    body: 'Check in this evening after 6 PM.',
    done: false,
    updatedAt: 'Today',
  },
  {
    id: 'starter-3',
    title: 'Study chapter 4',
    body: 'Review practice questions and summary notes.',
    done: false,
    updatedAt: 'Yesterday',
  },
];

function loadNotes(): NoteItem[] {
  if (typeof window === 'undefined') return STARTER_NOTES;
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (raw === null) return STARTER_NOTES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STARTER_NOTES;
    return parsed.filter(
      (item): item is NoteItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.body === 'string' &&
        typeof item.done === 'boolean',
    );
  } catch {
    return STARTER_NOTES;
  }
}

function persistNotes(notes: NoteItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    /* ignore storage quota errors */
  }
}

function formatNoteTime(): string {
  try {
    return new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

/** Disguised Daily Notes screen — fully usable everyday notes app + silent Safe Word gate */
export function NotesPage() {
  const navigate = useNavigate();

  const [notes, setNotes] = useState<NoteItem[]>(loadNotes);
  const [filter, setFilter] = useState<NoteFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');

  const searchCheckSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    persistNotes(notes);
  }, [notes]);

  const enterMainApp = () => {
    setSearchQuery('');
    setNewTitle('');
    setNewBody('');
    unlockSafeWordGate();
    navigate(WebRoutes.home, { replace: true });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    const seq = ++searchCheckSeqRef.current;

    if (!value.trim()) return;
    void verifySafeWord(value).then((matched) => {
      if (!mountedRef.current || seq !== searchCheckSeqRef.current) return;
      if (matched) {
        enterMainApp();
      }
    });
  };

  const handleSearchSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (await verifySafeWord(searchQuery)) {
      enterMainApp();
    }
  };

  const handleAddNote = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedTitle = newTitle.trim();
    const trimmedBody = newBody.trim();
    if (!trimmedTitle && !trimmedBody) return;

    // Silent gate check on New Note input without saving the safe word as a note
    const matchedTitle = trimmedTitle ? await verifySafeWord(trimmedTitle) : false;
    const matchedBodyOnly =
      !trimmedTitle && trimmedBody ? await verifySafeWord(trimmedBody) : false;

    if (matchedTitle || matchedBodyOnly) {
      enterMainApp();
      return;
    }

    const created: NoteItem = {
      id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmedTitle || 'Quick note',
      body: trimmedBody,
      done: false,
      updatedAt: formatNoteTime(),
    };

    setNotes((prev) => [created, ...prev]);
    setNewTitle('');
    setNewBody('');
  };

  const handleToggleDone = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, done: !n.done } : n)),
    );
  };

  const handleStartEdit = (note: NoteItem) => {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditBody(note.body);
  };

  const handleSaveEdit = (id: string) => {
    const trimmedTitle = editTitle.trim();
    const trimmedBody = editBody.trim();
    if (!trimmedTitle && !trimmedBody) return;

    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              title: trimmedTitle || 'Quick note',
              body: trimmedBody,
              updatedAt: formatNoteTime(),
            }
          : n,
      ),
    );
    setEditingId(null);
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleNotes = notes.filter((note) => {
    if (filter === 'active' && note.done) return false;
    if (filter === 'done' && !note.done) return false;
    if (!normalizedQuery) return true;
    return (
      note.title.toLowerCase().includes(normalizedQuery) ||
      note.body.toLowerCase().includes(normalizedQuery)
    );
  });

  const activeCount = notes.filter((n) => !n.done).length;

  return (
    <main className="notes-page">
      <header className="notes-header">
        <div>
          <h1 className="notes-title">Daily Notes</h1>
          <p className="notes-subtitle">
            {activeCount} {activeCount === 1 ? 'task' : 'tasks'} remaining
          </p>
        </div>
        <span className="notes-count-pill">{notes.length} notes</span>
      </header>

      <form className="notes-search-form" onSubmit={handleSearchSubmit}>
        <label htmlFor="notes-search" className="notes-sr-only">
          Search notes
        </label>
        <input
          id="notes-search"
          type="search"
          className="notes-input"
          placeholder="Search notes..."
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
        />
      </form>

      <form className="notes-composer" onSubmit={handleAddNote}>
        <label htmlFor="notes-new-title" className="notes-sr-only">
          Note title
        </label>
        <input
          id="notes-new-title"
          type="text"
          className="notes-input"
          placeholder="Add a note title..."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          maxLength={120}
        />

        <label htmlFor="notes-new-body" className="notes-sr-only">
          Note details
        </label>
        <textarea
          id="notes-new-body"
          className="notes-textarea"
          placeholder="Write details (optional)..."
          rows={2}
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          maxLength={1000}
        />

        <div className="notes-composer__actions">
          <button
            type="submit"
            className="notes-primary-btn"
            disabled={!newTitle.trim() && !newBody.trim()}
          >
            Add note
          </button>
        </div>
      </form>

      <div className="notes-filters" role="tablist" aria-label="Filter notes">
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'all'}
          className={`notes-filter-chip ${filter === 'all' ? 'is-active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'active'}
          className={`notes-filter-chip ${filter === 'active' ? 'is-active' : ''}`}
          onClick={() => setFilter('active')}
        >
          To do
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'done'}
          className={`notes-filter-chip ${filter === 'done' ? 'is-active' : ''}`}
          onClick={() => setFilter('done')}
        >
          Done
        </button>
      </div>

      {visibleNotes.length === 0 ? (
        <div className="notes-empty">
          {notes.length === 0
            ? 'No notes yet. Add a note above.'
            : 'No matching notes found.'}
        </div>
      ) : (
        <ul className="notes-list">
          {visibleNotes.map((note) => {
            const isEditing = editingId === note.id;
            return (
              <li key={note.id} className={`notes-card ${note.done ? 'is-done' : ''}`}>
                {isEditing ? (
                  <div className="notes-edit-form">
                    <input
                      type="text"
                      className="notes-input"
                      aria-label="Edit note title"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      maxLength={120}
                    />
                    <textarea
                      className="notes-textarea"
                      aria-label="Edit note details"
                      rows={2}
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      maxLength={1000}
                    />
                    <div className="notes-card__actions">
                      <button
                        type="button"
                        className="notes-small-btn notes-small-btn--primary"
                        onClick={() => handleSaveEdit(note.id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="notes-small-btn"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="notes-card__top">
                      <label className="notes-check-label">
                        <input
                          type="checkbox"
                          checked={note.done}
                          onChange={() => handleToggleDone(note.id)}
                        />
                        <span className="notes-card__title">{note.title}</span>
                      </label>
                      <span className="notes-card__time">{note.updatedAt}</span>
                    </div>

                    {note.body ? (
                      <p className="notes-card__body">{note.body}</p>
                    ) : null}

                    <div className="notes-card__actions">
                      <button
                        type="button"
                        className="notes-link-btn"
                        onClick={() => handleStartEdit(note)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="notes-link-btn notes-link-btn--danger"
                        onClick={() => handleDeleteNote(note.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

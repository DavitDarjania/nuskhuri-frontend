import type { DocumentSummary } from "../types/api";

type DocumentSidebarProps = {
  documents: DocumentSummary[];
  selectedDocumentId: number | null;
  loading: boolean;
  creating: boolean;
  newTitle: string;
  onNewTitleChange: (title: string) => void;
  onCreate: () => void;
  onSelect: (documentId: number) => void;
  onRename: (document: DocumentSummary) => void;
  onDelete: (document: DocumentSummary) => void;
};

export function DocumentSidebar({
  documents,
  selectedDocumentId,
  loading,
  creating,
  newTitle,
  onNewTitleChange,
  onCreate,
  onSelect,
  onRename,
  onDelete,
}: DocumentSidebarProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <div>
          <p className="eyebrow">Library</p>
          <h2>Documents</h2>
        </div>
      </div>

      <form
        className="create-document"
        onSubmit={(event) => {
          event.preventDefault();
          onCreate();
        }}
      >
        <input
          type="text"
          placeholder="New document title"
          value={newTitle}
          onChange={(event) => onNewTitleChange(event.target.value)}
          disabled={creating}
        />
        <button type="submit" disabled={creating || !newTitle.trim()}>
          Create
        </button>
      </form>

      {loading && <p className="muted">Loading documents...</p>}

      {!loading && documents.length === 0 && (
        <div className="empty-state compact">
          <strong>No documents yet</strong>
          <span>Create a document, then upload manuscript pages into it.</span>
        </div>
      )}

      <div className="document-list">
        {documents.map((document) => (
          <article
            key={document.id}
            className={`document-item ${selectedDocumentId === document.id ? "active" : ""}`}
          >
            <button type="button" onClick={() => onSelect(document.id)}>
              <strong>{document.title}</strong>
              <span>{document.page_count} pages</span>
            </button>
            <div className="item-actions">
              <button type="button" onClick={() => onRename(document)}>
                Rename
              </button>
              <button type="button" onClick={() => onDelete(document)}>
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </aside>
  );
}

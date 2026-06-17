import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createDocument,
  deleteAccount,
  deleteDocument,
  deletePage,
  getDocument,
  getHealth,
  getMe,
  getPage,
  listDocuments,
  login,
  register,
  updateDocument,
  uploadDocumentPage,
} from "./lib/api";
import { clearStoredToken, getStoredToken, setStoredToken } from "./lib/auth";
import type { DocumentDetail, DocumentSummary, HealthResponse, PageDetail, PageSummary, User } from "./types/api";
import { AuthForm } from "./components/AuthForm";
import { ActionDialog, type ActionDialogState } from "./components/ActionDialog";
import { DocumentSidebar } from "./components/DocumentSidebar";
import { PageUploader } from "./components/PageUploader";
import { PageViewer } from "./components/PageViewer";
import { QuickOcrPanel } from "./components/QuickOcrPanel";

type Route =
  | { name: "login" }
  | { name: "register" }
  | { name: "app" }
  | { name: "document"; documentId: number }
  | { name: "page"; pageId: number };

type HealthState = {
  status: "loading" | "ready" | "offline" | "error";
  data: HealthResponse | null;
};

function parseRoute(): Route {
  const path = window.location.pathname;

  if (path === "/login") return { name: "login" };
  if (path === "/register") return { name: "register" };

  const documentMatch = path.match(/^\/documents\/(\d+)$/);
  if (documentMatch) return { name: "document", documentId: Number(documentMatch[1]) };

  const pageMatch = path.match(/^\/pages\/(\d+)$/);
  if (pageMatch) return { name: "page", pageId: Number(pageMatch[1]) };

  return { name: "app" };
}

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleString() : "No date";
}

function normalizeTitle(title: string): string {
  return title.trim().toLocaleLowerCase();
}

function sortPagesByPosition(pages: PageSummary[]): PageSummary[] {
  return [...pages].sort(
    (first, second) =>
      (first.position ?? Number.MAX_SAFE_INTEGER) - (second.position ?? Number.MAX_SAFE_INTEGER) || first.id - second.id,
  );
}

function normalizeDocument(document: DocumentDetail): DocumentDetail {
  return {
    ...document,
    pages: sortPagesByPosition(document.pages),
  };
}

function getDocumentPageNumber(document: DocumentDetail | null, page: PageDetail | null): number | null {
  if (!document || !page) return null;
  if (typeof page.position === "number") return page.position;
  const pageIndex = document.pages.findIndex((item) => item.id === page.id);
  return pageIndex >= 0 ? pageIndex + 1 : null;
}

function documentTitleExists(documents: DocumentSummary[], title: string, ignoredDocumentId?: number): boolean {
  const normalizedTitle = normalizeTitle(title);
  return documents.some((document) => document.id !== ignoredDocumentId && normalizeTitle(document.title) === normalizedTitle);
}

function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute());
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [health, setHealth] = useState<HealthState>({ status: "loading", data: null });
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [documentDetail, setDocumentDetail] = useState<DocumentDetail | null>(null);
  const [pageDetail, setPageDetail] = useState<PageDetail | null>(null);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [creatingDocument, setCreatingDocument] = useState(false);
  const [newDocumentTitle, setNewDocumentTitle] = useState("");
  const [uploadingPage, setUploadingPage] = useState(false);
  const [deletingPage, setDeletingPage] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);
  const [workspaceMode, setWorkspaceMode] = useState<"library" | "quick">("library");
  const [actionDialog, setActionDialog] = useState<ActionDialogState | null>(null);

  const selectedDocumentId = useMemo(() => {
    if (route.name === "document") return route.documentId;
    if (documentDetail) return documentDetail.id;
    if (pageDetail) return pageDetail.document_id;
    return null;
  }, [documentDetail, pageDetail, route]);

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, "", path);
    setRoute(parseRoute());
  }, []);

  function clearWorkspaceState() {
    setDocuments([]);
    setDocumentDetail(null);
    setPageDetail(null);
    setAppError(null);
    setNewDocumentTitle("");
    setWorkspaceMode("library");
  }

  const handleUnauthorized = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    clearWorkspaceState();
    navigate("/login");
  }, [navigate]);

  useEffect(() => {
    function handlePopState() {
      setRoute(parseRoute());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    setHealth({ status: "loading", data: null });
    getHealth()
      .then((data) => setHealth({ status: "ready", data }))
      .catch(() => setHealth({ status: "offline", data: null }));
  }, []);

  useEffect(() => {
    async function restoreUser() {
      if (!token) {
        setBooting(false);
        return;
      }

      try {
        const response = await getMe(token, handleUnauthorized);
        setUser(response.user);
      } catch {
        handleUnauthorized();
      } finally {
        setBooting(false);
      }
    }

    restoreUser();
  }, [handleUnauthorized, token]);

  useEffect(() => {
    if (!token || !user) return;

    setLibraryLoading(true);
    listDocuments(token, handleUnauthorized)
      .then((response) => setDocuments(response.documents))
      .catch((err) => setAppError(err instanceof Error ? err.message : "Could not load documents"))
      .finally(() => setLibraryLoading(false));
  }, [handleUnauthorized, token, user]);

  useEffect(() => {
    if (!token || route.name !== "document") return;

    setWorkspaceMode("library");
    setDocumentLoading(true);
    setAppError(null);
    getDocument(token, route.documentId, handleUnauthorized)
      .then((response) => {
        setDocumentDetail(normalizeDocument(response.document));
        setPageDetail(null);
      })
      .catch((err) => setAppError(err instanceof Error ? err.message : "Could not load document"))
      .finally(() => setDocumentLoading(false));
  }, [handleUnauthorized, route, token]);

  useEffect(() => {
    if (!token || route.name !== "page") return;

    setWorkspaceMode("library");
    setPageLoading(true);
    setAppError(null);
    getPage(token, route.pageId, handleUnauthorized)
      .then((response) => {
        setPageDetail(response.page);
        if (!documentDetail || documentDetail.id !== response.page.document_id) {
          return getDocument(token, response.page.document_id, handleUnauthorized).then((documentResponse) => {
            setDocumentDetail(normalizeDocument(documentResponse.document));
          });
        }
        return undefined;
      })
      .catch((err) => setAppError(err instanceof Error ? err.message : "Could not load page"))
      .finally(() => setPageLoading(false));
  }, [documentDetail, handleUnauthorized, route, token]);

  useEffect(() => {
    if (route.name === "app") {
      setDocumentDetail(null);
      setPageDetail(null);
      setAppError(null);
    }
  }, [route.name]);

  useEffect(() => {
    if (!user && !booting && route.name !== "login" && route.name !== "register") {
      navigate("/login");
    }
  }, [booting, navigate, route.name, user]);

  async function handleAuth(mode: "login" | "register", email: string, password: string) {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const response = mode === "login" ? await login(email, password) : await register(email, password);
      clearWorkspaceState();
      setStoredToken(response.access_token);
      setToken(response.access_token);
      setUser(response.user);
      navigate("/app");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    clearStoredToken();
    setToken(null);
    setUser(null);
    clearWorkspaceState();
    navigate("/login");
  }

  async function handleDeleteAccount() {
    if (!token || !user) return;
    setActionDialog({
      kind: "confirm",
      title: "Delete account",
      body: `This will permanently delete ${user.email} and all owned documents, pages, line edits, and saved files.`,
      confirmLabel: "Delete account",
      variant: "danger",
      requireText: "DELETE",
      onConfirm: async () => {
        setDeletingAccount(true);
        setAppError(null);
        try {
          await deleteAccount(token, handleUnauthorized);
          clearStoredToken();
          setToken(null);
          setUser(null);
          clearWorkspaceState();
          navigate("/register");
        } catch (err) {
          setAppError(err instanceof Error ? err.message : "Could not delete account");
        } finally {
          setDeletingAccount(false);
        }
      },
    });
  }

  async function handleCreateDocument() {
    if (!token || !newDocumentTitle.trim()) return;

    if (documentTitleExists(documents, newDocumentTitle)) {
      setAppError("Document title already exists");
      return;
    }

    setCreatingDocument(true);
    setAppError(null);
    try {
      const response = await createDocument(token, newDocumentTitle.trim(), handleUnauthorized);
      const document = normalizeDocument(response.document);
      setDocuments((items) => [document, ...items]);
      setDocumentDetail(document);
      setNewDocumentTitle("");
      navigate(`/documents/${response.document.id}`);
    } catch (err) {
      setAppError(err instanceof Error ? err.message : "Could not create document");
    } finally {
      setCreatingDocument(false);
    }
  }

  async function handleRenameDocument(document: DocumentSummary) {
    if (!token) return;

    setActionDialog({
      kind: "input",
      title: "Rename document",
      label: "Document title",
      initialValue: document.title,
      confirmLabel: "Save title",
      validate: (value) => {
        if (!value.trim()) return "Document title is required";
        if (documentTitleExists(documents, value, document.id)) return "Document title already exists";
        return null;
      },
      onConfirm: async (nextTitle) => {
        setAppError(null);
        try {
          const response = await updateDocument(token, document.id, nextTitle, handleUnauthorized);
          const updatedDocument = normalizeDocument(response.document);
          setDocuments((items) => items.map((item) => (item.id === document.id ? updatedDocument : item)));
          if (documentDetail?.id === document.id) {
            setDocumentDetail(updatedDocument);
          }
        } catch (err) {
          setAppError(err instanceof Error ? err.message : "Could not rename document");
        }
      },
    });
  }

  async function handleDeleteDocument(document: DocumentSummary) {
    if (!token) return;
    setActionDialog({
      kind: "confirm",
      title: "Delete document",
      body: `Delete "${document.title}" and all saved OCR pages inside it?`,
      confirmLabel: "Delete document",
      variant: "danger",
      onConfirm: async () => {
        setAppError(null);
        try {
          await deleteDocument(token, document.id, handleUnauthorized);
          setDocuments((items) => items.filter((item) => item.id !== document.id));
          if (selectedDocumentId === document.id) {
            setDocumentDetail(null);
            setPageDetail(null);
            navigate("/app");
          }
        } catch (err) {
          setAppError(err instanceof Error ? err.message : "Could not delete document");
        }
      },
    });
  }

  async function handleUploadPage(file: File) {
    if (!token || !documentDetail) return;

    setUploadingPage(true);
    setAppError(null);
    try {
      const response = await uploadDocumentPage(token, documentDetail.id, file, handleUnauthorized);
      setPageDetail(response.page);
      setDocumentDetail({
        ...documentDetail,
        page_count: documentDetail.page_count + 1,
        pages: sortPagesByPosition([
          {
            id: response.page.id,
            document_id: response.page.document_id,
            position: response.page.position,
            width: response.page.width,
            height: response.page.height,
            elapsed_ms: response.page.elapsed_ms,
            line_count: response.page.line_count,
            created_at: response.page.created_at,
          },
          ...documentDetail.pages,
        ]),
      });
      setDocuments((items) =>
        items.map((item) =>
          item.id === documentDetail.id ? { ...item, page_count: item.page_count + 1, updated_at: new Date().toISOString() } : item,
        ),
      );
      navigate(`/pages/${response.page.id}`);
    } catch (err) {
      setAppError(err instanceof Error ? err.message : "Could not upload page");
    } finally {
      setUploadingPage(false);
    }
  }

  async function handleDeletePage(page: Pick<PageDetail, "id" | "document_id"> & Partial<Pick<PageDetail, "position">>) {
    if (!token) return;
    setActionDialog({
      kind: "confirm",
      title: "Delete page",
      body: `Delete page ${page.position ?? page.id} and its saved OCR lines?`,
      confirmLabel: "Delete page",
      variant: "danger",
      onConfirm: async () => {
        setDeletingPage(true);
        setAppError(null);
        try {
          await deletePage(token, page.id, handleUnauthorized);

          const nextPages = documentDetail?.pages.filter((item) => item.id !== page.id) ?? [];
          if (documentDetail?.id === page.document_id) {
            setDocumentDetail({
              ...documentDetail,
              page_count: Math.max(documentDetail.page_count - 1, 0),
              pages: sortPagesByPosition(nextPages),
              updated_at: new Date().toISOString(),
            });
          }

          setDocuments((items) =>
            items.map((item) =>
              item.id === page.document_id
                ? { ...item, page_count: Math.max(item.page_count - 1, 0), updated_at: new Date().toISOString() }
                : item,
            ),
          );
          setPageDetail(null);
          navigate(`/documents/${page.document_id}`);
        } catch (err) {
          setAppError(err instanceof Error ? err.message : "Could not delete page");
        } finally {
          setDeletingPage(false);
        }
      },
    });
  }

  if (booting) {
    return (
      <main className="loading-screen">
        <strong>Nuskhuri OCR</strong>
        <span>Restoring session...</span>
      </main>
    );
  }

  if (!user || route.name === "login" || route.name === "register") {
    const mode = route.name === "register" ? "register" : "login";
    return (
      <AuthForm
        mode={mode}
        error={authError}
        loading={authLoading}
        onSubmit={(email, password) => handleAuth(mode, email, password)}
        onSwitch={() => navigate(mode === "login" ? "/register" : "/login")}
      />
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Nuskhuri OCR</p>
          <h1>Manuscript workspace</h1>
        </div>
        <div className="topbar-meta">
          <span className={`status-pill status-${health.status}`}>
            {health.status === "loading" && "Backend loading"}
            {health.status === "ready" && "Backend ready"}
            {health.status === "offline" && "Backend offline"}
            {health.status === "error" && "Backend error"}
          </span>
          {health.data && <span>{health.data.max_upload_mb} MB max upload</span>}
          <span>{user.email}</span>
          <button className="account-delete-action" type="button" disabled={deletingAccount} onClick={handleDeleteAccount}>
            {deletingAccount ? "Deleting..." : "Delete account"}
          </button>
          <button type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="app-body">
        <DocumentSidebar
          documents={documents}
          selectedDocumentId={selectedDocumentId}
          loading={libraryLoading}
          creating={creatingDocument}
          newTitle={newDocumentTitle}
          onNewTitleChange={setNewDocumentTitle}
          onCreate={handleCreateDocument}
          onSelect={(documentId) => navigate(`/documents/${documentId}`)}
          onRename={handleRenameDocument}
          onDelete={handleDeleteDocument}
        />

        <section className="workspace">
          <div className="workspace-tabs">
            <button
              type="button"
              className={workspaceMode === "library" ? "active" : ""}
              onClick={() => setWorkspaceMode("library")}
            >
              Saved library
            </button>
            <button type="button" className={workspaceMode === "quick" ? "active" : ""} onClick={() => setWorkspaceMode("quick")}>
              Quick OCR
            </button>
          </div>

          {appError && <p className="form-error">{appError}</p>}

          {workspaceMode === "quick" && <QuickOcrPanel maxUploadMb={health.data?.max_upload_mb} />}

          {workspaceMode === "library" && (
            <>
              {!documentDetail && !pageDetail && (
                <div className="empty-state">
                  <strong>Select or create a document</strong>
                  <span>Saved OCR pages are organized by document in the left sidebar.</span>
                </div>
              )}

              {documentLoading && <p className="muted">Loading document...</p>}
              {pageLoading && <p className="muted">Loading page...</p>}

              {documentDetail && !pageDetail && (
                <section className="document-detail">
                  <div className="section-head">
                    <div>
                      <p className="eyebrow">Document</p>
                      <h2>{documentDetail.title}</h2>
                      <span className="muted">
                        {documentDetail.page_count} pages · Updated {formatDate(documentDetail.updated_at)}
                      </span>
                    </div>
                  </div>

                  <PageUploader
                    disabled={uploadingPage}
                    processing={uploadingPage}
                    maxUploadMb={health.data?.max_upload_mb}
                    onUpload={handleUploadPage}
                  />

                  <div className="page-list">
                    {documentDetail.pages.length === 0 && (
                      <div className="empty-state compact">
                        <strong>No pages saved</strong>
                        <span>Upload a manuscript page to run OCR and save results.</span>
                      </div>
                    )}
                    {documentDetail.pages.map((page, index) => (
                      <div key={page.id} className="page-item">
                        <button className="page-open" type="button" onClick={() => navigate(`/pages/${page.id}`)}>
                          <strong>Page {page.position ?? index + 1}</strong>
                          <span>{page.line_count} lines</span>
                          <span>
                            {page.width} x {page.height}
                          </span>
                          <span>{page.elapsed_ms} ms</span>
                          <span>{formatDate(page.created_at)}</span>
                        </button>
                        <button
                          className="page-delete"
                          type="button"
                          disabled={deletingPage}
                          onClick={() => handleDeletePage(page)}
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {pageDetail && token && (
                <PageViewer
                  token={token}
                  page={pageDetail}
                  pageNumber={getDocumentPageNumber(documentDetail, pageDetail)}
                  onPageChange={setPageDetail}
                  onDeletePage={handleDeletePage}
                  deletingPage={deletingPage}
                  onUnauthorized={handleUnauthorized}
                />
              )}
            </>
          )}
        </section>
      </div>
      <ActionDialog dialog={actionDialog} onClose={() => setActionDialog(null)} />
    </main>
  );
}

export default App;

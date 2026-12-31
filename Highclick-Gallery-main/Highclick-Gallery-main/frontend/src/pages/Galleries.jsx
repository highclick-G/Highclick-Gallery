import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import useLoad from "../hooks/useLoad";
import { errorMessage } from "../services/api";
import { deleteClient } from "../services/clientsApi";
import { listGalleries } from "../services/galleryApi";
import "../styles/folders.css";

export const statusLabel = { pending: "Pending", submitted: "Submitted", reopened: "Reopened", completed: "Completed" };
export const statusClass = { pending: "pending", submitted: "submitted", reopened: "reopened", completed: "submitted" };

export function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });
}

const isDone = (g) => g.status === "submitted" || g.status === "completed";

function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2 2.5h7.5A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" />
    </svg>
  );
}

export default function Galleries() {
  const { data: galleries, loading, error, reload } = useLoad(listGalleries);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState("");
  const openId = params.get("client"); // set when a folder is open

  // One folder per client. The newest activity comes first.
  const folders = new Map();
  for (const g of galleries || []) {
    const folder = folders.get(g.client.id) || { ...g.client, galleries: [] };
    folder.galleries.push(g);
    folders.set(g.client.id, folder);
  }

  async function removeClient(client) {
    const text = `Delete ${client.name} with all ${client.galleries.length} galleries and their photos? This cannot be undone.`;
    if (!window.confirm(text)) return;
    try {
      await deleteClient(client.id);
      setParams({}); // back to all folders
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  if (loading && !galleries) return <p className="notice">Loading galleries…</p>;
  if (error) return <p className="error">{error}</p>;

  // ---------- Inside one client's folder ----------
  if (openId) {
    const client = folders.get(Number(openId));
    if (!client) {
      return (
        <div className="empty">
          <p>This client folder was not found.</p>
          <Link to="/admin/galleries" className="btn">Back to all clients</Link>
        </div>
      );
    }
    return (
      <>
        <p className="crumbs"><Link to="/admin/galleries">All clients</Link> › {client.name}</p>
        <div className="page-head">
          <div>
            <h1 className="page-title" style={{ marginBottom: 4 }}>{client.name}</h1>
            <p className="cell-sub">{client.email}{client.phone && ` · ${client.phone}`}</p>
          </div>
          <div className="actions" style={{ margin: 0 }}>
            <Link to="/admin/galleries/new" className="btn btn-gold">New gallery</Link>
            <button className="btn btn-danger" onClick={() => removeClient(client)}>Delete client</button>
          </div>
        </div>
        {actionError && <p className="error">{actionError}</p>}

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Gallery</th><th>Photoshoot</th><th>Photos</th><th>Selected</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {client.galleries.map((g) => (
                <tr key={g.id}>
                  <td className="cell-title">{g.title}</td>
                  <td>{formatDate(g.photoshoot_date)}</td>
                  <td>{g.photo_count}</td>
                  <td>{g.selected_count} / {g.selection_limit}</td>
                  <td><span className={`badge badge-${statusClass[g.status]}`}>{statusLabel[g.status]}</span></td>
                  <td><Link to={`/admin/galleries/${g.id}`} className="btn">Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  // ---------- All client folders ----------
  const text = search.trim().toLowerCase();
  const list = [...folders.values()].filter(
    (c) => !text || `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(text)
  );

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Galleries</h1>
        <Link to="/admin/galleries/new" className="btn btn-gold">New gallery</Link>
      </div>

      {folders.size === 0 ? (
        <div className="empty">
          <p>No galleries yet. Create one to get a private link for your client.</p>
          <Link to="/admin/galleries/new" className="btn btn-gold">Create a gallery</Link>
        </div>
      ) : (
        <>
          <label className="field" style={{ maxWidth: 360 }}>
            Search clients
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or phone" />
          </label>

          {list.length === 0 ? (
            <div className="empty"><p>No clients match your search.</p></div>
          ) : (
            <div className="folder-grid">
              {list.map((c) => {
                const done = c.galleries.filter(isDone).length;
                const waiting = c.galleries.length - done;
                return (
                  <Link to={`/admin/galleries?client=${c.id}`} className="folder" key={c.id}>
                    <FolderIcon />
                    <div className="folder-name">{c.name}</div>
                    <div className="folder-sub">{c.email}</div>
                    <div className="folder-meta">
                      <span>{c.galleries.length} {c.galleries.length === 1 ? "gallery" : "galleries"}</span>
                      {done > 0 && <span>{done} submitted</span>}
                      {waiting > 0 && <span className="waiting">{waiting} waiting</span>}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}

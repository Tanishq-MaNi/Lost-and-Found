
import { useEffect, useState } from "react";
import {
  getNotifications,
  markRead,
  markAllRead,
} from "../../services/notificationService";

export default function Notifications({ onUnreadCountChange }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);

  const unreadCount = items.filter((item) => !item.isRead).length;

  useEffect(() => {
    onUnreadCountChange?.(unreadCount);
  }, [unreadCount, onUnreadCountChange]);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getNotifications();
      setItems(data.notifications || []);
    } catch (err) {
      setError(err.message || "Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const readItem = async (id) => {
    const item = items.find((n) => n._id === id);

    if (!item || item.isRead || updating) return;

    try {
      setUpdating(true);
      await markRead(id);

      setItems((prev) =>
        prev.map((n) =>
          n._id === id ? { ...n, isRead: true } : n
        )
      );
    } catch (err) {
      setError(err.message || "Failed to update notification.");
    } finally {
      setUpdating(false);
    }
  };

  const readAll = async () => {
    if (unreadCount === 0 || updating) return;

    try {
      setUpdating(true);
      await markAllRead();

      setItems((prev) =>
        prev.map((item) => ({ ...item, isRead: true }))
      );
    } catch (err) {
      setError(err.message || "Failed to update notifications.");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div
      className="absolute right-0 top-14 z-50 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#303940] bg-[#111720] shadow-2xl"
      role="dialog"
      aria-label="Notifications"
    >
      <div className="flex items-center justify-between border-b border-[#303940] p-4">
        <div>
          <h3 className="font-semibold text-white">Notifications</h3>
          <p className="mt-1 text-xs text-slate-400">
            {unreadCount} unread
          </p>
        </div>

        <button
          type="button"
          onClick={readAll}
          disabled={unreadCount === 0 || updating}
          className="text-xs font-medium text-blue-400 hover:text-blue-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Mark all read
        </button>
      </div>

      <div className="max-h-[min(28rem,70vh)] overflow-y-auto">
        {loading ? (
          <p className="p-6 text-center text-sm text-slate-400">
            Loading notifications...
          </p>
        ) : error ? (
          <div className="p-5 text-center">
            <p className="text-sm text-red-300">{error}</p>
            <button
              type="button"
              onClick={loadNotifications}
              className="mt-3 text-sm text-blue-400 hover:text-blue-300"
            >
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400">
            You're all caught up. No notifications yet.
          </p>
        ) : (
          items.map((item) => (
            <button
              key={item._id}
              type="button"
              onClick={() => readItem(item._id)}
              disabled={item.isRead || updating}
              className={`block w-full border-b border-[#252b33] p-4 text-left transition hover:bg-white/5 ${
                !item.isRead ? "bg-blue-500/10" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    {item.message}
                  </p>
                </div>

                {!item.isRead && (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-400" />
                )}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

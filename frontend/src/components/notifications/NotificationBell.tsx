
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getErrorMessage } from "../../services/apiError";

import type { Notification } from "../../types/notification";
import { useAuth } from "../../context/AuthContext";
import { useNotificationSocket } from "../../hooks/useNotificationSocket";

import {
  getNotifications,
  markNotificationRead,
  acceptRoomInvite,
  declineRoomInvite,
} from "../../services/notificationApi";

import {
  acceptFriendRequest,
  declineFriendRequest,
} from "../../services/friendsApi";

export default function NotificationBell() {
  const navigate = useNavigate();
  const { accessToken, authLoading } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const isAuthenticated = !authLoading && accessToken !== null;
  const authenticatedRef = useRef(isAuthenticated);
  authenticatedRef.current = isAuthenticated;

  const sessionVersionRef = useRef(0);
  const fetchingRef = useRef(false);
  const fetchAgainRef = useRef(false);

  const fetchNotifications = useCallback(async () => {
    if (!authenticatedRef.current) return;

    // One request at a time. If an event arrives during a request,
    // fetch again afterward to avoid missing the newest change.
    if (fetchingRef.current) {
      fetchAgainRef.current = true;
      return;
    }

    fetchingRef.current = true;

    try {
      do {
        fetchAgainRef.current = false;
        const version = sessionVersionRef.current;

        try {
          const data = await getNotifications();
          if (version === sessionVersionRef.current && authenticatedRef.current) {
            setNotifications(data.items);
            setUnreadCount(data.unreadCount);
            setError("");
          }
        } catch {
          if (version === sessionVersionRef.current && authenticatedRef.current) {
            setError("Unable to update notifications. Please try again.");
          }
        }
      } while (fetchAgainRef.current && authenticatedRef.current);
    } finally {
      fetchingRef.current = false;
    }
  }, []);

  // Fetch once when authentication becomes ready or the session changes.
  useEffect(() => {
    sessionVersionRef.current += 1;

    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      setError("");
      setLoading(false);
      return;
    }

    setLoading(true);
    void fetchNotifications().finally(() => setLoading(false));
  }, [isAuthenticated, fetchNotifications]);

  // Receive notifications on any page and catch up after reconnecting.
  useNotificationSocket(isAuthenticated, fetchNotifications);

  async function handleMarkAsRead(notificationId: number) {
    try {
      setActionId(notificationId);
      await markNotificationRead(notificationId);
      await fetchNotifications();
    } catch {
      setError("Failed to mark notification as read.");
    } finally {
      setActionId(null);
    }
  }

  async function handleAccept(notification: Notification) {
    if (notification.status !== "PENDING") return;

    try {
      setActionId(notification.id);
      setError("");

      if (notification.type === "FRIEND_REQUEST") {
        if (notification.referenceId === null) {
          throw new Error("This friend request is missing its reference.");
        }
        await acceptFriendRequest(notification.referenceId);
        await fetchNotifications();
      } else {
        const accepted = await acceptRoomInvite(notification.id);
        void fetchNotifications();
        setIsOpen(false);
        navigate(`/room/${accepted.roomId}`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionId(null);
    }
  }

  async function handleDecline(notification: Notification) {
    if (notification.status !== "PENDING") return;

    try {
      setActionId(notification.id);
      setError("");

      if (notification.type === "FRIEND_REQUEST") {
        if (notification.referenceId === null) {
          throw new Error("This friend request is missing its reference.");
        }
        await declineFriendRequest(notification.referenceId);
      } else {
        await declineRoomInvite(notification.id);
      }

      await fetchNotifications();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionId(null);
    }
  }

  function getMessage(notification: Notification) {
    if (notification.type === "FRIEND_REQUEST") {
      return `${notification.senderUsername} sent you a friend request.`;
    }

    return `${notification.senderUsername} invited you to a private room${notification.roomId !== null ? ` (#${notification.roomId})` : ""}.`;
  }

  return (
    <div className="relative">
      {/* Notification bell */}
      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((previous) => !previous)}
        className="relative rounded-lg p-2 text-[#D9D9D9] transition hover:bg-white/10"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-3 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-[#456F68] bg-[#1A3235] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#456F68] px-4 py-3">
            <h2 className="font-semibold text-[#D9D9D9]">
              Notifications
            </h2>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close notifications"
              className="text-[#898989] hover:text-white"
            >
              ✕
            </button>
          </div>

          {error && (
            <p role="alert" className="px-4 py-2 text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-8 text-center text-sm text-[#898989]">
                Loading notifications...
              </p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[#898989]">
                No notifications yet.
              </p>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`border-b border-[#456F68]/40 p-4 last:border-b-0 ${
                    notification.isRead
                      ? "bg-transparent"
                      : "bg-[#203F40]"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {!notification.isRead && (
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#A9C7A6]" />
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-[#D9D9D9]">
                        {getMessage(notification)}
                      </p>

                      {notification.status === "PENDING" ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={actionId !== null}
                            onClick={() =>
                              void handleAccept(notification)
                            }
                            className="rounded-md bg-[#84A98C] px-3 py-1.5 text-xs font-semibold text-[#14282C] hover:bg-[#A9C7A6] disabled:opacity-50"
                          >
                            Accept
                          </button>

                          <button
                            type="button"
                            disabled={actionId !== null}
                            onClick={() =>
                              void handleDecline(notification)
                            }
                            className="rounded-md border border-[#456F68] px-3 py-1.5 text-xs text-[#D9D9D9] hover:bg-white/10 disabled:opacity-50"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-[#A9C7A6]">
                          {notification.status === "ACCEPTED"
                            ? "Accepted"
                            : "Declined"}
                        </p>
                      )}

                      {!notification.isRead && (
                        <button
                          type="button"
                          disabled={actionId !== null}
                          onClick={() =>
                            void handleMarkAsRead(notification.id)
                          }
                          className="mt-3 text-xs text-[#A9C7A6] hover:underline disabled:opacity-50"
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

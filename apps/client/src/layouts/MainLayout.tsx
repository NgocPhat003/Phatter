import type { ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Feather,
  Compass,
  Bell,
  Hash,
  MessageSquare,
  Users,
  Bookmark,
  Moon,
  Sun,
  LogOut,
} from "lucide-react";
import styles from "./MainLayout.module.css";
import { useAuthStore } from "../store/useAuthStore";
import { useNotificationStore } from "../store/useNotificationStore";
import { useThemeStore } from "../store/useThemeStore";

interface MainLayoutProps {
  children: ReactNode;
  currentUser?: string | null;
  currentUserAvatar?: string | null;
  activeView?: "timeline" | "directory" | "profile" | "hashtags" | "messages" | "bookmarks" | "notifications";
  onLogout?: () => void;
  onOpenProfile?: (username: string) => void;
  onGoHome?: () => void;
  onOpenDirectory?: () => void;
  onOpenHashtags?: () => void;
  onOpenMessages?: () => void;
  onOpenBookmarks?: () => void;
  onOpenNotifications?: () => void;
  unreadMessagesCount?: number;
  unreadNotificationsCount?: number;
}

export const MainLayout = ({
  children,
  currentUser,
  currentUserAvatar,
  activeView,
  unreadMessagesCount,
  unreadNotificationsCount,
  onLogout,
  onOpenProfile,
  onGoHome,
  onOpenDirectory,
  onOpenHashtags,
  onOpenMessages,
  onOpenBookmarks,
  onOpenNotifications,
}: MainLayoutProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname;

  const storeUser = useAuthStore((s) => s.currentUser);
  const storeLogout = useAuthStore((s) => s.logout);
  const storeUnreadMessages = useNotificationStore((s) => s.unreadMessagesCount);
  const storeUnreadNotifs = useNotificationStore((s) => s.unreadNotificationsCount);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDarkMode = theme === "dark";

  const effectiveUsername =
    currentUser !== undefined ? currentUser : storeUser?.username || null;
  const effectiveAvatar =
    currentUserAvatar !== undefined ? currentUserAvatar : storeUser?.profilePictureUrl;
  const handleLogout = onLogout || storeLogout;
  const effectiveUnreadMessages = unreadMessagesCount ?? storeUnreadMessages;
  const effectiveUnreadNotifs = unreadNotificationsCount ?? storeUnreadNotifs;

  const currentActiveView =
    activeView !== undefined
      ? activeView
      : pathname === "/" || pathname === "/home"
      ? "timeline"
      : pathname.startsWith("/notifications")
      ? "notifications"
      : pathname.startsWith("/hashtags")
      ? "hashtags"
      : pathname.startsWith("/messages")
      ? "messages"
      : pathname.startsWith("/bookmarks")
      ? "bookmarks"
      : pathname.startsWith("/directory")
      ? "directory"
      : pathname.startsWith("/profile")
      ? "profile"
      : "timeline";

  return (
    <div className={styles.layoutContainer}>
      <aside className={styles.sidebar}>
        <div>
          <div
            className={styles.brand}
            title="Phatter"
            onClick={() => (onGoHome ? onGoHome() : navigate("/"))}
            style={{ cursor: "pointer" }}
          >
            <Feather size={24} />
            <span className={styles.brandText}>Phatter</span>
          </div>

          <nav className={styles.navLinks}>
            <button
              className={`${styles.navItem} ${
                currentActiveView === "timeline" ? styles.activeNavItem : ""
              }`}
              title="Timeline"
              data-testid="nav-timeline"
              onClick={() => (onGoHome ? onGoHome() : navigate("/"))}
            >
              <Compass size={20} />
              <span className={styles.navLabel}>Timeline</span>
            </button>
            <button
              className={`${styles.navItem} ${
                currentActiveView === "notifications" ? styles.activeNavItem : ""
              }`}
              title="Notifications"
              data-testid="nav-notifications"
              onClick={() => (onOpenNotifications ? onOpenNotifications() : navigate("/notifications"))}
            >
              <div className={styles.navIconWrapper}>
                <Bell size={20} />
                {effectiveUnreadNotifs > 0 && (
                  <span className={styles.unreadBadge}>
                    {effectiveUnreadNotifs > 99 ? "99+" : effectiveUnreadNotifs}
                  </span>
                )}
              </div>
              <span className={styles.navLabel}>Notifications</span>
            </button>
            <button
              className={`${styles.navItem} ${
                currentActiveView === "hashtags" ? styles.activeNavItem : ""
              }`}
              title="Hashtags"
              data-testid="nav-hashtags"
              onClick={() => (onOpenHashtags ? onOpenHashtags() : navigate("/hashtags"))}
            >
              <Hash size={20} />
              <span className={styles.navLabel}>Hashtags</span>
            </button>

            <button
              className={`${styles.navItem} ${
                currentActiveView === "messages" ? styles.activeNavItem : ""
              }`}
              title="Messages"
              data-testid="nav-messages"
              onClick={() => (onOpenMessages ? onOpenMessages() : navigate("/messages"))}
            >
              <div className={styles.navIconWrapper}>
                <MessageSquare size={20} />
                {effectiveUnreadMessages > 0 && (
                  <span className={styles.unreadBadge}>
                    {effectiveUnreadMessages > 99 ? "99+" : effectiveUnreadMessages}
                  </span>
                )}
              </div>
              <span className={styles.navLabel}>Messages</span>
            </button>
            <button
              className={`${styles.navItem} ${
                currentActiveView === "bookmarks" ? styles.activeNavItem : ""
              }`}
              title="Bookmarks"
              data-testid="nav-bookmarks"
              onClick={() => (onOpenBookmarks ? onOpenBookmarks() : navigate("/bookmarks"))}
            >
              <Bookmark size={20} />
              <span className={styles.navLabel}>Bookmarks</span>
            </button>
            <button
              className={`${styles.navItem} ${
                currentActiveView === "directory" ? styles.activeNavItem : ""
              }`}
              title="Directory"
              data-testid="nav-directory"
              onClick={() => (onOpenDirectory ? onOpenDirectory() : navigate("/directory"))}
            >
              <Users size={20} />
              <span className={styles.navLabel}>Directory</span>
            </button>
          </nav>
        </div>

        <div className={styles.sidebarBottom}>
          <button
            type="button"
            className={styles.utilityBtn}
            onClick={toggleTheme}
            title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-pressed={isDarkMode}
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
            <span className={styles.utilityLabel}>
              {isDarkMode ? "Light Mode" : "Dark Mode"}
            </span>
          </button>

          <button
            className={styles.utilityBtn}
            onClick={handleLogout}
            title="Log Out"
            data-testid="nav-logout"
          >
            <LogOut size={18} />
            <span className={styles.utilityLabel}>Log Out</span>
          </button>

          {effectiveUsername && (
            <div
              className={styles.userCard}
              title={`View @${effectiveUsername}'s profile`}
              onClick={() => (onOpenProfile ? onOpenProfile(effectiveUsername) : navigate(`/profile/${effectiveUsername}`))}
              style={{ cursor: "pointer" }}
            >
              <div className={styles.userInitialAvatar}>
                {effectiveAvatar ? (
                  <img
                    src={effectiveAvatar}
                    alt={effectiveUsername}
                    className={styles.avatarImg}
                  />
                ) : (
                  effectiveUsername.slice(0, 1).toUpperCase()
                )}
              </div>
              <span className={styles.usernameDisplay}>{effectiveUsername}</span>
            </div>
          )}
        </div>
      </aside>

      <div className={styles.contentWrapper}>
        <main
          className={`${styles.mainFeedArea} ${
            currentActiveView === "messages" ? styles.messagesArea : ""
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
};
import { useState } from 'react';

function formatPointsLabel(count) {
  if (count === 1) return '1 punkt';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} punkty`;
  }
  return `${count} punktów`;
}

function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function MyRoutesPanel({
  user,
  routes,
  isLoading,
  error,
  onRetry,
  onLogin,
  onLoadRoute,
  onToggleVisibility,
  onDeleteRoute,
  isDarkMode,
  scrollbarClass,
}) {
  const [copiedId, setCopiedId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const textColor = isDarkMode ? '#e0e0e0' : '#333';
  const mutedColor = isDarkMode ? '#a0a0a0' : '#666';
  const borderColor = isDarkMode ? '#444' : '#ddd';
  const cardBorder = isDarkMode ? '#444' : '#ccc';
  const panelInsetBg = isDarkMode ? '#171717' : '#f1f3f5';
  const cardBg = isDarkMode ? '#2d2d2d' : '#fff';

  const handleCopyLink = async (routeId) => {
    const shareableLink = `${window.location.origin}/shared-route/${routeId}`;
    try {
      await navigator.clipboard.writeText(shareableLink);
      setCopiedId(routeId);
      setTimeout(() => {
        setCopiedId((prev) => (prev === routeId ? null : prev));
      }, 2000);
    } catch {
      alert(`Link do udostępnienia trasy:\n${shareableLink}`);
    }
  };

  const handleVisibilityClick = async (route) => {
    if (!onToggleVisibility) return;
    setTogglingId(route.id);
    try {
      await onToggleVisibility(route.id, !route.isPublic);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteClick = async (route) => {
    const confirmed = window.confirm(`Czy na pewno chcesz usunąć trasę „${route.name}”?`);
    if (!confirmed) return;

    setDeletingId(route.id);
    try {
      await onDeleteRoute(route.id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="routes-tab-panel" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          minHeight: '30px',
          margin: '0 0 10px 0',
          flexShrink: 0,
        }}
      >
        <h3 style={{ margin: 0, color: textColor, fontSize: '16px' }}>
          Moje trasy {user && !isLoading && !error ? `(${routes.length})` : ''}
        </h3>
        {user && (
          <button
            className="touch-btn"
            onClick={onRetry}
            disabled={isLoading}
            style={{
              background: 'none',
              border: `1px solid ${borderColor}`,
              color: textColor,
              borderRadius: '6px',
              padding: '5px 10px',
              fontSize: '12px',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              opacity: isLoading ? 0.6 : 1,
            }}
          >
            ↻ Odśwież
          </button>
        )}
      </div>

      <div
        className={`panel-scroll-box ${scrollbarClass}`}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          scrollbarGutter: 'stable',
          border: `1px solid ${borderColor}`,
          borderRadius: '8px',
          padding: '12px 10px',
          backgroundColor: panelInsetBg,
        }}
      >
        {!user ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '24px',
              boxSizing: 'border-box',
              gap: '14px',
            }}
          >
            <div style={{ fontSize: '14px', color: textColor, fontWeight: '600' }}>
              Wymagane logowanie
            </div>
            <div style={{ fontSize: '13px', color: mutedColor, lineHeight: '1.5', maxWidth: '320px' }}>
              Zaloguj się przez konto Google, aby zapisywać własne trasy i mieć do nich dostęp w bibliotece.
            </div>
            <button
              className="touch-btn"
              onClick={onLogin}
              style={{
                backgroundColor: '#4285F4',
                color: 'white',
                border: 'none',
                padding: '9px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '600',
              }}
            >
              Zaloguj się przez Google
            </button>
          </div>
        ) : isLoading ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              color: mutedColor,
              fontSize: '13px',
              padding: '20px',
              boxSizing: 'border-box',
            }}
          >
            Ładowanie zapisanych tras...
          </div>
        ) : error ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '20px',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ color: '#ff4d4d', fontSize: '13px', marginBottom: '12px' }}>{error}</div>
            <button
              className="touch-btn"
              onClick={onRetry}
              style={{
                padding: '7px 14px',
                backgroundColor: '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '600',
              }}
            >
              Spróbuj ponownie
            </button>
          </div>
        ) : routes.length === 0 ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              color: mutedColor,
              fontSize: '13px',
              lineHeight: '1.5',
              padding: '24px',
              boxSizing: 'border-box',
            }}
          >
            Nie masz jeszcze zapisanych tras.
            <br />
            Dodaj punkty w zakładce „Kreator” i kliknij „Zapisz”.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {routes.map((route) => {
              const pointsCount =
                typeof route.pointsCount === 'number'
                  ? route.pointsCount
                  : Array.isArray(route.waypoints)
                    ? route.waypoints.length
                    : 0;
              const isCopied = copiedId === route.id;
              const isDeleting = deletingId === route.id;
              const isToggling = togglingId === route.id;
              const isPublic = Boolean(route.isPublic);

              return (
                <div
                  key={route.id}
                  style={{
                    border: `1px solid ${cardBorder}`,
                    borderRadius: '8px',
                    padding: '12px 14px',
                    backgroundColor: cardBg,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '9px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <h4
                        style={{
                          margin: '0 0 4px 0',
                          fontSize: '15px',
                          color: textColor,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {route.name}
                      </h4>
                      <div style={{ fontSize: '12px', color: mutedColor, display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <span>📍 {formatPointsLabel(pointsCount)}</span>
                        <span>🕒 {formatDate(route.createdAt)}</span>
                      </div>
                    </div>

                    <button
                      className="touch-btn"
                      onClick={() => handleVisibilityClick(route)}
                      disabled={isToggling}
                      title={
                        isPublic
                          ? 'Trasa jest widoczna w zakładce „Odkrywaj”. Kliknij, aby ustawić jako prywatną.'
                          : 'Trasa jest prywatna. Kliknij, aby opublikować ją w zakładce „Odkrywaj”.'
                      }
                      style={{
                        flexShrink: 0,
                        padding: '4px 9px',
                        borderRadius: '999px',
                        border: `1px solid ${isPublic ? '#10b981' : borderColor}`,
                        backgroundColor: isPublic
                          ? isDarkMode
                            ? 'rgba(16, 185, 129, 0.16)'
                            : 'rgba(16, 185, 129, 0.12)'
                          : isDarkMode
                            ? '#242424'
                            : '#f1f3f5',
                        color: isPublic ? (isDarkMode ? '#34d399' : '#059669') : mutedColor,
                        fontSize: '11.5px',
                        fontWeight: '600',
                        cursor: isToggling ? 'not-allowed' : 'pointer',
                        opacity: isToggling ? 0.6 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      {isToggling ? '...' : isPublic ? '🌐 Publiczna' : '🔒 Prywatna'}
                    </button>
                  </div>

                  {route.description && (
                    <p
                      style={{
                        margin: 0,
                        fontSize: '12.5px',
                        color: textColor,
                        opacity: 0.88,
                        lineHeight: '1.4',
                      }}
                    >
                      {route.description}
                    </p>
                  )}

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      className="touch-btn"
                      onClick={() => onLoadRoute(route)}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        backgroundColor: '#007bff',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '12.5px',
                        fontWeight: '600',
                      }}
                    >
                      Wczytaj
                    </button>
                    <button
                      className="touch-btn"
                      onClick={() => handleCopyLink(route.id)}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        backgroundColor: isCopied ? '#059669' : '#10b981',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '12.5px',
                        fontWeight: '600',
                      }}
                    >
                      {isCopied ? 'Skopiowano ✓' : 'Udostępnij'}
                    </button>
                    <button
                      className="touch-btn"
                      onClick={() => handleDeleteClick(route)}
                      disabled={isDeleting}
                      style={{
                        padding: '7px 12px',
                        backgroundColor: 'transparent',
                        color: '#ff4d4d',
                        border: '1px solid #ff4d4d',
                        borderRadius: '6px',
                        cursor: isDeleting ? 'not-allowed' : 'pointer',
                        opacity: isDeleting ? 0.5 : 1,
                        fontSize: '12.5px',
                        fontWeight: '600',
                      }}
                    >
                      {isDeleting ? '...' : 'Usuń'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

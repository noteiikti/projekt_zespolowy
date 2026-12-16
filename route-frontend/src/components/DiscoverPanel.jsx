import { useState, useMemo } from 'react';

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

export default function DiscoverPanel({
  routes,
  isLoading,
  error,
  onRetry,
  onLoadRoute,
  isDarkMode,
  scrollbarClass,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const textColor = isDarkMode ? '#e0e0e0' : '#333';
  const mutedColor = isDarkMode ? '#a0a0a0' : '#666';
  const borderColor = isDarkMode ? '#444' : '#ddd';
  const cardBorder = isDarkMode ? '#444' : '#ccc';
  const panelInsetBg = isDarkMode ? '#171717' : '#f1f3f5';
  const cardBg = isDarkMode ? '#2d2d2d' : '#fff';

  const filteredRoutes = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return routes;
    return routes.filter((route) => (route.name || '').toLowerCase().includes(query));
  }, [routes, searchTerm]);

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

  return (
    <div className="routes-tab-panel" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          minHeight: '30px',
          margin: '0 0 8px 0',
          flexShrink: 0,
        }}
      >
        <h3 style={{ margin: 0, color: textColor, fontSize: '16px' }}>
          Odkrywaj {!isLoading && !error ? `(${filteredRoutes.length})` : ''}
        </h3>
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
      </div>

      <div style={{ marginBottom: '10px', flexShrink: 0 }}>
        <input
          type="text"
          placeholder="Szukaj trasy po nazwie..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '8px 10px',
            borderRadius: '6px',
            border: `1px solid ${borderColor}`,
            backgroundColor: cardBg,
            color: textColor,
            fontSize: '13px',
          }}
        />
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
        {isLoading ? (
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
            Ładowanie publicznych tras...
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
        ) : filteredRoutes.length === 0 ? (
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
            {searchTerm.trim()
              ? 'Nie znaleziono tras pasujących do wyszukiwania.'
              : 'Brak opublikowanych tras. Bądź pierwszą osobą, która udostępni swoją trasę publicznie!'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {filteredRoutes.map((route) => {
              const pointsCount =
                typeof route.pointsCount === 'number'
                  ? route.pointsCount
                  : Array.isArray(route.waypoints)
                    ? route.waypoints.length
                    : 0;
              const isCopied = copiedId === route.id;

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
                    gap: '8px',
                  }}
                >
                  <div>
                    <h4
                      style={{
                        margin: '0 0 5px 0',
                        fontSize: '15px',
                        color: textColor,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {route.name}
                    </h4>

                    <div
                      style={{
                        fontSize: '12px',
                        color: mutedColor,
                        display: 'flex',
                        gap: '10px',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                      }}
                    >
                      <span>👤 {route.authorName || 'Użytkownik'}</span>
                      <span>📍 {formatPointsLabel(pointsCount)}</span>
                      <span>🕒 {formatDate(route.createdAt)}</span>
                    </div>

                    {route.description && (
                      <p
                        style={{
                          margin: '7px 0 0 0',
                          fontSize: '12.5px',
                          color: textColor,
                          opacity: 0.88,
                          lineHeight: '1.4',
                        }}
                      >
                        {route.description}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}>
                    <button
                      className="touch-btn"
                      onClick={() => onLoadRoute(route)}
                      style={{
                        flex: 1.3,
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
                      Wczytaj na mapę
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

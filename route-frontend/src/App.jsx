import { useState, useEffect, useCallback, useRef } from 'react';
import { Reorder, motion } from 'framer-motion';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { useParams, useNavigate } from 'react-router-dom';
import MapComponent from './components/MapComponent';
import LocationCard, { CATEGORY_LABELS } from './components/LocationCard';
import MyRoutesPanel from './components/MyRoutesPanel';
import DiscoverPanel from './components/DiscoverPanel';
import { auth, googleProvider } from './firebase';

const API_BASE_URL = 'https://6m1l16l0-5000.euw.devtunnels.ms';
const DEFAULT_ROUTE_NAME = 'Moja trasa po Łodzi';

const TABS = [
  { id: 'creator', label: 'Kreator' },
  { id: 'library', label: 'Moje trasy' },
  { id: 'discover', label: 'Odkrywaj' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('creator');
  const [isSheetExpanded, setIsSheetExpanded] = useState(false);
  const [isCatalogCollapsed, setIsCatalogCollapsed] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const sheetScrollRef = useRef(null);
  const touchStartYRef = useRef(null);
  const justSwipedRef = useRef(false);

  const { id } = useParams();
  const navigate = useNavigate();

  const [selectedRoute, setSelectedRoute] = useState(() => {
    const savedRoute = localStorage.getItem('app-route');
    return savedRoute ? JSON.parse(savedRoute) : [];
  });

  const [routeName, setRouteName] = useState(() => {
    return localStorage.getItem('app-route-name') || '';
  });

  const [routeDescription, setRouteDescription] = useState(() => {
    return localStorage.getItem('app-route-description') || '';
  });

  const [isRoutePublic, setIsRoutePublic] = useState(false);

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('app-theme');
    return savedTheme
      ? savedTheme === 'dark'
      : Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSelectingOnMap, setIsSelectingOnMap] = useState(false);
  const [activeLocationId, setActiveLocationId] = useState(null);
  const [isSavingRoute, setIsSavingRoute] = useState(false);

  const [places, setPlaces] = useState([]);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(true);
  const [placesError, setPlacesError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [debouncedCatalogSearch, setDebouncedCatalogSearch] = useState('');
  const [reloadPlacesKey, setReloadPlacesKey] = useState(0);

  const [userRoutes, setUserRoutes] = useState([]);
  const [isLoadingUserRoutes, setIsLoadingUserRoutes] = useState(false);
  const [userRoutesError, setUserRoutesError] = useState(null);

  const [publicRoutes, setPublicRoutes] = useState([]);
  const [isLoadingPublicRoutes, setIsLoadingPublicRoutes] = useState(false);
  const [publicRoutesError, setPublicRoutesError] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserRoutes([]);
        setUserRoutesError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!id) return;

    const importRoute = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/routes/${id}`);
        const data = await response.json();

        if (data.success && data.route && Array.isArray(data.route.waypoints)) {
          setSelectedRoute(data.route.waypoints);
          setRouteName(data.route.name || '');
          setRouteDescription(data.route.description || '');
          setIsRoutePublic(false);
          setActiveLocationId(null);
          setActiveTab('creator');
          setIsSheetExpanded(false);
          navigate('/', { replace: true });
        } else {
          alert('Nie udało się zaimportować trasy. Link może być nieaktualny.');
          navigate('/', { replace: true });
        }
      } catch (error) {
        console.error('Błąd importowania trasy:', error);
        alert('Błąd połączenia z serwerem podczas importowania trasy.');
        navigate('/', { replace: true });
      }
    };

    importRoute();
  }, [id, navigate]);

  const fetchUserRoutes = useCallback(async () => {
    if (!user?.uid) return;

    setIsLoadingUserRoutes(true);
    setUserRoutesError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/routes/user/${encodeURIComponent(user.uid)}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data.success && Array.isArray(data.routes)) {
        setUserRoutes(data.routes);
      } else {
        throw new Error(data.error || 'Nieprawidłowa odpowiedź serwera');
      }
    } catch (error) {
      console.error('Błąd pobierania tras użytkownika:', error);
      setUserRoutesError('Nie udało się pobrać zapisanych tras. Sprawdź połączenie z serwerem.');
    } finally {
      setIsLoadingUserRoutes(false);
    }
  }, [user?.uid]);

  const fetchPublicRoutes = useCallback(async () => {
    setIsLoadingPublicRoutes(true);
    setPublicRoutesError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/routes/public`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data.success && Array.isArray(data.routes)) {
        setPublicRoutes(data.routes);
      } else {
        throw new Error(data.error || 'Nieprawidłowa odpowiedź serwera');
      }
    } catch (error) {
      console.error('Błąd pobierania publicznych tras:', error);
      setPublicRoutesError('Nie udało się pobrać publicznych tras. Sprawdź połączenie z serwerem.');
    } finally {
      setIsLoadingPublicRoutes(false);
    }
  }, []);

  useEffect(() => {
    if (user?.uid && activeTab === 'library') {
      fetchUserRoutes();
    }
  }, [user?.uid, activeTab, fetchUserRoutes]);

  useEffect(() => {
    if (activeTab === 'discover') {
      fetchPublicRoutes();
    }
  }, [activeTab, fetchPublicRoutes]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCatalogSearch(catalogSearch.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [catalogSearch]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchPlaces = async () => {
      setIsLoadingPlaces(true);
      setPlacesError(null);
      try {
        const params = new URLSearchParams();
        if (selectedCategory && selectedCategory !== 'all') {
          params.set('category', selectedCategory);
        }
        if (debouncedCatalogSearch) {
          params.set('q', debouncedCatalogSearch);
        }

        const queryString = params.toString();
        const url = `${API_BASE_URL}/api/places${queryString ? `?${queryString}` : ''}`;
        const response = await fetch(url, { signal: controller.signal });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        if (data.success && Array.isArray(data.places)) {
          const normalized = data.places.map((place) => ({
            ...place,
            image: place.photoUrl || null,
            hours: place.openingHours || '-',
          }));
          setPlaces(normalized);
        } else {
          throw new Error(data.error || 'Nieprawidłowa odpowiedź serwera');
        }
      } catch (error) {
        if (error.name === 'AbortError') return;
        console.error('Błąd pobierania miejsc z bazy:', error);
        setPlacesError('Nie udało się wczytać miejsc z bazy danych. Upewnij się, że backend działa.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingPlaces(false);
        }
      }
    };

    fetchPlaces();
    return () => controller.abort();
  }, [selectedCategory, debouncedCatalogSearch, reloadPlacesKey]);

  useEffect(() => {
    localStorage.setItem('app-route', JSON.stringify(selectedRoute));
  }, [selectedRoute]);

  useEffect(() => {
    localStorage.setItem('app-route-name', routeName);
  }, [routeName]);

  useEffect(() => {
    localStorage.setItem('app-route-description', routeDescription);
  }, [routeDescription]);

  useEffect(() => {
    localStorage.setItem('app-theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  const handleSheetTouchStart = (e) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleSheetTouchEnd = (e) => {
    if (touchStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const deltaY = endY - touchStartYRef.current;
    touchStartYRef.current = null;

    if (deltaY < -30) {
      justSwipedRef.current = true;
      setIsSheetExpanded(true);
      setTimeout(() => {
        justSwipedRef.current = false;
      }, 350);
    } else if (deltaY > 30) {
      justSwipedRef.current = true;
      setIsSheetExpanded(false);
      setTimeout(() => {
        justSwipedRef.current = false;
      }, 350);
    }
  };

  const handleSheetHeaderClick = () => {
    if (justSwipedRef.current) return;
    setIsSheetExpanded((prev) => !prev);
  };

  const handleSheetScroll = (e) => {
    const shouldShow = e.currentTarget.scrollTop > 200;
    setShowScrollTop((prev) => (prev === shouldShow ? prev : shouldShow));
  };

  const handleScrollSheetToTop = () => {
    sheetScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setUser(result.user);
    } catch (error) {
      console.error('Błąd autoryzacji:', error);
      alert('Logowanie przez Google nie powiodło się.');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
    } catch (error) {
      console.error('Błąd wylogowania:', error);
    }
  };

  const saveRouteRequest = async () => {
    const finalName = routeName.trim() || DEFAULT_ROUTE_NAME;
    const finalDescription = routeDescription.trim() || null;

    const response = await fetch(`${API_BASE_URL}/api/routes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        points: selectedRoute,
        userId: user.uid,
        email: user.email,
        userName: user.displayName || null,
        name: finalName,
        description: finalDescription,
        isPublic: isRoutePublic,
      }),
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Nie udało się zapisać trasy');
    }

    if (!routeName.trim()) {
      setRouteName(finalName);
    }

    if (data.route) {
      setUserRoutes((prev) => [data.route, ...prev]);
      if (data.route.isPublic) {
        setPublicRoutes((prev) => [data.route, ...prev]);
      }
    } else {
      fetchUserRoutes();
    }

    return data;
  };

  const handleSaveRoute = async () => {
    if (!user) {
      return alert('Zaloguj się przez Google, aby zapisać trasę.');
    }
    if (selectedRoute.length < 2) {
      return alert('Dodaj co najmniej dwa punkty, aby zapisać trasę.');
    }

    setIsSavingRoute(true);
    try {
      await saveRouteRequest();
      alert(
        isRoutePublic
          ? 'Trasa została zapisana i opublikowana w zakładce „Odkrywaj”.'
          : 'Trasa została zapisana w zakładce „Moje trasy”.'
      );
    } catch (error) {
      console.error('Błąd podczas zapisywania trasy:', error);
      alert(error.message || 'Nie udało się połączyć z serwerem.');
    } finally {
      setIsSavingRoute(false);
    }
  };

  const handleSaveAndShare = async () => {
    if (!user) {
      return alert('Zaloguj się przez Google, aby zapisać i udostępnić trasę.');
    }
    if (selectedRoute.length < 2) {
      return alert('Dodaj co najmniej dwa punkty do trasy!');
    }

    setIsSavingRoute(true);
    try {
      const data = await saveRouteRequest();
      const shareableLink = `${window.location.origin}/shared-route/${data.id}`;

      try {
        await navigator.clipboard.writeText(shareableLink);
        alert(`Trasa została zapisana, a link skopiowany do schowka 🔗\n\n${shareableLink}`);
      } catch {
        alert(`Trasa została zapisana. Skopiuj link:\n\n${shareableLink}`);
      }
    } catch (error) {
      console.error('Błąd sieci podczas zapisywania trasy:', error);
      alert(error.message || 'Nie udało się połączyć z serwerem.');
    } finally {
      setIsSavingRoute(false);
    }
  };

  const handleNewRoute = () => {
    if (selectedRoute.length > 0) {
      const confirmed = window.confirm('Czy na pewno chcesz wyczyścić obecną trasę i rozpocząć nową?');
      if (!confirmed) return;
    }

    setSelectedRoute([]);
    setRouteName('');
    setRouteDescription('');
    setIsRoutePublic(false);
    setActiveLocationId(null);
    window.dispatchEvent(new Event('close-map-popups'));
  };

  const handleLoadSavedRoute = (route, fromPublicFeed = false) => {
    const waypoints = Array.isArray(route.waypoints) ? route.waypoints : [];
    setSelectedRoute(waypoints);
    setRouteName(route.name || '');
    setRouteDescription(route.description || '');
    setIsRoutePublic(fromPublicFeed ? false : Boolean(route.isPublic));
    setActiveLocationId(null);
    window.dispatchEvent(new Event('close-map-popups'));
    setActiveTab('creator');
    setIsSheetExpanded(false);
  };

  const handleToggleRouteVisibility = async (routeId, nextIsPublic) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/routes/${routeId}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isPublic: nextIsPublic,
          userId: user?.uid,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Nie udało się zmienić widoczności trasy.');
      }

      setUserRoutes((prev) =>
        prev.map((route) =>
          route.id === routeId ? { ...route, isPublic: data.isPublic } : route
        )
      );

      if (!data.isPublic) {
        setPublicRoutes((prev) => prev.filter((route) => route.id !== routeId));
      }
    } catch (error) {
      console.error('Błąd zmiany widoczności trasy:', error);
      alert(error.message || 'Nie udało się połączyć z serwerem.');
    }
  };

  const handleDeleteSavedRoute = async (routeId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/routes/${routeId}`, {
        method: 'DELETE',
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Nie udało się usunąć trasy.');
      }

      setUserRoutes((prev) => prev.filter((r) => r.id !== routeId));
      setPublicRoutes((prev) => prev.filter((r) => r.id !== routeId));
    } catch (error) {
      console.error('Błąd usuwania trasy:', error);
      alert(error.message || 'Nie udało się połączyć z serwerem podczas usuwania trasy.');
    }
  };

  const toggleLocation = (location) => {
    setSelectedRoute((prevRoute) => {
      const isAlreadyAdded = prevRoute.some((loc) => loc.id === location.id);
      if (isAlreadyAdded) {
        if (activeLocationId === location.id) setActiveLocationId(null);
        return prevRoute.filter((loc) => loc.id !== location.id);
      }
      return [...prevRoute, location];
    });
  };

  const removeLocation = (locationId) => {
    if (activeLocationId === locationId) setActiveLocationId(null);
    setSelectedRoute((prev) => prev.filter((loc) => loc.id !== locationId));
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    try {
      const queryWithCity = `Łódź, ${searchQuery}`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(queryWithCity)}&viewbox=19.3,51.8,19.6,51.6&bounded=1&limit=5`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      setSearchResults(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Błąd wyszukiwania adresu:', error);
      setSearchResults([]);
    }
  };

  const handleAddFromSearch = (result) => {
    setSelectedRoute((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: result.display_name.split(',')[0],
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
        description: result.display_name,
        hours: '-',
      },
    ]);
    setIsModalOpen(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleMapSelect = (latlng) => {
    setSelectedRoute((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: 'Punkt na mapie',
        lat: latlng.lat,
        lng: latlng.lng,
        description: 'Dodano ręcznie',
        hours: '-',
      },
    ]);
    setIsSelectingOnMap(false);
  };

  const handleMapRouteUpdate = (leafletWaypoints) => {
    setSelectedRoute((prevRoute) => {
      const usedIds = new Set();

      const updatedRoute = leafletWaypoints.map((wp, index) => {
        const existing = prevRoute.find(
          (p) =>
            !usedIds.has(p.id) &&
            Math.abs(p.lat - wp.latLng.lat) < 0.001 &&
            Math.abs(p.lng - wp.latLng.lng) < 0.001
        );

        if (existing && !usedIds.has(existing.id)) {
          usedIds.add(existing.id);
          return existing;
        }

        const newId = `wp-${Date.now()}-${Math.random().toString(36).slice(2, 11)}-${index}`;
        usedIds.add(newId);

        return {
          id: newId,
          name: existing ? existing.name : 'Punkt pośredni',
          lat: wp.latLng.lat,
          lng: wp.latLng.lng,
          description: existing ? existing.description : 'Dodano przez przeciągnięcie trasy',
          hours: existing ? existing.hours : '-',
        };
      });

      const isDifferent =
        updatedRoute.length !== prevRoute.length ||
        updatedRoute.some((p, i) => p.id !== prevRoute[i]?.id);
      return isDifferent ? updatedRoute : prevRoute;
    });
  };

  const handleOptimizeRoute = async () => {
    if (selectedRoute.length < 3) {
      return alert('Do optymalizacji potrzebne są co najmniej 3 punkty!');
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/optimize-route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ points: selectedRoute }),
      });

      const data = await response.json();

      if (data.success) {
        setSelectedRoute(data.route);
        alert('Trasa została zoptymalizowana! 🪄');
      } else {
        alert(data.error || 'Błąd optymalizacji na serwerze.');
      }
    } catch (error) {
      console.error('Błąd żądania optymalizacji:', error);
      alert('Nie udało się połączyć z serwerem. Sprawdź, czy backend jest uruchomiony.');
    }
  };

  const appBg = isDarkMode ? '#121212' : '#fdfdfd';
  const sidebarBg = isDarkMode ? '#1e1e1e' : '#f8f9fa';
  const panelInsetBg = isDarkMode ? '#171717' : '#f1f3f5';
  const textColor = isDarkMode ? '#e0e0e0' : '#333';
  const mutedColor = isDarkMode ? '#a0a0a0' : '#666';
  const borderColor = isDarkMode ? '#444' : '#ddd';
  const scrollbarClass = `custom-scrollbar ${isDarkMode ? 'dark-scroll' : 'light-scroll'}`;

  const themeVars = {
    '--app-bg': appBg,
    '--sidebar-bg': sidebarBg,
    '--panel-inset-bg': panelInsetBg,
    '--text-color': textColor,
    '--muted-color': mutedColor,
    '--border-color': borderColor,
  };

  const activeTabLabel = TABS.find((t) => t.id === activeTab)?.label || 'Kreator';
  const canOptimize = selectedRoute.length >= 3;
  const canSaveOrShare = Boolean(user && selectedRoute.length >= 2 && !isSavingRoute);
  const canResetRoute =
    selectedRoute.length > 0 ||
    routeName.trim().length > 0 ||
    routeDescription.trim().length > 0 ||
    isRoutePublic;

  return (
    <div className="app-layout" style={themeVars}>
      <div className={`app-sidebar ${isSheetExpanded ? 'sheet-expanded' : ''}`}>
        <div
          className="sheet-mobile-header"
          onClick={handleSheetHeaderClick}
          onTouchStart={handleSheetTouchStart}
          onTouchEnd={handleSheetTouchEnd}
        >
          <div className="sheet-handle-bar" />
          <div className="sheet-header-row">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: '700',
                  color: textColor,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                Twoja trasa ({selectedRoute.length})
              </div>
              <div
                style={{
                  fontSize: '12px',
                  color: mutedColor,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {routeName.trim() ? `${activeTabLabel} • ${routeName.trim()}` : `Zakładka: ${activeTabLabel}`}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              {!isSheetExpanded && canOptimize && (
                <button
                  className="touch-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOptimizeRoute();
                  }}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: isDarkMode ? '#e0e0e0' : '#333',
                    color: isDarkMode ? '#121212' : '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Optymalizuj trasę
                </button>
              )}
              <button
                className="touch-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSheetExpanded((prev) => !prev);
                }}
                style={{
                  padding: '8px 12px',
                  backgroundColor: isDarkMode ? '#2d2d2d' : '#fff',
                  color: textColor,
                  border: `1px solid ${borderColor}`,
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                {isSheetExpanded ? 'Zwiń ▼' : 'Otwórz ▲'}
              </button>
            </div>
          </div>
        </div>

        <div className="sheet-body">
          <motion.div
            ref={sheetScrollRef}
            onScroll={handleSheetScroll}
            layoutScroll
            className={`sheet-scroll-content ${scrollbarClass}`}
          >
            <div
              className="desktop-title-row"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '12px',
                flexShrink: 0,
              }}
            >
              <h2 style={{ color: textColor, margin: 0, fontSize: '21px' }}>Optymalizator tras</h2>
              <button
                className="touch-btn"
                onClick={() => setIsDarkMode(!isDarkMode)}
                title={isDarkMode ? 'Przełącz na jasny motyw' : 'Przełącz na ciemny motyw'}
                style={{
                  background: 'none',
                  border: `1px solid ${borderColor}`,
                  borderRadius: '6px',
                  padding: '6px 10px',
                  cursor: 'pointer',
                  color: textColor,
                }}
              >
                {isDarkMode ? '☀️' : '🌙'}
              </button>
            </div>

            <div
              className="profile-bar"
              style={{
                marginBottom: '12px',
                padding: '10px 14px',
                backgroundColor: isDarkMode ? '#2d2d2d' : '#fff',
                borderRadius: '8px',
                border: `1px solid ${borderColor}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexShrink: 0,
              }}
            >
              {user ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <img
                      className="profile-avatar"
                      src={user.photoURL}
                      alt="avatar"
                      referrerPolicy="no-referrer"
                      style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span
                        style={{
                          color: textColor,
                          fontSize: '13px',
                          fontWeight: '600',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {user.displayName}
                      </span>
                      <span className="profile-status-label" style={{ color: mutedColor, fontSize: '11px' }}>
                        Zalogowano
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <button
                      className="mobile-theme-btn"
                      onClick={() => setIsDarkMode(!isDarkMode)}
                      title={isDarkMode ? 'Przełącz na jasny motyw' : 'Przełącz na ciemny motyw'}
                      style={{
                        background: 'none',
                        border: `1px solid ${borderColor}`,
                        borderRadius: '6px',
                        padding: '4px 8px',
                        cursor: 'pointer',
                        color: textColor,
                      }}
                    >
                      {isDarkMode ? '☀️' : '🌙'}
                    </button>
                    <button
                      className="profile-logout-btn"
                      onClick={handleLogout}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#ff4d4d',
                        cursor: 'pointer',
                        fontSize: '13px',
                        fontWeight: '500',
                        padding: '4px 6px',
                        flexShrink: 0,
                      }}
                    >
                      Wyloguj
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="profile-guest-label" style={{ color: textColor, fontSize: '13px', minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Zapisuj swoje trasy
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <button
                      className="mobile-theme-btn"
                      onClick={() => setIsDarkMode(!isDarkMode)}
                      title={isDarkMode ? 'Przełącz na jasny motyw' : 'Przełącz na ciemny motyw'}
                      style={{
                        background: 'none',
                        border: `1px solid ${borderColor}`,
                        borderRadius: '6px',
                        padding: '4px 8px',
                        cursor: 'pointer',
                        color: textColor,
                      }}
                    >
                      {isDarkMode ? '☀️' : '🌙'}
                    </button>
                    <button
                      className="profile-login-btn"
                      onClick={handleGoogleLogin}
                      style={{
                        backgroundColor: '#4285F4',
                        color: 'white',
                        border: 'none',
                        padding: '7px 12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '12.5px',
                        fontWeight: '600',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      Zaloguj się przez Google
                    </button>
                  </div>
                </>
              )}
            </div>

            <div
              className="tabs-bar"
              style={{
                display: 'flex',
                gap: '6px',
                padding: '4px',
                marginBottom: '12px',
                borderRadius: '8px',
                backgroundColor: panelInsetBg,
                border: `1px solid ${borderColor}`,
                flexShrink: 0,
              }}
            >
              {TABS.map((tab) => {
                const isActiveTab = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    className="tab-switch-btn"
                    onClick={() => {
                      setActiveTab(tab.id);
                      sheetScrollRef.current?.scrollTo({ top: 0 });
                      setShowScrollTop(false);
                    }}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: '600',
                      backgroundColor: isActiveTab ? (isDarkMode ? '#2d2d2d' : '#fff') : 'transparent',
                      color: isActiveTab ? textColor : mutedColor,
                      boxShadow: isActiveTab ? '0 1px 3px rgba(0,0,0,0.12)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'creator' && (
              <>
                <div
                  className="creator-catalog-section"
                  style={{
                    flex: isCatalogCollapsed ? '0 0 auto' : '1.1 1 0',
                    minHeight: 0,
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    className="catalog-header-row"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      minHeight: '28px',
                      margin: isCatalogCollapsed ? '0' : '0 0 6px 0',
                      flexShrink: 0,
                    }}
                  >
                    <h3 style={{ color: textColor, margin: 0, fontSize: '15.5px' }}>
                      Katalog {!isLoadingPlaces && !placesError ? `(${places.length})` : ''}
                    </h3>
                    <button
                      className="catalog-toggle-btn"
                      onClick={() => setIsCatalogCollapsed((prev) => !prev)}
                      title={isCatalogCollapsed ? 'Rozwiń katalog miejsc' : 'Zwiń katalog miejsc'}
                      style={{
                        background: isDarkMode ? '#2d2d2d' : '#fff',
                        border: `1px solid ${borderColor}`,
                        color: textColor,
                        borderRadius: '6px',
                        padding: '4px 10px',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      {isCatalogCollapsed ? 'Rozwiń ▼' : 'Zwiń ▲'}
                    </button>
                  </div>

                  {!isCatalogCollapsed && (
                    <>
                      <div
                        className="catalog-filters-row"
                        style={{ display: 'flex', gap: '8px', marginBottom: '8px', flexShrink: 0 }}
                      >
                    <input
                      className="catalog-search-input"
                      type="text"
                      placeholder="Szukaj w katalogu..."
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: '7px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${borderColor}`,
                        backgroundColor: isDarkMode ? '#2d2d2d' : '#fff',
                        color: textColor,
                        fontSize: '13px',
                      }}
                    />
                    <select
                      className="catalog-category-select"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      style={{
                        width: '185px',
                        flexShrink: 0,
                        padding: '7px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${borderColor}`,
                        backgroundColor: isDarkMode ? '#2d2d2d' : '#fff',
                        color: textColor,
                        fontSize: '13px',
                        cursor: 'pointer',
                      }}
                    >
                      {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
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
                      padding: '10px 8px 2px 10px',
                      backgroundColor: panelInsetBg,
                    }}
                  >
                    {isLoadingPlaces ? (
                      <div
                        style={{
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textAlign: 'center',
                          color: mutedColor,
                          fontSize: '13px',
                          padding: '16px',
                          boxSizing: 'border-box',
                        }}
                      >
                        Ładowanie miejsc z bazy danych...
                      </div>
                    ) : placesError ? (
                      <div
                        style={{
                          height: '100%',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '14px',
                          textAlign: 'center',
                          boxSizing: 'border-box',
                        }}
                      >
                        <div style={{ color: '#ff4d4d', fontSize: '13px', marginBottom: '10px' }}>{placesError}</div>
                        <button
                          className="touch-btn"
                          onClick={() => setReloadPlacesKey((k) => k + 1)}
                          style={{
                            padding: '6px 12px',
                            backgroundColor: '#007bff',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '12px',
                          }}
                        >
                          Spróbuj ponownie
                        </button>
                      </div>
                    ) : places.length === 0 ? (
                      <div
                        style={{
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textAlign: 'center',
                          color: mutedColor,
                          fontSize: '13px',
                          padding: '16px',
                          boxSizing: 'border-box',
                        }}
                      >
                        Brak miejsc spełniających kryteria.
                      </div>
                    ) : (
                      places.map((loc) => (
                        <LocationCard
                          key={loc.id}
                          loc={loc}
                          isAdded={selectedRoute.some((r) => r.id === loc.id)}
                          onToggle={toggleLocation}
                          isDarkMode={isDarkMode}
                        />
                      ))
                    )}
                  </div>
                    </>
                  )}
                </div>

                <button
                  className="touch-btn"
                  onClick={() => setIsModalOpen(true)}
                  style={{
                    margin: '9px 0 11px 0',
                    padding: '9px 12px',
                    width: '100%',
                    backgroundColor: '#007bff',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    fontSize: '13px',
                    flexShrink: 0,
                  }}
                >
                  ➕ Znajdź lub dodaj punkt
                </button>

                <div
                  className="creator-route-section"
                  style={{ flex: '1.05 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      minHeight: '28px',
                      margin: '0 0 6px 0',
                      flexShrink: 0,
                      gap: '8px',
                    }}
                  >
                    <h3 style={{ margin: 0, color: textColor, fontSize: '15.5px' }}>
                      Twoja trasa ({selectedRoute.length})
                    </h3>

                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <button
                        className="touch-btn"
                        onClick={handleNewRoute}
                        disabled={!canResetRoute}
                        title="Wyczyść punkty i rozpocznij nową trasę"
                        style={{
                          backgroundColor: 'transparent',
                          color: textColor,
                          border: `1px solid ${borderColor}`,
                          padding: '5px 10px',
                          borderRadius: '6px',
                          cursor: canResetRoute ? 'pointer' : 'not-allowed',
                          opacity: canResetRoute ? 1 : 0.45,
                          fontSize: '12px',
                          fontWeight: '600',
                          transition: 'opacity 0.2s ease',
                        }}
                      >
                        Nowa trasa
                      </button>
                      <button
                        className="touch-btn"
                        onClick={handleSaveAndShare}
                        title={
                          !user
                            ? 'Zaloguj się, aby udostępnić trasę'
                            : selectedRoute.length < 2
                              ? 'Dodaj co najmniej 2 punkty'
                              : 'Zapisz i skopiuj link do trasy'
                        }
                        style={{
                          backgroundColor: '#10b981',
                          color: 'white',
                          border: 'none',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          cursor: canSaveOrShare ? 'pointer' : 'not-allowed',
                          opacity: canSaveOrShare ? 1 : 0.45,
                          fontSize: '12px',
                          fontWeight: '600',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'opacity 0.2s ease',
                        }}
                      >
                        🔗 Udostępnij
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', marginBottom: '6px', flexShrink: 0 }}>
                    <input
                      type="text"
                      placeholder="Nazwa trasy (np. Spacer po centrum)..."
                      value={routeName}
                      onChange={(e) => setRouteName(e.target.value)}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: '7px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${borderColor}`,
                        backgroundColor: isDarkMode ? '#2d2d2d' : '#fff',
                        color: textColor,
                        fontSize: '13px',
                      }}
                    />
                    <button
                      className="touch-btn"
                      onClick={handleSaveRoute}
                      title={
                        !user
                          ? 'Zaloguj się, aby zapisać trasę'
                          : selectedRoute.length < 2
                            ? 'Dodaj co najmniej 2 punkty, aby zapisać trasę'
                            : 'Zapisz trasę w bibliotece'
                      }
                      style={{
                        padding: '7px 14px',
                        backgroundColor: '#007bff',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: canSaveOrShare ? 'pointer' : 'not-allowed',
                        opacity: canSaveOrShare ? 1 : 0.45,
                        fontSize: '13px',
                        fontWeight: '600',
                        flexShrink: 0,
                        transition: 'opacity 0.2s ease',
                      }}
                    >
                      {isSavingRoute ? 'Zapisywanie...' : 'Zapisz'}
                    </button>
                  </div>

                  <div
                    className="route-publish-row"
                    style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'center',
                      marginBottom: '8px',
                      flexShrink: 0,
                    }}
                  >
                    <input
                      type="text"
                      placeholder="Krótki opis trasy (opcjonalnie)..."
                      value={routeDescription}
                      onChange={(e) => setRouteDescription(e.target.value)}
                      style={{
                        flex: 1,
                        minWidth: '150px',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${borderColor}`,
                        backgroundColor: isDarkMode ? '#2d2d2d' : '#fff',
                        color: textColor,
                        fontSize: '12.5px',
                      }}
                    />
                    <label
                      className="touch-btn"
                      title="Opublikuj trasę w publicznej zakładce „Odkrywaj”"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '12px',
                        color: textColor,
                        cursor: 'pointer',
                        userSelect: 'none',
                        flexShrink: 0,
                        padding: '5px 9px',
                        boxSizing: 'border-box',
                        borderRadius: '6px',
                        border: `1px solid ${isRoutePublic ? '#10b981' : borderColor}`,
                        backgroundColor: isRoutePublic
                          ? isDarkMode
                            ? 'rgba(16, 185, 129, 0.16)'
                            : 'rgba(16, 185, 129, 0.1)'
                          : isDarkMode
                            ? '#2d2d2d'
                            : '#fff',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isRoutePublic}
                        onChange={(e) => setIsRoutePublic(e.target.checked)}
                        style={{ margin: 0, cursor: 'pointer', accentColor: '#10b981', width: '16px', height: '16px' }}
                      />
                      <span>Udostępnij publicznie</span>
                    </label>
                  </div>

                  <motion.div
                    layoutScroll
                    className={`panel-scroll-box ${scrollbarClass}`}
                    style={{
                      flex: 1,
                      minHeight: 0,
                      overflowY: 'auto',
                      overflowX: 'hidden',
                      scrollbarGutter: 'stable',
                      border: `1px solid ${borderColor}`,
                      borderRadius: '8px',
                      padding: '10px 8px 10px 10px',
                      backgroundColor: panelInsetBg,
                    }}
                  >
                    {selectedRoute.length === 0 ? (
                      <div
                        style={{
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textAlign: 'center',
                          color: isDarkMode ? '#8c8c8c' : '#777',
                          fontSize: '13px',
                          lineHeight: '1.5',
                          padding: '16px',
                          boxSizing: 'border-box',
                        }}
                      >
                        Twoja trasa jest pusta.
                        <br />
                        Dodaj miejsca z katalogu powyżej lub wskaż własny punkt.
                      </div>
                    ) : (
                      <Reorder.Group
                        axis="y"
                        values={selectedRoute}
                        onReorder={setSelectedRoute}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                          padding: 0,
                          margin: 0,
                          listStyle: 'none',
                        }}
                      >
                        {selectedRoute.map((loc, index) => {
                          const isActive = activeLocationId === loc.id;
                          const placeholderImg = isDarkMode
                            ? 'https://placehold.co/100x150/2d2d2d/666666?text=📍'
                            : 'https://placehold.co/100x150/f0f0f0/a0a0a0?text=📍';
                          const bgImage = loc.photoUrl || loc.image || placeholderImg;
                          const subtitle = loc.address || loc.description || '';

                          return (
                            <Reorder.Item
                              key={loc.id}
                              value={loc}
                              onDragStart={() => {
                                setActiveLocationId(loc.id);
                                window.dispatchEvent(new Event('close-map-popups'));
                              }}
                              onClick={() => {
                                setActiveLocationId(isActive ? null : loc.id);
                                window.dispatchEvent(new Event('close-map-popups'));
                              }}
                              whileDrag={{
                                scale: 1.01,
                                boxShadow: isDarkMode
                                  ? '0 8px 20px rgba(0,0,0,0.5)'
                                  : '0 8px 20px rgba(0,0,0,0.15)',
                                cursor: 'grabbing',
                              }}
                              style={{
                                backgroundColor: isDarkMode
                                  ? isActive ? '#383838' : '#2d2d2d'
                                  : isActive ? '#e6f2ff' : '#fff',
                                border: `1px solid ${isActive ? '#007bff' : isDarkMode ? '#444' : '#ccc'}`,
                                cursor: 'grab',
                                color: textColor,
                                borderRadius: '6px',
                                display: 'flex',
                                alignItems: 'stretch',
                                overflow: 'hidden',
                                userSelect: 'none',
                              }}
                            >
                              <div
                                style={{
                                  width: '56px',
                                  flexShrink: 0,
                                  backgroundImage: `url('${bgImage}')`,
                                  backgroundSize: 'cover',
                                  backgroundPosition: 'center',
                                  borderRight: `1px solid ${isDarkMode ? '#444' : '#ccc'}`,
                                  display: 'flex',
                                  alignItems: 'flex-start',
                                  justifyContent: 'flex-start',
                                  padding: '4px',
                                  boxSizing: 'border-box',
                                  pointerEvents: 'none',
                                }}
                              >
                                <span
                                  style={{
                                    backgroundColor: 'rgba(0,0,0,0.68)',
                                    color: '#fff',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    borderRadius: '4px',
                                    padding: '1px 5px',
                                  }}
                                >
                                  {index + 1}
                                </span>
                              </div>
                              <div
                                style={{
                                  flexGrow: 1,
                                  padding: '8px 10px',
                                  overflow: 'hidden',
                                  pointerEvents: 'none',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  justifyContent: 'center',
                                }}
                              >
                                <strong
                                  style={{
                                    fontSize: '13.5px',
                                    display: 'block',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {loc.name}
                                </strong>
                                {subtitle && (
                                  <div
                                    style={{
                                      fontSize: '11.5px',
                                      color: mutedColor,
                                      marginTop: '3px',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                  >
                                    {subtitle}
                                  </div>
                                )}
                              </div>
                              <button
                                className="touch-btn"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeLocation(loc.id);
                                }}
                                title="Usuń z trasy"
                                style={{
                                  width: '44px',
                                  minWidth: '44px',
                                  minHeight: '44px',
                                  flexShrink: 0,
                                  background: 'none',
                                  border: 'none',
                                  borderLeft: `1px solid ${isDarkMode ? '#444' : '#ccc'}`,
                                  color: '#ff4d4d',
                                  cursor: 'pointer',
                                  fontSize: '15px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                ✕
                              </button>
                            </Reorder.Item>
                          );
                        })}
                      </Reorder.Group>
                    )}
                  </motion.div>
                </div>
              </>
            )}

            {activeTab === 'library' && (
              <MyRoutesPanel
                user={user}
                routes={userRoutes}
                isLoading={isLoadingUserRoutes}
                error={userRoutesError}
                onRetry={fetchUserRoutes}
                onLogin={handleGoogleLogin}
                onLoadRoute={(route) => handleLoadSavedRoute(route, false)}
                onToggleVisibility={handleToggleRouteVisibility}
                onDeleteRoute={handleDeleteSavedRoute}
                isDarkMode={isDarkMode}
                scrollbarClass={scrollbarClass}
              />
            )}

            {activeTab === 'discover' && (
              <DiscoverPanel
                routes={publicRoutes}
                isLoading={isLoadingPublicRoutes}
                error={publicRoutesError}
                onRetry={fetchPublicRoutes}
                onLoadRoute={(route) => handleLoadSavedRoute(route, true)}
                isDarkMode={isDarkMode}
                scrollbarClass={scrollbarClass}
              />
            )}
          </motion.div>

          <button
            type="button"
            className={`mobile-scroll-top-btn ${showScrollTop && isSheetExpanded ? 'visible' : ''}`}
            onClick={handleScrollSheetToTop}
            aria-label="Przewiń na górę"
            title="Przewiń na górę"
            style={{
              bottom: activeTab === 'creator' ? '72px' : '16px',
            }}
          >
            ↑
          </button>

          {activeTab === 'creator' && (
            <div style={{ paddingTop: '12px', marginTop: '10px', borderTop: `1px solid ${borderColor}`, flexShrink: 0 }}>
              <button
                className="touch-btn"
                onClick={handleOptimizeRoute}
                disabled={!canOptimize}
                title={
                  canOptimize
                    ? 'Zoptymalizuj kolejność punktów trasy'
                    : 'Dodaj co najmniej 3 punkty, aby zoptymalizować trasę'
                }
                style={{
                  padding: '11px 12px',
                  width: '100%',
                  backgroundColor: isDarkMode ? '#e0e0e0' : '#333',
                  color: isDarkMode ? '#121212' : 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: canOptimize ? 'pointer' : 'not-allowed',
                  opacity: canOptimize ? 1 : 0.45,
                  fontWeight: 'bold',
                  fontSize: '14px',
                  transition: 'opacity 0.2s ease',
                }}
              >
                {canOptimize ? 'Optymalizuj trasę' : 'Optymalizuj trasę (min. 3 punkty)'}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="app-map-wrapper">
        {isSelectingOnMap && (
          <div
            style={{
              position: 'absolute',
              top: '16px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 1000,
              maxWidth: 'calc(100vw - 90px)',
              boxSizing: 'border-box',
              backgroundColor: '#333',
              color: 'white',
              padding: '10px 18px',
              borderRadius: '24px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              display: 'flex',
              gap: '12px',
              alignItems: 'center',
            }}
          >
            <span style={{ fontSize: '13px' }}>Kliknij miejsce na mapie, aby dodać punkt</span>
            <button
              className="touch-btn"
              onClick={() => setIsSelectingOnMap(false)}
              style={{
                backgroundColor: '#ff4d4d',
                border: 'none',
                color: 'white',
                padding: '6px 14px',
                borderRadius: '15px',
                cursor: 'pointer',
                flexShrink: 0,
                fontWeight: '600',
              }}
            >
              Anuluj
            </button>
          </div>
        )}

        <MapComponent
          routePoints={selectedRoute}
          isDarkMode={isDarkMode}
          isSelectingOnMap={isSelectingOnMap}
          onMapSelect={handleMapSelect}
          onMapRouteUpdate={handleMapRouteUpdate}
          activeLocationId={activeLocationId}
          setActiveLocationId={setActiveLocationId}
        />
      </div>

      {isModalOpen && (
        <div
          className="app-modal"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.6)',
            zIndex: 2000,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '12px',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              width: '450px',
              maxWidth: '100%',
              boxSizing: 'border-box',
              backgroundColor: sidebarBg,
              borderRadius: '10px',
              padding: '20px',
              border: `1px solid ${borderColor}`,
            }}
          >
            <h3 style={{ margin: '0 0 16px 0', color: textColor }}>Dodaj nowy punkt</h3>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
              <input
                type="text"
                placeholder="Wpisz adres w Łodzi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                style={{
                  flexGrow: 1,
                  minWidth: 0,
                  padding: '10px',
                  borderRadius: '6px',
                  border: `1px solid ${borderColor}`,
                  backgroundColor: isDarkMode ? '#2d2d2d' : '#fff',
                  color: textColor,
                }}
              />
              <button
                className="touch-btn"
                onClick={handleSearch}
                style={{
                  padding: '10px 16px',
                  backgroundColor: '#007bff',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  flexShrink: 0,
                }}
              >
                Szukaj
              </button>
            </div>
            <div
              className={scrollbarClass}
              style={{ maxHeight: '200px', overflowY: 'auto', paddingRight: '4px', marginBottom: '20px' }}
            >
              {searchResults.map((res, i) => (
                <div
                  key={i}
                  onClick={() => handleAddFromSearch(res)}
                  style={{
                    padding: '11px 10px',
                    borderBottom: `1px solid ${borderColor}`,
                    cursor: 'pointer',
                    color: textColor,
                    fontSize: '13.5px',
                  }}
                >
                  {res.display_name}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
              <button
                className="touch-btn"
                onClick={() => {
                  setIsModalOpen(false);
                  setIsSheetExpanded(false);
                  setIsSelectingOnMap(true);
                }}
                style={{
                  padding: '10px 15px',
                  backgroundColor: '#28a745',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: '600',
                }}
              >
                📍 Wskaż na mapie
              </button>
              <button
                className="touch-btn"
                onClick={() => setIsModalOpen(false)}
                style={{
                  padding: '10px 15px',
                  backgroundColor: 'transparent',
                  border: `1px solid ${borderColor}`,
                  color: textColor,
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: '600',
                }}
              >
                Zamknij
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';

export const CATEGORY_LABELS = {
  all: 'Wszystkie kategorie',
  'Streets & Squares': 'Ulice i place',
  'Architecture & Landmarks': 'Architektura i zabytki',
  'Culture & Museums': 'Kultura i muzea',
  'Parks & Nature': 'Parki i natura',
  'Food & Nightlife': 'Gastronomia i nocne życie',
  'Shopping & Entertainment': 'Zakupy i rozrywka',
};

export default function LocationCard({ loc, isAdded, onToggle, isDarkMode }) {
  const [isHovered, setIsHovered] = useState(false);

  const buttonContent = isAdded ? (isHovered ? '✕' : '✓') : '＋';
  const buttonBg = isAdded
    ? isHovered
      ? isDarkMode ? '#444' : '#e0e0e0'
      : isDarkMode ? '#222' : '#ffffff'
    : isDarkMode ? '#333' : '#f0f0f0';

  const textColor = isDarkMode ? '#e0e0e0' : '#333';
  const borderColor = isDarkMode ? '#444' : '#ccc';
  const mutedColor = isDarkMode ? '#a0a0a0' : '#666';

  const placeholderImg = isDarkMode
    ? 'https://placehold.co/100x150/2d2d2d/666666?text=📍'
    : 'https://placehold.co/100x150/f0f0f0/a0a0a0?text=📍';

  const imageUrl = loc.photoUrl || loc.image;
  const bgImage = imageUrl || placeholderImg;
  const hoursText = loc.openingHours || loc.hours || '-';
  const categoryLabel = loc.category ? (CATEGORY_LABELS[loc.category] || loc.category) : null;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        border: `1px solid ${borderColor}`,
        borderRadius: '6px',
        marginBottom: '12px',
        backgroundColor: isDarkMode ? '#2d2d2d' : '#fff',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: '105px',
          flexShrink: 0,
          backgroundImage: `url('${bgImage}')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          borderRight: `1px solid ${borderColor}`,
        }}
      />
      <div
        style={{
          flexGrow: 1,
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minWidth: 0,
        }}
      >
        <div>
          {categoryLabel && (
            <div
              style={{
                fontSize: '10px',
                fontWeight: '600',
                textTransform: 'uppercase',
                letterSpacing: '0.4px',
                color: isDarkMode ? '#60a5fa' : '#0066cc',
                marginBottom: '3px',
              }}
            >
              {categoryLabel}
            </div>
          )}
          <h4 style={{ margin: '0 0 5px 0', fontSize: '15px', color: textColor }}>{loc.name}</h4>
          <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: mutedColor, lineHeight: '1.4' }}>
            {loc.description}
          </p>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            fontSize: '11px',
            color: mutedColor,
            fontWeight: '500',
          }}
        >
          {loc.address && (
            <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              📍 {loc.address}
            </div>
          )}
          <div>🕒 {hoursText}</div>
        </div>
      </div>
      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={() => onToggle(loc)}
        title={isAdded ? 'Usuń z trasy' : 'Dodaj do trasy'}
        style={{
          width: '50px',
          flexShrink: 0,
          borderLeft: `1px solid ${borderColor}`,
          backgroundColor: buttonBg,
          color: textColor,
          fontSize: '20px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'background-color 0.2s ease',
        }}
      >
        <div
          style={{
            width: '28px',
            height: '28px',
            border: `1px solid ${isDarkMode ? '#888' : '#333'}`,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px',
          }}
        >
          {buttonContent}
        </div>
      </div>
    </div>
  );
}

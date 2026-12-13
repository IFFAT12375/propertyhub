import EmptyState from '../common/EmptyState.jsx'
import PropertyCard from './PropertyCard.jsx'

export default function PropertyGrid({
  properties,
  favoriteIds = [],
  onFavoriteToggle,
  emptyTitle,
  emptyDescription,
  emptyAction,
  variant = 'grid',
  activeId,
  onHover,
  className = '',
}) {
  if (properties.length === 0) {
    return (
      <EmptyState
        title={emptyTitle || 'No properties found'}
        description={emptyDescription || 'Try a different area, a wider price range, or fewer filters.'}
        action={emptyAction}
      />
    )
  }

  return (
    <div className={`property-grid property-grid--${variant} ${className}`}>
      {properties.map((property) => (
        <PropertyCard
          key={property.id}
          property={property}
          variant={variant}
          active={property.id === activeId}
          onHover={onHover}
          isFavorite={favoriteIds.includes(property.id)}
          onFavoriteToggle={onFavoriteToggle}
        />
      ))}
    </div>
  )
}

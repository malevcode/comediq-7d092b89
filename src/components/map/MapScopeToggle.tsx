import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import { MAP_SCOPES, type MapScope } from '@/utils/mapAudience';

/**
 * Tonight / This week / All mics, above the map, for comedians.
 *
 * Plain segmented text, per the brief and the brand: no pills, no capsule
 * behind the live option, no all-caps. The chosen one is Comediq blue with a
 * 2px rule under it; the others are grey text. That is the whole design.
 */
interface Props {
  value: MapScope;
  onChange: (next: MapScope) => void;
  /** The phone map is full bleed, so the toggle floats on its own white strip. */
  floating?: boolean;
}

export function MapScopeToggle({ value, onChange, floating = false }: Props) {
  return (
    <div
      role="tablist"
      aria-label="Which mics to show"
      className={
        floating
          ? 'pointer-events-auto flex items-center gap-5 rounded-full px-4 py-2 shadow-md'
          : 'flex items-center gap-5'
      }
      style={floating ? { background: v3colors.white } : undefined}
    >
      {MAP_SCOPES.map((scope) => {
        const isOn = scope.value === value;
        return (
          <button
            key={scope.value}
            type="button"
            role="tab"
            aria-selected={isOn}
            onClick={() => onChange(scope.value)}
            className="whitespace-nowrap pb-0.5 text-[14px] transition-colors"
            style={{
              ...V3_DISPLAY_STYLE,
              color: isOn ? v3colors.royal : v3colors.muted,
              borderBottom: `2px solid ${isOn ? v3colors.royal : 'transparent'}`,
            }}
          >
            {scope.label}
          </button>
        );
      })}
    </div>
  );
}

export default MapScopeToggle;

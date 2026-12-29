import { useState, useEffect, useRef } from "react";
import { Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { MicStatus, MicFrequency, FREQUENCY_LABELS } from "@/types/openMic";

export interface MicFilters {
  costRange: [number, number];
  timeOfDay: string[];
  borough: string;
  neighborhood: string;
  city: string;
  frequency?: MicFrequency | 'all';
  micStatus?: MicStatus | 'all';
  variety?: boolean;
}

interface MicFiltersProps {
  filters: MicFilters;
  onFiltersChange: (filters: MicFilters) => void;
  maxCost: number;
  boroughs: string[];
  /** Built from the mics actually in scope, so no option returns nothing. */
  neighborhoods: string[];
  cities: string[];
  /**
   * When set, the trigger uses these classes (the mic list's glass button
   * system) instead of its own colours, and shows "Filters on" in the on
   * state rather than a red dot.
   */
  triggerClassName?: string;
}

const STATUS_OPTIONS: { value: MicStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'verified', label: 'Verified / Legacy' },
  { value: 'trial', label: 'Trial (New)' },
];

const FREQUENCY_OPTIONS: { value: MicFrequency | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...Object.entries(FREQUENCY_LABELS).map(([value, label]) => ({ value: value as MicFrequency, label })),
];

export default function MicFilters({ filters, onFiltersChange, maxCost, boroughs, neighborhoods, cities, triggerClassName }: MicFiltersProps) {
  const [showFilters, setShowFilters] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setShowFilters(false);
      }
    };
    if (showFilters) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showFilters]);

  const timeSlots = [
    { id: "daytime", label: "Daytime (Before 5pm)", hours: [0, 17] },
    { id: "evening", label: "Evening (5-9pm)", hours: [17, 21] },
    { id: "late", label: "Late Night (9pm+)", hours: [21, 24] }
  ];

  const formatCostValue = (value: number) => {
    if (value === 0) return "Free";
    if (value <= 10) return `$${value}`;
    if (value <= 15) return "1 drink";
    if (value <= 20) return "2 drinks";
    return `$${value}`;
  };

  const toggleTimeSlot = (timeSlotId: string) => {
    const newTimeSlots = filters.timeOfDay.includes(timeSlotId)
      ? filters.timeOfDay.filter(id => id !== timeSlotId)
      : [...filters.timeOfDay, timeSlotId];
    onFiltersChange({ ...filters, timeOfDay: newTimeSlots });
  };

  const clearFilters = () => {
    onFiltersChange({
      costRange: [0, maxCost],
      timeOfDay: [],
      borough: "All",
      neighborhood: "All",
      city: filters.city,
      frequency: 'all',
      micStatus: 'all',
      variety: false,
    });
  };

  const hasActiveFilters = filters.costRange[0] > 0 || filters.costRange[1] < maxCost || filters.timeOfDay.length > 0 || filters.borough !== "All" || filters.neighborhood !== "All" || (filters.frequency && filters.frequency !== 'all') || (filters.micStatus && filters.micStatus !== 'all') || !!filters.variety;

  return (
    <div className="relative" ref={filterRef}>
      {triggerClassName ? (
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={triggerClassName}
          aria-expanded={showFilters}
          data-on={hasActiveFilters ? "true" : undefined}
        >
          <Filter aria-hidden="true" />
          <span>{hasActiveFilters ? "Filters on" : "Filter"}</span>
        </button>
      ) : (
      <Button
        onClick={() => setShowFilters(!showFilters)}
        variant="outline"
        size="sm"
        className={`flex items-center justify-center text-[11px] font-bold px-2 py-1 h-7 relative transition-all ${
          hasActiveFilters
            ? 'bg-white/30 border-0 text-[#1a5fb4] hover:bg-white/40 shadow-[0_20px_70px_rgba(2,10,30,0.16),0_8px_24px_rgba(2,10,30,0.08)] backdrop-blur-2xl dark:bg-[#102a53]/30 dark:!text-white dark:hover:bg-white/20 dark:hover:!text-white dark:shadow-[0_24px_80px_rgba(2,10,30,0.34)]'
            : 'bg-white/25 border-0 text-gray-600 hover:bg-white/35 shadow-[0_20px_70px_rgba(2,10,30,0.14),0_8px_24px_rgba(2,10,30,0.08)] backdrop-blur-2xl dark:bg-[#102a53]/20 dark:!text-white/90 dark:hover:bg-white/20 dark:hover:!text-white dark:shadow-[0_24px_80px_rgba(2,10,30,0.34)]'
        }`}
      >
        <span>Filter</span>
        {hasActiveFilters && (
          <Badge variant="destructive" className="absolute -top-1 -right-1 h-3 w-3 p-0 text-xs flex items-center justify-center">
            <span className="w-1 h-1 bg-white rounded-full"></span>
          </Badge>
        )}
      </Button>
      )}

      {showFilters && (
        <>
          <div
            className="fixed inset-3 rounded-md z-50 md:hidden"
            onClick={() => setShowFilters(false)}
          />

          <div className="fixed md:absolute left-1/2 -translate-x-1/2 md:translate-x-0 md:left-auto top-20 md:top-full md:right-0 md:mt-2 z-[9999] w-[92vw] max-w-sm md:w-72">
            <Card className="rounded-2xl border-[#07111f]/10 bg-white text-gray-800 shadow-[0_30px_100px_rgba(4,20,55,0.18),0_10px_32px_rgba(4,20,55,0.10)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#102a53] dark:text-white dark:shadow-[0_30px_100px_rgba(2,10,30,0.44),0_10px_32px_rgba(2,10,30,0.28)]">
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm text-gray-900 dark:text-white">Filter Open Mics</h3>
                  <Button
                    onClick={() => setShowFilters(false)}
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="space-y-3">
                  {/* Frequency + City Row */}
                  <div className="flex gap-2 items-end">
                    <div>
                      <label className="text-xs font-medium mb-1 block text-gray-600 dark:text-white/70">Frequency</label>
                      <select
                        value={filters.frequency || 'all'}
                        onChange={(e) => onFiltersChange({ ...filters, frequency: e.target.value as MicFrequency | 'all' })}
                        className="w-auto px-2 py-1 text-xs border border-gray-200 rounded-md bg-white text-gray-900 dark:border-white/10 dark:bg-[#102a53]/20 dark:text-white"
                      >
                        {FREQUENCY_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium mb-1 block text-gray-600 dark:text-white/70">City</label>
                      <select
                        value={filters.city}
                        onChange={(e) => onFiltersChange({ ...filters, city: e.target.value })}
                        className="w-auto px-2 py-1 text-xs border border-gray-200 rounded-md bg-white text-gray-900 dark:border-white/10 dark:bg-[#102a53]/20 dark:text-white"
                      >
                        {cities.map((city) => (
                          <option key={city} value={city}>{city}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Cost Filter */}
                  <div>
                    <label className="text-xs font-medium mb-2 block text-gray-600 dark:text-white/70">
                      Cost: {formatCostValue(filters.costRange[0])} - {formatCostValue(filters.costRange[1])}
                    </label>
                    <div className="px-1">
                      <Slider
                        value={filters.costRange}
                        onValueChange={(value) => onFiltersChange({ ...filters, costRange: value as [number, number] })}
                        max={maxCost}
                        min={0}
                        step={1}
                        className="w-full"
                      />
                    </div>
                  </div>

                  {/* Borough Filter. NYC only */}
                  {filters.city === "New York" && (
                  <div>
                    <label className="text-xs font-medium mb-1 block text-gray-600 dark:text-white/70">Borough</label>
                    <select
                      value={filters.borough}
                      onChange={(e) => onFiltersChange({ ...filters, borough: e.target.value })}
                      className="w-full px-2 py-1 text-xs border border-gray-200 rounded-md bg-white text-gray-900 dark:border-white/10 dark:bg-[#102a53]/20 dark:text-white"
                    >
                      {boroughs.map((borough) => (
                        <option key={borough} value={borough}>{borough}</option>
                      ))}
                    </select>
                  </div>
                  )}

                  {/* Neighbourhood, below borough and narrowed by it. Hidden
                      when the borough in play has only one, since a dropdown
                      with a single choice is furniture. */}
                  {filters.city === "New York" && neighborhoods.length > 2 && (
                  <div>
                    <label className="text-xs font-medium mb-1 block text-gray-600 dark:text-white/70">Neighborhood</label>
                    <select
                      value={filters.neighborhood}
                      onChange={(e) => onFiltersChange({ ...filters, neighborhood: e.target.value })}
                      className="w-full px-2 py-1 text-xs border border-gray-200 rounded-md bg-white text-gray-900 dark:border-white/10 dark:bg-[#102a53]/20 dark:text-white"
                    >
                      {neighborhoods.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                  )}

                  {/* Variety / mixed mics: comedy plus other acts */}
                  <div>
                    <label className="text-xs font-medium mb-1 block text-gray-600 dark:text-white/70">Mic Type</label>
                    <Button
                      onClick={() => onFiltersChange({ ...filters, variety: !filters.variety })}
                      variant="outline"
                      size="sm"
                      className={`w-full text-xs h-7 px-1 ${
                        filters.variety
                          ? 'bg-[#1a5fb4]/10 border-[#1a5fb4]/30 text-[#1a5fb4] hover:bg-[#1a5fb4]/20 dark:bg-[#102a53]/30 dark:border-white/20 dark:text-white dark:hover:bg-white/20'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10'
                      }`}
                    >
                      Variety / mixed mics only
                    </Button>
                  </div>

                  {/* Time of Day Filter */}
                  <div>
                    <label className="text-xs font-medium mb-1 block text-gray-600 dark:text-white/70">Time of Day</label>
                    <div className="grid grid-cols-3 gap-1">
                      {timeSlots.map((slot) => {
                        const active = filters.timeOfDay.includes(slot.id);
                        const short = slot.id === 'daytime' ? 'Day' : slot.id === 'evening' ? 'Eve' : 'Late';
                        return (
                          <Button
                            key={slot.id}
                            onClick={() => toggleTimeSlot(slot.id)}
                            variant="outline"
                            size="sm"
                            className={`text-xs h-7 px-1 ${
                              active
                                ? 'bg-[#1a5fb4]/10 border-[#1a5fb4]/30 text-[#1a5fb4] hover:bg-[#1a5fb4]/20 dark:bg-[#102a53]/30 dark:border-white/20 dark:text-white dark:hover:bg-white/20'
                                : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10'
                            }`}
                          >
                            {short}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {hasActiveFilters && (
                  <div className="mt-3 pt-2 border-t border-border">
                    <Button
                      onClick={clearFilters}
                      variant="outline"
                      size="sm"
                      className="w-full text-xs h-7"
                    >
                      Clear All Filters
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

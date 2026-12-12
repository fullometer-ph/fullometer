import React, { useState } from 'react';
import { RouteQueueComposite, OccupancyStatus } from '../../types';
import { useApp } from '../../context/AppContext';
import { OccupancyBadge } from '../Common/OccupancyBadge';
import { VisualizerBar } from '../Common/VisualizerBar';
import { ArrowRight, Star } from 'lucide-react';

interface RouteQueueCardProps {
  composite: RouteQueueComposite;
  onOpenReportModal: (routeId: string) => void;
  onOpenDetailsModal: (composite: RouteQueueComposite) => void;
}

const RouteQueueCardInner: React.FC<RouteQueueCardProps> = ({
  composite,
  onOpenReportModal,
  onOpenDetailsModal,
}) => {
  const { route, activeQueue, activeVehicle, confidenceScore } = composite;
  const {
    submitOccupancyReport,
    authSession,
    favoriteRouteIds,
    toggleFavoriteRoute,
  } = useApp();
  const isFavorited = authSession?.role === 'Commuter' && favoriteRouteIds.includes(route.route_id);
  const [quickReportToast, setQuickReportToast] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  const maxCapacity = activeVehicle?.max_passenger_capacity || 18;
  const currentCount = activeQueue?.current_passenger_count || 0;
  const currentStatus = activeQueue?.current_occupancy_status || 'Maluwag';
  const bayNumber = activeQueue?.bay_number || 1;

  const handleQuickTapOccupancy = (status: OccupancyStatus) => {
    const result = submitOccupancyReport(route.route_id, status);
    setQuickReportToast({ text: result.message, isError: !result.success });
    setTimeout(() => {
      setQuickReportToast(null);
    }, 3200);
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E3EEF1] p-4 sm:p-5 flex flex-col justify-between space-y-4">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-[#0A5A70]">
              <span>{route.is_passing_corridor ? 'Passing Jeepney' : 'Origin Terminal'}</span>
              {route.route_code && (
                <>
                  <span className="text-[#CBDCE1]" aria-hidden="true">·</span>
                  <span>{route.route_code}</span>
                </>
              )}
            </div>
            <h3 className="text-[16px] font-semibold text-[#0B3C4C] leading-snug">
              {route.route_name}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleFavoriteRoute(route.route_id)}
              aria-label={isFavorited ? 'Remove favorite route' : 'Save favorite route'}
              className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition cursor-pointer shrink-0 ${
                isFavorited
                  ? 'bg-[#FEF7E6] border-[#F5B53D] text-[#92400E]'
                  : 'bg-white border-[#E3EEF1] text-[#3F5F6B] hover:border-[#0A5A70]'
              }`}
            >
              <Star className={`w-4 h-4 ${isFavorited ? 'fill-[#F5B53D]' : ''}`} aria-hidden="true" />
            </button>
            <OccupancyBadge status={currentStatus} size="md" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#3F5F6B] tabular-nums">
          <span>Fare ₱{route.base_fare} (Disc. ₱{route.student_discount_fare})</span>
          <span aria-hidden="true">·</span>
          <span>~{route.estimated_transit_minutes} min</span>
          <span aria-hidden="true">·</span>
          <span>{route.distance_km} km</span>
        </div>
      </div>

      <div className="space-y-3">
        <VisualizerBar
          currentCount={currentCount}
          maxCapacity={maxCapacity}
          status={currentStatus}
        />

        <div className="grid grid-cols-3 gap-2">
          {(['Maluwag', 'Kalahati', 'Puno'] as OccupancyStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleQuickTapOccupancy(st)}
              className="min-h-[44px] px-2 rounded-xl text-[13px] font-semibold border border-[#E3EEF1] bg-[#F6FAFB] hover:bg-[#EAF6F8] text-[#0B3C4C] transition cursor-pointer"
            >
              {st}
            </button>
          ))}
        </div>

        {quickReportToast && (
          <p
            className={`text-[13px] font-medium px-3 py-2 rounded-xl border ${
              quickReportToast.isError
                ? 'bg-[#FEF7E6] text-[#92400E] border-[#FDE68A]'
                : 'bg-[#EAFBF0] text-[#166534] border-[#BBF7D0]'
            }`}
          >
            {quickReportToast.text}
          </p>
        )}

        <p className="text-[13px] text-[#3F5F6B]">
          {confidenceScore.text}
        </p>
      </div>

      <div className="pt-2 border-t border-[#E3EEF1] flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onOpenReportModal(route.route_id)}
          className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#0A5A70] text-[#0A5A70] hover:bg-[#EAF6F8] text-[14px] font-semibold transition cursor-pointer"
        >
          Report seats
        </button>

        <button
          type="button"
          onClick={() => onOpenDetailsModal(composite)}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#E3EEF1] hover:border-[#0A5A70] text-[#0B3C4C] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition"
        >
          <span>Route info</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export const RouteQueueCard = React.memo(RouteQueueCardInner);

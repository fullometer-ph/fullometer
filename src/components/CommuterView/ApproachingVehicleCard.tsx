import React from 'react';
import { Queue_Entry, Route, Vehicle, RouteQueueComposite } from '../../types';
import { RideCard } from './RideCard';

interface ApproachingVehicleCardProps {
  queueEntry: Queue_Entry;
  vehicle?: Vehicle;
  route: Route;
  queueOrder: number;
  currentTimeMs: number;
  updatedAgoText?: string;
  confidenceInfo?: RouteQueueComposite['confidenceScore'];
  isClosest?: boolean;
  distanceToUserMeters?: number;
  etaToUserMinutes?: number;
  onOpenExactReport: (routeId: string, queueId?: string) => void;
}

export const ApproachingVehicleCard: React.FC<ApproachingVehicleCardProps> = ({
  onOpenExactReport,
  ...rest
}) => {
  return <RideCard {...rest} onReportSeats={onOpenExactReport} />;
};

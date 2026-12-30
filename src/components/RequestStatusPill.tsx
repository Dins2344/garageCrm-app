import React from 'react';
import { requestStatusLabel } from '../utils/changeRequests';
import Badge from './Badge';

/** The list and the detail screen show a request's status the same way. */
export default function RequestStatusPill({ status }: { status: string }) {
  return <Badge status={status} label={requestStatusLabel(status)} />;
}

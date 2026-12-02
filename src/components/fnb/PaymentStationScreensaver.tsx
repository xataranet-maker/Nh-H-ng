import React from 'react';
import { TeaCommercialScreensaver } from '../common/TeaCommercialScreensaver';

interface PaymentStationScreensaverProps {
  now: Date;
  onDismiss: () => void;
  lastPaidSummary?: {
    tableName?: string;
    total?: number;
    paymentMethod?: string;
  } | null;
  idleCountdownSeconds?: number;
}

export const PaymentStationScreensaver: React.FC<PaymentStationScreensaverProps> = ({
  now,
  onDismiss,
  lastPaidSummary,
  idleCountdownSeconds,
}) => {
  return (
    <TeaCommercialScreensaver
      now={now}
      stationType="PAYMENT"
      onDismiss={onDismiss}
      lastPaidSummary={lastPaidSummary}
      idleCountdownSeconds={idleCountdownSeconds}
    />
  );
};

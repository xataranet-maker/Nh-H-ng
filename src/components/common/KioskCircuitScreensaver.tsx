import React from 'react';
import { TeaCommercialScreensaver } from './TeaCommercialScreensaver';

interface KioskCircuitScreensaverProps {
  now: Date;
  activeMode: 'QR' | 'FACE';
  onDismiss: (targetMode?: 'QR' | 'FACE') => void;
}

export const KioskCircuitScreensaver: React.FC<KioskCircuitScreensaverProps> = ({
  now,
  activeMode,
  onDismiss,
}) => {
  return (
    <TeaCommercialScreensaver
      now={now}
      stationType="ATTENDANCE_KIOSK"
      activeAttendanceMode={activeMode}
      onDismiss={onDismiss}
    />
  );
};

import React, { useEffect, useState } from 'react';
import { Clock, Sparkles } from 'lucide-react';
import type { SiteScheduleInfo } from '../types/novel';
import { getCountdownToNextPush } from '../utils/format';

interface DailyCountdownProps {
  schedule: SiteScheduleInfo;
  daysOfWeek?: number[];
  headline: React.ReactNode;
  compact?: boolean;
}

export const DailyCountdown: React.FC<DailyCountdownProps> = ({
  schedule,
  daysOfWeek,
  headline,
  compact = false,
}) => {
  const [countdown, setCountdown] = useState(() =>
    getCountdownToNextPush(schedule.hour, schedule.minute, daysOfWeek)
  );

  useEffect(() => {
    setCountdown(getCountdownToNextPush(schedule.hour, schedule.minute, daysOfWeek));
    const timer = window.setInterval(() => {
      setCountdown(getCountdownToNextPush(schedule.hour, schedule.minute, daysOfWeek));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [schedule.hour, schedule.minute, daysOfWeek]);

  return (
    <div className={`countdown-bar ${compact ? 'is-compact' : ''}`}>
      <div className="countdown-left">
        <span className="pulse-dot" aria-hidden="true" />
        <Sparkles size={15} strokeWidth={1.6} className="countdown-icon" />
        <span className="countdown-copy">
          {headline}（預計 <em>{countdown.nextLabel}</em> 台灣時間自動推送）
        </span>
      </div>
      <div className="countdown-clock" aria-label="距離下次推送倒數計時">
        <Clock size={14} strokeWidth={1.6} />
        <span className="clock-digits">
          {countdown.hours}:{countdown.minutes}:{countdown.seconds}
        </span>
      </div>
    </div>
  );
};

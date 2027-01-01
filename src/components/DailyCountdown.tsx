import React, { useEffect, useState } from 'react';
import { Clock, Sparkles } from 'lucide-react';
import type { ScheduleInfo, ScheduledChapter } from '../types/novel';
import { getCountdownToNextPush } from '../utils/format';

interface DailyCountdownProps {
  schedule: ScheduleInfo;
  nextChapterNumber: number;
  scheduled?: ScheduledChapter[];
  compact?: boolean;
}

export const DailyCountdown: React.FC<DailyCountdownProps> = ({
  schedule,
  nextChapterNumber,
  scheduled = [],
  compact = false,
}) => {
  const [countdown, setCountdown] = useState(() =>
    getCountdownToNextPush(schedule.hour, schedule.minute)
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getCountdownToNextPush(schedule.hour, schedule.minute));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [schedule.hour, schedule.minute]);

  return (
    <div className={`countdown-bar ${compact ? 'is-compact' : ''}`}>
      <div className="countdown-left">
        <span className="pulse-dot" aria-hidden="true" />
        <Sparkles size={15} strokeWidth={1.6} className="countdown-icon" />
        <span className="countdown-copy">
          <strong>第 {nextChapterNumber} 章</strong> 將於 <em>{countdown.nextLabel}</em>（台灣時間）自動推送
          {scheduled.length > 0 ? `・另有 ${scheduled.length} 篇排程章節待解鎖` : ''}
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

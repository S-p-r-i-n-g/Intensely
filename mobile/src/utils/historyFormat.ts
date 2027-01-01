/** When a workout was finished, such as "Yesterday, 6:30 PM" */
export const formatCompletedAt = (iso: string): string => {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  let day: string;
  if (date.toDateString() === today.toDateString()) {
    day = 'Today';
  } else if (date.toDateString() === yesterday.toDateString()) {
    day = 'Yesterday';
  } else {
    day = date.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
    });
  }
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${day}, ${time}`;
};

export const formatDuration = (seconds: number): string =>
  seconds < 60 ? `${seconds} sec` : `${Math.round(seconds / 60)} min`;

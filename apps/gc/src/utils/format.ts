export function formatDuration(ms: number, locale = "en"): string {
  const seconds = ms / 1000;
  const minutes = seconds / 60;
  const hours = minutes / 60;
  const days = hours / 24;

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "always" });

  if (days >= 1) {
    return rtf.format(Math.round(days), "day").replace("in ", "");
  } else if (hours >= 1) {
    return rtf.format(Math.round(hours), "hour").replace("in ", "");
  } else if (minutes >= 1) {
    return rtf.format(Math.round(minutes), "minute").replace("in ", "");
  } else {
    return rtf.format(Math.round(seconds), "second").replace("in ", "");
  }
}


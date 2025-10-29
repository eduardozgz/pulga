export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return "0 bytes";
  if (bytes === 1) return "1 byte";

  const units = ["bytes", "KB", "MB", "GB", "TB"];
  const k = 1000;

  if (bytes < k) {
    return `${bytes} bytes`;
  }

  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const size = bytes / Math.pow(k, i);

  const decimals = i === 1 ? 1 : 2;

  return `${size.toFixed(decimals)} ${units[i]}`;
};

export const formatSpeed = (bytesPerSecond: number): string => {
  return `${formatFileSize(bytesPerSecond)}/s`;
};

export const formatTimeRemaining = (seconds: number): string => {
  if (seconds < 60) {
    return `${Math.ceil(seconds)} seconds`;
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.ceil(seconds % 60);
  if (minutes < 60) {
    return remainingSeconds > 0
      ? `${minutes} min ${remainingSeconds} sec`
      : `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0
    ? `${hours} hr ${remainingMinutes} min`
    : `${hours} hr`;
};

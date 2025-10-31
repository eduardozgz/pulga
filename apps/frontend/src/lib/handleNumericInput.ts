export const handleNumericInput = <T>(
  value: string,
  onChange: (value: T) => void,
  nullable = false,
) => {
  if (value.length > 0) {
    onChange(Number(value.replace(/[^0-9]/g, "")) as T);
  } else if (nullable) {
    onChange(null as T);
  } else {
    onChange(0 as T);
  }
};

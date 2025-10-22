import type { TFunction } from "i18next";

export function attemptErrorTranslation(
  t: TFunction,
  input: string | Error,
): string {
  const text = input instanceof Error ? input.message : input;

  //@ts-expect-error - we dont know the type of the server errors
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
  const translation = t(`serverErrors.${text}`) as string;
  return translation !== `serverErrors.${text}`
    ? translation
    : input instanceof Error
      ? input.message
      : t("serverErrors.UNKNOWN_ERROR");
}

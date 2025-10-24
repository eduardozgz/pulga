export const Permission = {
  BASIC: 1 << 0,
  ADMIN: 1 << 1,
  UPLOADER: 1 << 2,
  PROCESSOR: 1 << 3,
} as const;
export type Permission = keyof typeof Permission;

export const hasPermission = (permissions: number, permission: number) => {
  return (
    (permissions & permission) === permission ||
    (permissions & Permission.ADMIN) === Permission.ADMIN
  );
};

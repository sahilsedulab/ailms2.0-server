export const param = (v: string | string[] | undefined): string => {
  return Array.isArray(v) ? v[0] : (v ?? '');
};
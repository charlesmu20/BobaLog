export function requireLogin(user: unknown, onRequireLogin: () => void): boolean {
  if (user) return true;
  onRequireLogin();
  return false;
}

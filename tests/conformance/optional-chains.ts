interface User { profile?: { name: string }; render?(): string }
export function display(user?: User, fallback?: () => string): string {
  return user?.profile?.name.toUpperCase() ?? fallback?.() ?? "";
}
export function render(user: User) { return user.render?.(); }
export function length(s?: string) { return s?.trim().length ?? 0; }

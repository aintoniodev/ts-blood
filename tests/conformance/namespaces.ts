namespace Metrics { export const unit = "ms"; }
namespace Metrics { export function format(n: number): string { return n + Metrics.unit; } }
const formatted: string = Metrics.format(42);

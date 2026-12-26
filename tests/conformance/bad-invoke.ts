interface API { ready?(): boolean }
export function check(api: API) { return api.ready(); }

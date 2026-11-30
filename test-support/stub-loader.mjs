const modules = {
  pg: `class Pool {
    constructor() {}
    async query(sql) {
      const statement = String(sql);
      if (statement.includes("to_regclass('public.users')")) {
        const names = ['users','businesses','menu_items','orders','order_items','courier_penalties','courier_locations','ads','app_settings','payment_submissions','support_tickets','support_messages','audit_logs'];
        return { rows: [Object.fromEntries(names.map(name => [name, name]))] };
      }
      if (statement.includes('FROM users WHERE id=$1')) {
        return { rows: [{ id: 'stub-user', email: 'user@example.test', full_name: 'Test User', role: 'customer', is_active: true, token_version: 0 }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }
    async connect() { return { query: this.query.bind(this), release() {} }; }
    async end() {}
  }
  export default { Pool };`,
  bcryptjs: `export default { async hash(value) { return 'stub:' + value; }, async compare(value, hash) { return hash === 'stub:' + value; } };`,
  jsonwebtoken: `const api = { sign(payload) { return 'stub-token'; }, verify() { return { sub: 'stub-user', role: 'customer', ver: 0, iss: 'almas-abi' }; } }; export default api;`,
};

export async function resolve(specifier, context, nextResolve) {
  if (Object.hasOwn(modules, specifier)) {
    return { url: `data:text/javascript,${encodeURIComponent(modules[specifier])}`, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

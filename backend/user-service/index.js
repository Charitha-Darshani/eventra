const { pool, app, run, init, emit, startRelay, auth, ah, err, sign } = require('../shared');
const bcrypt = require('bcryptjs'); const a = app('user-service', '2mb');
const MAX_AVATAR_BYTES = 1024 * 1024;
function validateAvatar(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') throw err(400, 'Avatar must be a JPEG, PNG, or WebP image');
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw err(400, 'Avatar must be a JPEG, PNG, or WebP image');
  const image = Buffer.from(match[2], 'base64');
  if (image.length > MAX_AVATAR_BYTES) throw err(400, 'Avatar image must be 1 MB or smaller');
  if (!image.length || image.toString('base64') !== match[2]) throw err(400, 'Invalid avatar image');
  const validSignature = match[1] === 'png'
    ? image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : match[1] === 'jpeg'
      ? image[0] === 255 && image[1] === 216 && image[2] === 255
      : image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP';
  if (!validSignature) throw err(400, 'Invalid avatar image');
  return value;
}
a.post('/api/auth/register', ah(async (q, s) => {
  const { name, email, password, role = 'customer', companyName, description, phone } = q.body;
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '')) throw err(400, 'Valid name and email required');
  if (!password || password.length < 8) throw err(400, 'Password must be at least 8 characters');
  if (!['customer', 'provider'].includes(role)) throw err(400, 'Role must be customer or provider');
  try {
    const { rows: [u] } = await pool.query('INSERT INTO users(name,email,password_hash,role,phone) VALUES($1,$2,$3,$4,$5) RETURNING id,name,email,role', [name, email.toLowerCase(), await bcrypt.hash(password, 10), role, phone]);
    if (role === 'provider') await pool.query('INSERT INTO provider_profiles(user_id,company_name,description) VALUES($1,$2,$3)', [u.id, companyName || name, description]);
    await emit('UserRegistered', { userId: u.id, name: u.name, role }); s.status(201).json(u);
  } catch (e) { if (e.code === '23505') throw err(409, 'Email already registered'); throw e; }
}));
a.post('/api/auth/login', ah(async (q, s) => {
  const { rows: [u] } = await pool.query('SELECT * FROM users WHERE email=$1', [(q.body.email || '').toLowerCase()]);
  if (!u || !(await bcrypt.compare(q.body.password || '', u.password_hash))) throw err(401, 'Invalid email or password');
  if (u.status !== 'ACTIVE') throw err(403, 'Account is deactivated');
  const user = { id: u.id, name: u.name, role: u.role, avatarUrl: u.avatar_url || null }; s.json({ token: sign({ id: u.id, name: u.name, role: u.role }), user });
}));
a.get('/api/auth/verify', auth(), (q, s) => s.json({ ok: true })); // used by Nginx auth_request
a.get('/api/auth/profile', auth(), ah(async (q, s) => {
  const { rows: [u] } = await pool.query('SELECT u.id,u.name,u.email,u.role,u.phone,u.avatar_url AS "avatarUrl",p.company_name,p.verification_status FROM users u LEFT JOIN provider_profiles p ON p.user_id=u.id WHERE u.id=$1', [q.user.id]);
  if (!u) throw err(404, 'User not found');
  s.json(u);
}));
a.patch('/api/auth/profile', auth(), ah(async (q, s) => {
  const body = q.body && typeof q.body === 'object' && !Array.isArray(q.body) ? q.body : {};
  const hasName = Object.prototype.hasOwnProperty.call(body, 'name');
  const hasAvatar = Object.prototype.hasOwnProperty.call(body, 'avatarUrl');
  if (!hasName && !hasAvatar) throw err(400, 'Provide a name or profile picture to update');
  let name = null;
  if (hasName) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) throw err(400, 'Name must be between 1 and 80 characters');
    name = body.name.trim();
  }
  const avatarUrl = hasAvatar ? validateAvatar(body.avatarUrl) : null;
  const { rows: [u] } = await pool.query(
    'UPDATE users SET name=COALESCE($1,name),avatar_url=CASE WHEN $2 THEN $3 ELSE avatar_url END WHERE id=$4 RETURNING id,name,email,role,phone,avatar_url AS "avatarUrl"',
    [name, hasAvatar, avatarUrl, q.user.id]
  );
  if (!u) throw err(404, 'User not found');
  s.json({ ...u, token: sign({ id: u.id, name: u.name, role: u.role }) });
}));
a.get('/api/users', auth('admin'), ah(async (q, s) => {
  s.json((await pool.query('SELECT u.id,u.name,u.email,u.role,u.status,p.company_name,p.verification_status FROM users u LEFT JOIN provider_profiles p ON p.user_id=u.id ORDER BY u.id')).rows);
}));
a.patch('/api/users/:id/status', auth('admin'), ah(async (q, s) => {
  if (!['ACTIVE', 'SUSPENDED'].includes(q.body.status)) throw err(400, 'Invalid status');
  await pool.query('UPDATE users SET status=$1 WHERE id=$2', [q.body.status, q.params.id]); s.json({ ok: true });
}));
a.patch('/api/admin/providers/:id/verify', auth('admin'), ah(async (q, s) => {
  if (!['VERIFIED', 'REJECTED'].includes(q.body.status)) throw err(400, 'Invalid status');
  const r = await pool.query('UPDATE provider_profiles SET verification_status=$1 WHERE user_id=$2', [q.body.status, q.params.id]);
  if (!r.rowCount) throw err(404, 'Provider not found');
  await emit('ProviderVerified', { userId: +q.params.id, status: q.body.status }); s.json({ ok: true });
}));
a.get('/internal/providers/:id', ah(async (q, s) => { // service-to-service only (not routed by gateway)
  const { rows: [p] } = await pool.query('SELECT u.id,u.name,p.company_name,p.verification_status FROM users u JOIN provider_profiles p ON p.user_id=u.id WHERE u.id=$1', [q.params.id]);
  if (!p) throw err(404, 'Provider not found'); s.json(p);
}));
(async () => {
  await init(`CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN('customer','planner','provider','admin')),status TEXT DEFAULT 'ACTIVE',phone TEXT,created_at TIMESTAMPTZ DEFAULT now());
  ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
  CREATE TABLE IF NOT EXISTS provider_profiles(user_id INT PRIMARY KEY,company_name TEXT,description TEXT,verification_status TEXT DEFAULT 'PENDING')`);
  for (const [n, e, p, r] of [['Admin', 'admin@eventra.com', 'Admin@123', 'admin'], ['Priya Planner', 'planner@eventra.com', 'Planner@123', 'planner']])
    await pool.query('INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING', [n, e, await bcrypt.hash(p, 10), r]);
  run(a, 3001); startRelay();
})();

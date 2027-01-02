import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * An in-memory stand-in for the Supabase server, plugged in as `fetch`. The app
 * runs its real code and the real Supabase client, down to the HTTP request.
 *
 * It supports only the requests the tests need and throws on anything else, so a
 * test can never reach the live database. It also checks table and column names
 * against the Prisma schema, because misspelled ones have broken the app before.
 * It does not check the access rules (row level security).
 */

export type Row = Record<string, unknown>;

export const SUPABASE_URL = 'http://supabase.test';
export const TEST_USER = { id: 'user-1', email: 'sam@example.com', password: 'old-password' };
export const RESET_CODE = 'reset-code';
export const TOKEN_HASH = 'pkce_token-hash';

interface FakeRequest {
  method: string;
  path: string;
  params: URLSearchParams;
  body: unknown;
}

interface Failure {
  method: string;
  path: string;
  /** 'offline' drops the connection; otherwise the server answers with this error */
  error: 'offline' | { status: number; code: string; message: string };
}

const loadColumns = (): Record<string, Set<string>> => {
  const schema = readFileSync(join(__dirname, '../../backend/prisma/schema.prisma'), 'utf8');
  const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)];
  const modelNames = new Set(models.map(([, name]) => name));

  return Object.fromEntries(
    models.map(([, name, body]) => {
      const table = /@@map\("(\w+)"\)/.exec(body)?.[1] ?? name;
      const columns = body
        .split('\n')
        .map((line) => /^\s+(\w+)\s+(\w+)(.*)$/.exec(line))
        .filter((field) => field !== null)
        .filter(([, , type]) => !modelNames.has(type)) // relations are not columns
        .map(([, field, , rest]) => /@map\("(\w+)"\)/.exec(rest)?.[1] ?? field);
      return [table, new Set(columns)];
    })
  );
};

const COLUMNS = loadColumns();

// Mirrors the unique indexes in backend/prisma/migrations
const UNIQUE: Record<string, (row: Row) => string | null> = {
  workouts: (row) => (row.deleted_at ? null : `${row.created_by}/${row.name}`),
  favorite_exercises: (row) => `${row.user_id}/${row.exercise_id}`,
};

const checkColumn = (table: string, column: string): void => {
  if (!COLUMNS[table]) throw new Error(`Table "${table}" is not in schema.prisma`);
  if (!COLUMNS[table].has(column)) {
    throw new Error(`Column "${column}" of table "${table}" is not in schema.prisma`);
  }
};

const respond = (status: number, body?: unknown) => ({
  ok: status < 400,
  status,
  statusText: '',
  headers: new Headers({ 'content-type': 'application/json' }),
  json: async () => body,
  text: async () => (body === undefined ? '' : JSON.stringify(body)),
});

class FakeSupabase {
  tables: Record<string, Row[]> = {};
  requests: FakeRequest[] = [];
  /** Paths of the stored files, with the bucket first */
  files = new Set<string>();
  password = TEST_USER.password;
  accountDeleted = false;
  private failures: Failure[] = [];

  reset(): void {
    this.tables = {};
    this.requests = [];
    this.failures = [];
    this.files.clear();
    this.password = TEST_USER.password;
    this.accountDeleted = false;
  }

  rows(table: string): Row[] {
    return (this.tables[table] ??= []);
  }

  /** Makes the next matching request fail. */
  failNext(method: string, path: string, error: Failure['error']): void {
    this.failures.push({ method, path, error });
  }

  fetch = async (input: unknown, init: { method?: string; headers?: HeadersInit; body?: string | ArrayBuffer } = {}) => {
    const url = new URL(String(input));
    if (url.origin !== SUPABASE_URL) throw new Error(`Tests must not call ${url.origin}`);

    const request: FakeRequest = {
      method: init.method ?? 'GET',
      path: url.pathname,
      params: url.searchParams,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body,
    };
    this.requests.push(request);

    const failure = this.failures.findIndex(
      ({ method, path }) => method === request.method && path === request.path
    );
    if (failure >= 0) {
      const [{ error }] = this.failures.splice(failure, 1);
      if (error === 'offline') throw new TypeError('Failed to fetch');
      // The sign-in service names the code error_code, the database code
      return respond(error.status, { code: error.code, error_code: error.code, message: error.message });
    }

    if (request.path.startsWith('/auth/v1/')) return this.auth(request);
    if (request.path.startsWith('/storage/v1/')) return this.storage(request);
    return this.rest(request, new Headers(init.headers));
  };

  private session() {
    return {
      access_token: 'access-token',
      refresh_token: 'refresh-token',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: this.user(),
    };
  }

  private user() {
    return {
      id: TEST_USER.id,
      email: TEST_USER.email,
      aud: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: '2026-01-01T00:00:00Z',
    };
  }

  private auth({ method, path, params, body }: FakeRequest) {
    const data = (body ?? {}) as Record<string, string>;
    switch (`${method} ${path.replace('/auth/v1', '')}`) {
      case 'POST /token': {
        const valid =
          params.get('grant_type') === 'pkce'
            ? data.auth_code === RESET_CODE && !!data.code_verifier
            : data.email === TEST_USER.email && data.password === this.password;
        return valid
          ? respond(200, this.session())
          : respond(400, { code: 'invalid_credentials', message: 'Invalid login credentials' });
      }
      case 'POST /signup':
        // As Supabase answers when the address already has a confirmed account
        return respond(200, { ...this.user(), email: data.email, identities: [] });
      case 'POST /verify':
        return data.token_hash === TOKEN_HASH
          ? respond(200, this.session())
          : respond(403, { error_code: 'otp_expired', message: 'Email link is invalid or has expired' });
      case 'POST /recover':
        return respond(200, {});
      case 'PUT /user':
        if (data.password) this.password = data.password;
        return respond(200, this.user());
      case 'POST /logout':
        return respond(204);
      default:
        throw new Error(`Fake Supabase does not support ${method} ${path}`);
    }
  }

  private storage({ method, path, body }: FakeRequest) {
    const target = path.replace('/storage/v1/object/', '');
    if (method === 'POST' && target.startsWith('list/')) {
      const folder = `${target.replace('list/', '')}/${(body as { prefix: string }).prefix}/`;
      const names = [...this.files].filter((file) => file.startsWith(folder));
      return respond(200, names.map((file) => ({ name: file.slice(folder.length) })));
    }
    if (method === 'POST' && target.startsWith('sign/')) {
      return this.files.has(target.replace('sign/', ''))
        ? respond(200, { signedURL: `/object/${target}?token=signed` })
        : respond(400, { statusCode: '404', error: 'not_found', message: 'Object not found' });
    }
    if (method === 'POST') {
      this.files.add(target);
      return respond(200, { Id: 'file-id', Key: target });
    }
    if (method === 'DELETE') {
      (body as { prefixes: string[] }).prefixes.forEach((name) => this.files.delete(`${target}/${name}`));
      return respond(200, []);
    }
    throw new Error(`Fake Supabase does not support ${method} ${path}`);
  }

  private rest({ method, path, params, body }: FakeRequest, headers: Headers) {
    if (path === '/rest/v1/rpc/delete_account') {
      this.accountDeleted = true;
      return respond(204);
    }
    const table = path.replace('/rest/v1/', '');
    const prefer = headers.get('prefer') ?? '';
    const matches = this.filter(table, params);
    let result: Row[];

    if (method === 'GET') {
      result = this.rows(table).filter(matches);
    } else if (method === 'POST') {
      const incoming = (Array.isArray(body) ? body : [body]) as Row[];
      incoming.forEach((row) => Object.keys(row).forEach((column) => checkColumn(table, column)));
      const upsert = prefer.includes('merge-duplicates');

      // All or nothing, like a single SQL statement
      const next = [...this.rows(table)];
      for (const row of incoming) {
        const existing = next.findIndex(({ id }) => id === row.id);
        if (existing >= 0 && !upsert) return this.duplicate();
        if (existing >= 0) next[existing] = { ...next[existing], ...row };
        else next.push(row);

        const keys = next.map(UNIQUE[table] ?? (() => null)).filter((key) => key !== null);
        if (new Set(keys).size < keys.length) return this.duplicate();
      }
      this.tables[table] = next;
      result = incoming;
    } else if (method === 'PATCH') {
      Object.keys(body as Row).forEach((column) => checkColumn(table, column));
      result = this.rows(table).filter(matches);
      result.forEach((row) => Object.assign(row, body));
    } else if (method === 'DELETE') {
      result = this.rows(table).filter(matches);
      this.tables[table] = this.rows(table).filter((row) => !matches(row));
    } else {
      throw new Error(`Fake Supabase does not support ${method} ${path}`);
    }

    if (method !== 'GET' && !prefer.includes('return=representation')) return respond(201);
    if (!headers.get('accept')?.includes('vnd.pgrst.object')) return respond(200, result);
    return result.length === 1
      ? respond(200, result[0])
      : respond(406, { code: 'PGRST116', message: 'Expected one row' });
  }

  private duplicate() {
    return respond(409, { code: '23505', message: 'duplicate key value violates unique constraint' });
  }

  private filter(table: string, params: URLSearchParams): (row: Row) => boolean {
    const select = params.get('select') ?? '*';
    if (/[(:>]/.test(select)) throw new Error('Fake Supabase does not support nested selects');
    select.split(',').filter((column) => column !== '*').forEach((column) => checkColumn(table, column));

    const tests = [...params]
      .filter(([key]) => !['select', 'columns', 'limit', 'on_conflict'].includes(key))
      .map(([column, value]) => {
        checkColumn(table, column);
        if (value === 'is.null') return (row: Row) => row[column] == null;
        if (value === 'not.is.null') return (row: Row) => row[column] != null;
        if (value.startsWith('eq.')) return (row: Row) => String(row[column]) === value.slice(3);
        throw new Error(`Fake Supabase does not support the filter ${column}=${value}`);
      });
    return (row) => tests.every((test) => test(row));
  }
}

export const fakeSupabase = new FakeSupabase();

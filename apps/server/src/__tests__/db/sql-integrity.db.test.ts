/**
 * SQL & PostgreSQL integrity suite.
 *
 * Runs raw SQL against a REAL PostgreSQL database whose schema was created from
 * packages/db/src/prisma/contract.prisma (`pnpm --filter phatter-db db:init`).
 * It verifies that integrity rules are enforced by the database engine itself,
 * not just by application code:
 *   - 23505 unique_violation
 *   - 23503 foreign_key_violation
 *   - ON DELETE CASCADE graphs
 *   - composite primary keys
 *
 * Isolation: every test runs inside a transaction that is rolled back, so the
 * suite leaves no data behind and tests can run in any order.
 *
 * Run: TEST_DATABASE_URL=postgresql://... pnpm test:db
 */
import { createHash, randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import pg from "pg";

const PG = {
  UNIQUE_VIOLATION: "23505",
  FOREIGN_KEY_VIOLATION: "23503",
  NOT_NULL_VIOLATION: "23502",
} as const;

const connectionString = process.env.TEST_DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "TEST_DATABASE_URL is not set. Point it at a disposable PostgreSQL database " +
      "(e.g. postgresql://postgres:postgres@localhost:5432/phatter_test)."
  );
}

// Guard rail: never run destructive-by-design tests against the hosted production DB.
if (/neon\.tech/i.test(connectionString) && process.env.ALLOW_REMOTE_DB_TESTS !== "1") {
  throw new Error("Refusing to run SQL integrity tests against a Neon-hosted database.");
}

const pool = new pg.Pool({
  connectionString,
  ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined,
  max: 2,
});

let client: pg.PoolClient;

const id = (prefix: string) => `${prefix}_${randomBytes(6).toString("hex")}`;

async function insertUser(overrides: Partial<{ id: string; username: string; email: string }> = {}) {
  const userId = overrides.id ?? id("usr");
  const username = overrides.username ?? id("u");
  const email = overrides.email ?? `${username}@sql.test`;
  await client.query(`INSERT INTO "user" (id, username, email) VALUES ($1, $2, $3)`, [userId, username, email]);
  return { id: userId, username, email };
}

async function insertPost(authorId: string) {
  const postId = id("post");
  await client.query(`INSERT INTO post (id, content, "authorId") VALUES ($1, $2, $3)`, [postId, "sql test", authorId]);
  return postId;
}

async function insertComment(postId: string, authorId: string, parentId: string | null = null) {
  const commentId = id("cmt");
  await client.query(
    `INSERT INTO comment (id, content, "postId", "authorId", "parentId") VALUES ($1, $2, $3, $4, $5)`,
    [commentId, "reply", postId, authorId, parentId]
  );
  return commentId;
}

/**
 * Executes a statement that is expected to fail, inside a SAVEPOINT so the
 * surrounding test transaction stays usable afterwards.
 */
async function expectPgError(sql: string, params: unknown[], code: string): Promise<pg.DatabaseError> {
  await client.query("SAVEPOINT expect_error");
  try {
    await client.query(sql, params);
  } catch (err) {
    await client.query("ROLLBACK TO SAVEPOINT expect_error");
    const dbErr = err as pg.DatabaseError;
    expect(dbErr.code, `expected SQLSTATE ${code}, got ${dbErr.code}: ${dbErr.message}`).toBe(code);
    return dbErr;
  }
  await client.query("ROLLBACK TO SAVEPOINT expect_error");
  throw new Error(`Expected SQLSTATE ${code} but statement succeeded: ${sql}`);
}

async function count(table: string, where: string, params: unknown[]): Promise<number> {
  const { rows } = await client.query<{ n: string }>(`SELECT COUNT(*)::text AS n FROM ${table} WHERE ${where}`, params);
  return Number(rows[0]!.n);
}

beforeAll(async () => {
  const { rows } = await pool.query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name IN ('user','post','comment','like','bookmarks','refresh_tokens','follows')`
  );
  if (Number(rows[0]!.n) !== 7) {
    throw new Error("Schema missing. Run `pnpm --filter phatter-db db:init` against TEST_DATABASE_URL first.");
  }
});

beforeEach(async () => {
  client = await pool.connect();
  await client.query("BEGIN");
});

afterEach(async () => {
  await client.query("ROLLBACK");
  client.release();
});

afterAll(async () => {
  await pool.end();
});

describe("TC-SQL-UNQ — unique constraints (SQLSTATE 23505)", () => {
  it("TC-SQL-UNQ-01: rejects a duplicate username", async () => {
    const u = await insertUser();
    const err = await expectPgError(
      `INSERT INTO "user" (id, username, email) VALUES ($1, $2, $3)`,
      [id("usr"), u.username, "other@sql.test"],
      PG.UNIQUE_VIOLATION
    );
    expect(err.constraint).toBe("user_username_key");
  });

  it("TC-SQL-UNQ-02: rejects a duplicate email", async () => {
    const u = await insertUser();
    const err = await expectPgError(
      `INSERT INTO "user" (id, username, email) VALUES ($1, $2, $3)`,
      [id("usr"), id("u"), u.email],
      PG.UNIQUE_VIOLATION
    );
    expect(err.constraint).toBe("user_email_key");
  });

  it("TC-SQL-UNQ-03: a user can like a post only once", async () => {
    const u = await insertUser();
    const postId = await insertPost(u.id);
    await client.query(`INSERT INTO "like" (id, "postId", "userId") VALUES ($1, $2, $3)`, [id("lk"), postId, u.id]);
    await expectPgError(
      `INSERT INTO "like" (id, "postId", "userId") VALUES ($1, $2, $3)`,
      [id("lk"), postId, u.id],
      PG.UNIQUE_VIOLATION
    );
  });

  it("TC-SQL-UNQ-04: a user can bookmark a post only once", async () => {
    const u = await insertUser();
    const postId = await insertPost(u.id);
    await client.query(`INSERT INTO bookmarks (id, post_id, user_id) VALUES ($1, $2, $3)`, [id("bm"), postId, u.id]);
    await expectPgError(
      `INSERT INTO bookmarks (id, post_id, user_id) VALUES ($1, $2, $3)`,
      [id("bm"), postId, u.id],
      PG.UNIQUE_VIOLATION
    );
  });

  it("TC-SQL-UNQ-05: refresh token hashes are unique (no two sessions share a token)", async () => {
    const u = await insertUser();
    const hash = createHash("sha256").update("raw-refresh-token").digest("hex");
    const insert = `INSERT INTO refresh_tokens (id, token_hash, user_id, family, expires_at)
                    VALUES ($1, $2, $3, $4, now() + interval '7 days')`;
    await client.query(insert, [id("rt"), hash, u.id, "fam-a"]);
    await expectPgError(insert, [id("rt"), hash, u.id, "fam-b"], PG.UNIQUE_VIOLATION);
  });

  it("TC-SQL-UNQ-06: follows uses a composite primary key (no duplicate follow edges)", async () => {
    const a = await insertUser();
    const b = await insertUser();
    await client.query(`INSERT INTO follows ("followerId", "followingId") VALUES ($1, $2)`, [a.id, b.id]);
    await expectPgError(
      `INSERT INTO follows ("followerId", "followingId") VALUES ($1, $2)`,
      [a.id, b.id],
      PG.UNIQUE_VIOLATION
    );
    // The reverse edge is a different relationship and is allowed
    await client.query(`INSERT INTO follows ("followerId", "followingId") VALUES ($1, $2)`, [b.id, a.id]);
  });
});

describe("TC-SQL-FK — referential integrity (SQLSTATE 23503)", () => {
  it("TC-SQL-FK-01: a post cannot reference a non-existent author", async () => {
    await expectPgError(
      `INSERT INTO post (id, content, "authorId") VALUES ($1, 'orphan', $2)`,
      [id("post"), "usr_does_not_exist"],
      PG.FOREIGN_KEY_VIOLATION
    );
  });

  it("TC-SQL-FK-02: a refresh token cannot reference a non-existent user", async () => {
    await expectPgError(
      `INSERT INTO refresh_tokens (id, token_hash, user_id, family, expires_at)
       VALUES ($1, $2, $3, 'fam', now())`,
      [id("rt"), id("hash"), "usr_does_not_exist"],
      PG.FOREIGN_KEY_VIOLATION
    );
  });

  it("TC-SQL-FK-03: a comment cannot reference a non-existent post", async () => {
    const u = await insertUser();
    await expectPgError(
      `INSERT INTO comment (id, content, "postId", "authorId") VALUES ($1, 'x', $2, $3)`,
      [id("cmt"), "post_does_not_exist", u.id],
      PG.FOREIGN_KEY_VIOLATION
    );
  });

  it("TC-SQL-FK-04: a reply cannot reference a non-existent parent comment", async () => {
    const u = await insertUser();
    const postId = await insertPost(u.id);
    await expectPgError(
      `INSERT INTO comment (id, content, "postId", "authorId", "parentId") VALUES ($1, 'x', $2, $3, $4)`,
      [id("cmt"), postId, u.id, "cmt_does_not_exist"],
      PG.FOREIGN_KEY_VIOLATION
    );
  });

  it("TC-SQL-FK-05: a direct message cannot target a non-existent receiver", async () => {
    const u = await insertUser();
    await expectPgError(
      `INSERT INTO direct_messages (id, sender_id, receiver_id, content) VALUES ($1, $2, $3, 'hi')`,
      [id("msg"), u.id, "usr_does_not_exist"],
      PG.FOREIGN_KEY_VIOLATION
    );
  });

  it("TC-SQL-NN-01: required columns reject NULL (SQLSTATE 23502)", async () => {
    await expectPgError(
      `INSERT INTO "user" (id, username, email) VALUES ($1, NULL, 'x@sql.test')`,
      [id("usr")],
      PG.NOT_NULL_VIOLATION
    );
  });
});

describe("TC-SQL-CASCADE — ON DELETE CASCADE graphs", () => {
  it("TC-SQL-CASCADE-01: deleting a user removes their whole dependent graph", async () => {
    const author = await insertUser();
    const fan = await insertUser();
    const postId = await insertPost(author.id);

    await client.query(`INSERT INTO "like" (id, "postId", "userId") VALUES ($1, $2, $3)`, [id("lk"), postId, fan.id]);
    await client.query(`INSERT INTO bookmarks (id, post_id, user_id) VALUES ($1, $2, $3)`, [id("bm"), postId, fan.id]);
    await insertComment(postId, fan.id);
    await client.query(
      `INSERT INTO refresh_tokens (id, token_hash, user_id, family, expires_at) VALUES ($1, $2, $3, 'f', now())`,
      [id("rt"), id("hash"), author.id]
    );
    await client.query(`INSERT INTO follows ("followerId", "followingId") VALUES ($1, $2)`, [fan.id, author.id]);
    await client.query(
      `INSERT INTO direct_messages (id, sender_id, receiver_id, content) VALUES ($1, $2, $3, 'hi')`,
      [id("msg"), fan.id, author.id]
    );
    await client.query(
      `INSERT INTO notifications (id, recipient_id, actor_id, type, post_id) VALUES ($1, $2, $3, 'like', $4)`,
      [id("ntf"), author.id, fan.id, postId]
    );

    await client.query(`DELETE FROM "user" WHERE id = $1`, [author.id]);

    expect(await count("post", `"authorId" = $1`, [author.id])).toBe(0);
    expect(await count(`"like"`, `"postId" = $1`, [postId])).toBe(0);
    expect(await count("bookmarks", "post_id = $1", [postId])).toBe(0);
    expect(await count("comment", `"postId" = $1`, [postId])).toBe(0);
    expect(await count("refresh_tokens", "user_id = $1", [author.id])).toBe(0);
    expect(await count("follows", `"followingId" = $1`, [author.id])).toBe(0);
    expect(await count("direct_messages", "receiver_id = $1", [author.id])).toBe(0);
    expect(await count("notifications", "recipient_id = $1", [author.id])).toBe(0);

    // The other user is untouched
    expect(await count(`"user"`, "id = $1", [fan.id])).toBe(1);
  });

  it("TC-SQL-CASCADE-02: deleting a parent comment removes the nested reply chain", async () => {
    const u = await insertUser();
    const postId = await insertPost(u.id);
    const root = await insertComment(postId, u.id);
    const reply = await insertComment(postId, u.id, root);
    const nested = await insertComment(postId, u.id, reply);
    const sibling = await insertComment(postId, u.id);

    await client.query(`DELETE FROM comment WHERE id = $1`, [root]);

    expect(await count("comment", "id = ANY($1)", [[root, reply, nested]])).toBe(0);
    expect(await count("comment", "id = $1", [sibling])).toBe(1);
  });

  it("TC-SQL-CASCADE-03: deleting a tag removes post↔tag links but keeps the posts", async () => {
    const u = await insertUser();
    const postId = await insertPost(u.id);
    const tagId = id("tag");
    await client.query(`INSERT INTO tag (id, name) VALUES ($1, $2)`, [tagId, id("name")]);
    await client.query(`INSERT INTO "postTag" ("postId", "tagId") VALUES ($1, $2)`, [postId, tagId]);

    await client.query(`DELETE FROM tag WHERE id = $1`, [tagId]);

    expect(await count(`"postTag"`, `"tagId" = $1`, [tagId])).toBe(0);
    expect(await count("post", "id = $1", [postId])).toBe(1);
  });
});

describe("TC-SQL-AUTH — refresh-token storage model", () => {
  it("TC-SQL-AUTH-01: tokens are looked up by SHA-256 hash; the raw token is never stored", async () => {
    const u = await insertUser();
    const raw = randomBytes(32).toString("hex");
    const hash = createHash("sha256").update(raw).digest("hex");
    await client.query(
      `INSERT INTO refresh_tokens (id, token_hash, user_id, family, expires_at) VALUES ($1, $2, $3, 'f', now() + interval '7 days')`,
      [id("rt"), hash, u.id]
    );

    expect(await count("refresh_tokens", "token_hash = $1", [hash])).toBe(1);
    expect(await count("refresh_tokens", "token_hash = $1", [raw])).toBe(0);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("TC-SQL-AUTH-02: a whole rotation family can be revoked in one statement", async () => {
    const u = await insertUser();
    for (let i = 0; i < 3; i++) {
      await client.query(
        `INSERT INTO refresh_tokens (id, token_hash, user_id, family, expires_at) VALUES ($1, $2, $3, 'fam-x', now())`,
        [id("rt"), id("hash"), u.id]
      );
    }
    await client.query(
      `INSERT INTO refresh_tokens (id, token_hash, user_id, family, expires_at) VALUES ($1, $2, $3, 'fam-y', now())`,
      [id("rt"), id("hash"), u.id]
    );

    const { rowCount } = await client.query(`DELETE FROM refresh_tokens WHERE family = $1`, ["fam-x"]);

    expect(rowCount).toBe(3);
    expect(await count("refresh_tokens", "user_id = $1", [u.id])).toBe(1);
  });
});

/**
 * Characterisation tests: they pin down CURRENT schema behaviour that is a known gap,
 * so a future schema fix shows up as a deliberate, reviewed test change.
 * See docs/qa/DEFECT_LOG.md.
 */
describe("TC-SQL-GAP — known schema gaps (characterisation)", () => {
  it("TC-SQL-GAP-01 [BUG-007]: notifications.post_id has no FK, so deleting a post leaves dangling notifications", async () => {
    const author = await insertUser();
    const fan = await insertUser();
    const postId = await insertPost(author.id);
    await client.query(
      `INSERT INTO notifications (id, recipient_id, actor_id, type, post_id) VALUES ($1, $2, $3, 'like', $4)`,
      [id("ntf"), author.id, fan.id, postId]
    );

    await client.query(`DELETE FROM post WHERE id = $1`, [postId]);

    // Current behaviour: the notification survives and points at a post that no longer exists.
    expect(await count("notifications", "post_id = $1", [postId])).toBe(1);
  });

  it("TC-SQL-GAP-02 [BUG-008]: the database does not prevent self-follows (only app code can)", async () => {
    const u = await insertUser();
    await client.query(`INSERT INTO follows ("followerId", "followingId") VALUES ($1, $1)`, [u.id]);
    expect(await count("follows", `"followerId" = $1 AND "followingId" = $1`, [u.id])).toBe(1);
  });
});

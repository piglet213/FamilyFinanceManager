import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const userA = "00000000-0000-0000-0000-000000000001";
const userB = "00000000-0000-0000-0000-000000000002";
const familyA = "10000000-0000-0000-0000-000000000001";
const familyB = "10000000-0000-0000-0000-000000000002";
const categoryA = "20000000-0000-0000-0000-000000000001";
const categoryB = "20000000-0000-0000-0000-000000000002";
let db: PGlite;

describe("family category database permissions", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
    `);
    await db.exec(await readFile("supabase/migrations/20261215150000_family_categories.sql", "utf8"));
    await db.exec(`
      insert into auth.users values ('${userA}'), ('${userB}');
      insert into public.families (id, name) values ('${familyA}', 'Family A'), ('${familyB}', 'Family B');
      insert into public.family_members values ('${familyA}', '${userA}'), ('${familyB}', '${userB}');
      insert into public.categories (id, family_id, name) values ('${categoryA}', '${familyA}', 'Food'), ('${categoryB}', '${familyB}', 'Travel');
      set role authenticated;
      select set_config('request.jwt.claim.sub', '${userA}', false);
    `);
  }, 30000);

  afterAll(async () => { await db.close(); });

  it("only lets a member read and change their own family's categories", async () => {
    const visible = await db.query<{ name: string }>("select name from public.categories order by name");
    expect(visible.rows).toEqual([{ name: "Food" }]);
    const otherUpdate = await db.query("update public.categories set name = 'Changed' where id = $1 returning id", [categoryB]);
    expect(otherUpdate.rows).toEqual([]);
    await expect(db.query("insert into public.categories (family_id, name) values ($1, 'Intrusion')", [familyB])).rejects.toThrow();
    const ownUpdate = await db.query("update public.categories set name = 'Meals' where id = $1 returning name", [categoryA]);
    expect(ownUpdate.rows).toEqual([{ name: "Meals" }]);
  });

  it("prevents cross-family children, duplicate names, and membership escalation", async () => {
    await expect(db.query("insert into public.subcategories (family_id, category_id, name) values ($1, $2, 'Hotel')", [familyA, categoryB])).rejects.toThrow();
    await expect(db.query("insert into public.categories (family_id, name) values ($1, 'meals')", [familyA])).rejects.toThrow();
    await expect(db.query("insert into public.family_members (family_id, user_id) values ($1, $2)", [familyB, userA])).rejects.toThrow();
    await expect(db.query("delete from public.categories where id = $1", [categoryA])).rejects.toThrow();
    await expect(db.query("update public.categories set family_id = $1 where id = $2", [familyB, categoryA])).rejects.toThrow();
    const result = await db.query("insert into public.subcategories (family_id, category_id, name) values ($1, $2, 'Groceries') returning name", [familyA, categoryA]);
    expect(result.rows).toEqual([{ name: "Groceries" }]);
  });

  it("isolates another family and rejects a missing user identity", async () => {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userB]);
    expect((await db.query("select name from public.categories")).rows).toEqual([{ name: "Travel" }]);
    expect((await db.query("select name from public.subcategories")).rows).toEqual([]);
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    expect((await db.query("select name from public.categories")).rows).toEqual([]);
    await expect(db.query("insert into public.categories (family_id, name) values ($1, 'No user')", [familyA])).rejects.toThrow();
  });

  it("does not grant access to anonymous users", async () => {
    await db.exec("reset role; set role anon");
    await expect(db.query("select * from public.categories")).rejects.toThrow();
  });
});

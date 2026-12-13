// The badge check must open the member's site even when the address was typed without https://
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

process.env.FORGE_JWT_SECRET ??= "test-secret";
process.env.ANTHROPIC_API_KEY ??= "test";
const require = createRequire(import.meta.url);
const badgeChecker = require("../dist/services/forge/badgeChecker.service.js");

test("urlAVerifier adds https:// to a bare domain and keeps a full URL", () => {
  assert.equal(badgeChecker.urlAVerifier("noxelseo.com"), "https://noxelseo.com");
  assert.equal(badgeChecker.urlAVerifier(" www.example.ca/ "), "https://www.example.ca/");
  assert.equal(badgeChecker.urlAVerifier("https://example.com/page"), "https://example.com/page");
  assert.equal(badgeChecker.urlAVerifier("http://example.com"), "http://example.com");
});

test("verifierBadgeSurSite fetches https://<domain> when given a bare domain", async () => {
  const seen: string[] = [];
  const original = badgeChecker.badgeDeps.fetch;
  badgeChecker.badgeDeps.fetch = async (u: string) => {
    seen.push(String(u));
    return new Response('<a href="https://www.noxelseo.com/clients?domain=x">badge</a>', { status: 200 });
  };
  try {
    assert.equal(await badgeChecker.verifierBadgeSurSite("noxelseo.com"), true);
    assert.deepEqual(seen, ["https://noxelseo.com"]);
  } finally {
    badgeChecker.badgeDeps.fetch = original;
  }
});

test("verifierBadgeSurSite detects the NOXEL FORGE badges of /forge/badge (link to noxelforge.com only)", async () => {
  const original = badgeChecker.badgeDeps.fetch;
  // Same HTML as getBadgeHTML() in frontend/src/pages/forge/ForgeBadge.tsx for the "partner" badge
  const html = '<a href="https://noxelforge.com" target="_blank" rel="noopener"><img src="https://noxelforge.com/forge-tools.avif" width="32" height="32" alt="Partner" /><div>NOXEL FORGE</div></a>';
  badgeChecker.badgeDeps.fetch = async () => new Response(html, { status: 200 });
  try {
    assert.equal(await badgeChecker.verifierBadgeSurSite("example.com"), true);
  } finally {
    badgeChecker.badgeDeps.fetch = original;
  }
});

test("verifierBadgeSurSite stays false on a page with no NOXEL badge", async () => {
  const original = badgeChecker.badgeDeps.fetch;
  badgeChecker.badgeDeps.fetch = async () => new Response('<a href="https://example.org">ailleurs</a>', { status: 200 });
  try {
    assert.equal(await badgeChecker.verifierBadgeSurSite("example.com"), false);
  } finally {
    badgeChecker.badgeDeps.fetch = original;
  }
});

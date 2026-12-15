import { test, expect } from "../../src/fixtures/fixtures";
import { buildPostContent, uniqueId } from "../../src/data/factories";
import { PostCard } from "../../src/components/PostCard";

test.describe("Posts — CRUD, interactions & routing @posts", () => {
  test.beforeEach(async ({ feedPage }) => {
    await feedPage.goto();
  });

  test("TC-E2E-POST-01: publish a post through the composer", async ({ feedPage }) => {
    const content = buildPostContent();
    const card = await feedPage.createPost(content);
    await expect(card.content).toHaveText(content);
  });

  test("TC-E2E-POST-02: publish button stays disabled for whitespace-only content", async ({ feedPage }) => {
    await feedPage.typeIntoComposer("    ");
    await feedPage.expectPublishDisabled();
  });

  test("TC-E2E-POST-03: hybrid API-seeded post can be liked and the count updates", async ({ feedPage, sessionApi }) => {
    const content = buildPostContent();
    await sessionApi.createPost(content);
    await feedPage.reload();

    const card = feedPage.post(content);
    const before = await card.likeCount();
    await card.like();
    await expect.poll(() => card.likeCount()).toBe(before + 1);
    await card.unlike();
    await expect.poll(() => card.likeCount()).toBe(before);
  });

  test("TC-E2E-POST-04: delete via ConfirmModal — cancel keeps it, confirm removes it, refresh proves persistence", async ({ feedPage, sessionApi }) => {
    const content = buildPostContent();
    await sessionApi.createPost(content);
    await feedPage.reload();

    // Cancel path keeps the post
    const dialog = await feedPage.post(content).requestDelete();
    await dialog.cancel();
    await feedPage.expectPostVisible(content);

    // Confirm path deletes it
    await feedPage.deletePostWithConfirmModal(content);

    await feedPage.reload();
    await feedPage.expectPostAbsent(content);
  });

  test("TC-E2E-POST-05: users cannot see a delete control on other users' posts", async ({ feedPage, createUserSession }) => {
    const other = await createUserSession("other");
    const content = buildPostContent();
    await other.api.createPost(content);

    await feedPage.reload();
    const card = feedPage.post(content);
    await card.expectVisible();
    await expect(card.root.getByTestId("post-delete")).toHaveCount(0);
  });

  test("TC-E2E-POST-06: bookmarking a post lists it under /bookmarks", async ({ page, feedPage, sessionApi }) => {
    const content = buildPostContent();
    await sessionApi.createPost(content);
    await feedPage.reload();

    await feedPage.post(content).bookmark();

    await feedPage.sidebar.open("bookmarks");
    await feedPage.expectPath("/bookmarks");
    await expect(
      new PostCard(page.getByTestId("post-card").filter({ hasText: content })).root
    ).toBeVisible();
  });

  test("TC-E2E-NAV-01: hashtag click deep-links to /hashtags/:tag and browser history stays in sync", async ({ page, feedPage, sessionApi }) => {
    const tag = `qa${uniqueId(3)}`;
    const content = buildPostContent(tag);
    await sessionApi.createPost(content);
    await feedPage.reload();

    await feedPage.post(content).clickHashtag(tag);
    await feedPage.expectPath(`/hashtags/${tag}`);
    await expect(page.getByTestId("post-card").filter({ hasText: content })).toBeVisible();

    await feedPage.goBack();
    await feedPage.expectPath(/\/$/);
    await feedPage.waitUntilLoaded();

    await feedPage.goForward();
    await feedPage.expectPath(`/hashtags/${tag}`);
  });

  test("TC-E2E-NAV-02: sidebar navigation updates the URL for every primary section", async ({ feedPage }) => {
    const routes = [
      ["notifications", "/notifications"],
      ["hashtags", "/hashtags"],
      ["messages", "/messages"],
      ["bookmarks", "/bookmarks"],
      ["directory", "/directory"],
      ["timeline", "/"],
    ] as const;

    for (const [tab, path] of routes) {
      await feedPage.sidebar.open(tab);
      await feedPage.expectPath(path === "/" ? /\/$/ : path);
    }
  });
});

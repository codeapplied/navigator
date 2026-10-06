# Research: setting up and running a Meta (Facebook / Instagram) business presence through the API instead of business.facebook.com

Sources were read on 2026-09-28. The question: the user has an old public account (not yet confirmed whether it is a Facebook personal profile, a Facebook Page or an Instagram account) that they want to use as a business account, and they want to do the setup and day-to-day management through Meta's APIs rather than by clicking through Meta Business Suite. Eight sub-questions: what is UI-only, the business portfolio, the Page, Instagram, tokens, app modes and App Review, the current API version and deprecations, and a recommended path.

Confidence tags, reused from `docs/research/gtm-engineer-requirements.md`:

- **Verified**: I fetched the page and the claim is on it.
- **Search-only**: seen only in a search-result excerpt or title; I could not fetch or confirm the wording.
- **Secondary**: a blog, vendor or third-party page, not Meta's own.
- **Unverified**: not found in any source I could read. Stated as a best guess only.
- **Judgement**: my synthesis from the sources plus this project's context. Not a sourced claim.

Most Meta Business Help Center pages (facebook.com/business/help/..., help.instagram.com) returned only their title when fetched, because they render with JavaScript. Claims that depend on them are marked Search-only. The developers.facebook.com docs were readable.

## Bottom line

1. **A few steps have no API and must be done once in the UI.** Registering as a Meta developer (phone and email confirmation), creating the App in the App Dashboard, logging in to grant the first token (Graph API Explorer, or "Generate token" in the App Dashboard for Instagram), creating a Facebook Page (the API is "only available to select developers"), converting a personal profile to a Page, switching an Instagram account to professional, editing the Instagram bio/name/picture, and Business Verification (Verified for each, except the profile-to-Page and Instagram-professional switches, which are Search-only / Secondary, §1).
2. **App Review is not needed for managing your own assets.** Standard Access is granted automatically to Business apps, needs no App Review and no Business Verification, and works for anyone with a role on the app, which is the user themself (Verified, §6). Advanced Access, App Review and Business Verification are for serving accounts you don't own or manage.
3. **A business portfolio is optional for this use and can be created by API** (`POST /{user-id}/businesses` with `business_management`), but Meta says "in some cases your app may require Advanced Access" (Verified, §2). The Pages API and the Instagram API only need a Page (or professional Instagram account) that the user can manage, not a portfolio (Verified, §3, §4). A portfolio is needed for System Users (Verified, §5).
4. **A Page's profile can be edited by API** (`POST /{page-id}` with `about`, `description`, `website`, `phone`, `emails`, `hours`, `picture`, cover, and more; `pages_manage_metadata` plus a Page token) (Verified, §3). **An Instagram profile cannot**: the IG User node says Updating "is not supported" (Verified, §4).
5. **Instagram: for one owner managing their own account, use the Instagram API with Instagram Login** if there is no Facebook Page, or with Facebook Login if the account is linked to a Page and hashtag search or product tagging is wanted (Verified, §4). Both need a professional (Business or Creator) account. Both can publish, moderate comments, read insights and handle mentions.
6. **Tokens:** a short-lived user token lasts hours; exchange it for a long-lived one (about 60 days); a Page token fetched with a long-lived user token has "no expiration date". Instagram Login tokens: 1 hour short-lived, 60 days long-lived, refreshable once at least 24 hours old. System User tokens never expire, or 60 days if you choose (Verified, §5).
7. **Current version: Graph API v26.0, released 2026-07-29.** Relevant 2025–2026 changes: v26.0 removed five legacy Page fields on New Pages Experience Pages; v25.0 announced the removal of the Page/Post `*_impressions*` insights metrics at v26.0; Instagram `impressions` and `plays` were deprecated in 2025; v20.0 was retired 2026-09-24 (Verified, §7).
8. **Recommended path (Judgement, §8):** first find out which kind of account it is. Then, once in the UI: register as a developer, create a Business-type app, and (by account type) create or convert to a Page / switch Instagram to professional. From then on everything is scriptable: token exchange, reading `/me/accounts`, editing Page fields, publishing to the Page and to Instagram, reading insights, replying to comments. Add a business portfolio and a System User only when a script needs a token that does not depend on the user's login.

---

## 1. What must be done in the UI no matter what

| Step | Why there is no API | Source | Tag |
| --- | --- | --- | --- |
| **Register as a Meta developer** | "While logged into your Facebook account, go to https://developers.facebook.com/async/registration". Meta sends "a confirmation code to the phone number and email address that you provide". Needs a Facebook account. | `[REGISTER]` | Verified |
| **Create the App** | The create-an-app guide describes only the App Dashboard flow at `developers.facebook.com/apps/creation/` (name, contact email, use cases, optional business portfolio). No API for creating an app is documented. | `[CREATE-APP]` | Verified (that the guide is UI-only); that no API exists anywhere is Unverified |
| **App type must be Business** | "If your current Meta app type is **not** a Business type app you will need to create a new app and select **Business**" (Instagram); Facebook Login for Business also needs "a **business type app**". | `[IG-IGL-START]` `[FBL4B]` | Verified |
| **Log in to grant the first token** | The first User token comes from a person logging in: Graph API Explorer ("The User or Page dropdown menu allows you to get and exchange App, User, and Page access tokens") or, for Instagram Login, App Dashboard > Instagram > API setup > "Generate token". Everything after that can be exchanged by API. | `[EXPLORER]` `[IG-IGL-START]` | Verified |
| **Create a Facebook Page** | Page reference, Creating: "This is only available to select developers. Please contact your Facebook Partner for more information." | `[PAGE-REF]` | Verified |
| **Convert a personal profile to a Page** | No endpoint found in the Page reference or the Pages API docs. Third-party guides describe a one-time "profile to Page migration" tool in the Facebook UI that copies the name, profile picture and cover, turns friends into followers, and does not move posts. Meta's own Help Center page could not be read. | `[PAGE-REF]`; `[SHORTSTACK]` `[LEADSPANDA]` | No API: Judgement (absence in docs read). Tool behaviour: Secondary |
| **Switch Instagram to a professional account** | Meta Business Help Center (search excerpt): "Click Switch to professional account. To set up a creator account, choose Creator. To set up a business account, choose Business." "If your personal account is private, switching to a professional account will make it public." You can switch back. The IG User node has no Creating or Updating operation. | `[IG-PRO]` `[IG-USER-REF]` | Search-only (steps); Verified (no update API) |
| **Edit the Instagram bio, name, website, profile picture** | IG User reference: Creating, Updating and Deleting are each "This operation is not supported." | `[IG-USER-REF]` | Verified |
| **Business Verification** (only if ever needed) | Started in "App Dashboard ... Settings > Basic > Verification"; the verification itself happens in Business Manager. Not needed for apps used only by people with a role on the app. | `[BIZ-VERIF]` | Verified |
| **Link Instagram to a Facebook Page** (only for the Facebook Login route) | Done in the Page's settings or Meta Business Suite; `owned_instagram_accounts` has no POST ("You can't perform this operation on this endpoint"). | `[BIZ-OWNED-IG]`; Help Center `[IG-LINK]` | Verified (no API on that edge); UI steps Search-only |

## 2. Business portfolio (formerly Business Manager)

- **Can be created by API.** `POST https://graph.facebook.com/{version}/{user-id}/businesses` `[BM-START]` (Verified). The reference lists required `name` and `vertical`, and optional `email`, `primary_page`, `timezone_id` and survey fields `[USER-BUSINESSES]` (Verified). The get-started guide lists "Page ID (representing the primary page)", vertical and "App-scoped user ID" as what the call needs `[BM-START]` (Verified). The two pages disagree on whether a Page is required; the reference is the one to trust (Judgement).
- **Permissions:** "Your app also needs the `business_management` permission" and "Your user also needs the `business_management` permission" `[BM-START]` (Verified). `business_management` "allows your app to read and write with the Business Manager API" `[PERMS]` (Verified).
- **Access level:** "Your app needs appropriate Marketing API Access Level to use the Business Manager API. Please note that in some cases your app may require Advanced Access." `[BM-START]` (Verified). Which cases is not stated. Whether a Standard Access app used by its own admin can create a portfolio is **Unverified**; it would be settled by trying the call.
- **App Review / Business Verification:** not mentioned on the Business Manager pages. By the general rule, Standard Access needs neither (§6).
- **Limits:** name errors ("The name you chose for this Business Manager is not valid"; "... same name as one you are already a part of") `[USER-BUSINESSES]`; adding employees is rate-limited (error 17, "resume 24 hours later") `[BM-START]` (both Verified). A cap on how many portfolios one person may create is **Unverified** (the Help Center page returned only its title).
- **Adding an existing Page to the portfolio:** `POST /{business-id}/owned_pages` with `page_id`. "To claim a Page in Business Manager, you must already be an Admin of the Page." Two-factor authentication may be required. Error 3944 if the business already has access `[OWNED-PAGES]` (Verified).
- **`client_pages`** (another business's Page): the reference's Creating section says "You can't perform this operation on this endpoint." `[CLIENT-PAGES]` (Verified). Not relevant for a single owner.
- **Instagram into the portfolio:** `owned_instagram_accounts` has no POST `[BIZ-OWNED-IG]` (Verified). Adding Instagram to a portfolio is UI-only as far as the docs read show (Judgement).
- **Is a portfolio needed at all?** Not for the Pages API or the Instagram API: both need only a Page / professional account the user can act on (§3, §4, Verified). It is needed for System Users (§5, Verified).

## 3. Facebook Page

- **Create a Page by API:** no, "only available to select developers" `[PAGE-REF]` (Verified).
- **Claim an existing Page into a portfolio:** yes, `POST /{business-id}/owned_pages`, as an Admin of the Page (§2, Verified).
- **Edit the Page's profile by API:** yes. `POST /{page-id}` accepts, among others: `about`, `description`, `company_overview`, `mission`, `products`, `general_info`, `website`, `phone`, `emails`, `location`, `hours`, `is_always_open`, `temporary_status`, `category_list`, cover photo and `picture` `[PAGE-REF]` (Verified). Example from Meta: `curl -X POST "https://graph.facebook.com/v25.0/page_id" -d '{"about":"This is an awesome cafe located downtown!"}'` `[MANAGE-PAGES]` (Verified). Settings via `POST /{page-id}/settings` (Verified).
- **Permissions for Page management:** `pages_manage_engagement`, `pages_manage_metadata`, `pages_manage_posts`, `pages_read_engagement`, `pages_read_user_engagement`, `pages_show_list`, plus `publish_video` for video; "For business system users, add `business_management`". The user must be able to perform `CREATE_CONTENT`, `MANAGE` and/or `MODERATE` on the Page `[MANAGE-PAGES]` (Verified). `pages_manage_metadata` lets the app "update settings on the Page" and subscribe to webhooks; `pages_manage_posts` "create, edit and delete your Page posts" `[PERMS]` (Verified). The Page reference does not name the exact permission for each field; cover photo updates note "EDIT_PROFILE and `business_management`" `[PAGE-REF]` (Verified). Which permission each other field needs is **Unverified**; `pages_manage_metadata` with the `MANAGE` task is the likely one (Judgement).
- **Posting:** `GET /{user-id}/accounts` for the Page token, then `POST /{page-id}/feed` with `message` and the Page token `[PAGES-START]` (Verified).
- **Giving a System User access to the Page:** `POST /{page-id}/assigned_users` with `user` (business or system user id) and `tasks`; needs "A Page access token requested by a person who can perform the `MANAGE` task" and `pages_manage_metadata` `[ASSIGNED-USERS]` (Verified).
- **Profile to Page conversion:** no API found (§1). If the old account is a personal profile, the conversion (or creating a new Page) is the one unavoidable UI step on the Facebook side.
- **New Pages Experience:** v26.0 deprecated `current_location`, `genre`, `network`, `parking` and `start_info` on New Pages Experience Pages, with "no replacement", and removed the `auto_publish_page_info_updates` setting `[V26]` (Verified). So a script editing Page fields should not rely on those five (Judgement).

## 4. Instagram

**Two configurations** `[IG-OVERVIEW]` (Verified):

| | Instagram API with Instagram Login | Instagram API with Facebook Login for Business |
| --- | --- | --- |
| Log in with | Instagram credentials; Instagram User tokens | Facebook credentials; Facebook User or Page tokens |
| Facebook Page needed | No ("presence on Instagram only") | Yes: "Instagram professional accounts must be connected to a Facebook Page" |
| Base URL | `graph.instagram.com` `[IG-IGL-START]` | `graph.facebook.com` `[IG-FBL-START]` |
| Publish, comment moderation, insights, mentions | Yes | Yes |
| Hashtag search, product tagging | No | Yes |
| Messaging | Direct in the API | Through the Messenger Platform |
| Permissions | `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_messages`, `instagram_business_manage_comments` `[IG-BIZ-LOGIN]` | `instagram_basic`, `pages_show_list`, plus `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_insights` as needed `[IG-FBL-START]` `[PERMS]` |

- **Account must be professional** (Business or Creator) for both `[IG-IGL-START]` `[IG-FBL-START]` (Verified).
- **Which one for a single owner (Judgement):** Instagram Login if the account stands alone. It avoids the Page link, and the App Dashboard's "Generate token" gives a 60-day token with no code at all. Facebook Login if the user will run a Facebook Page as well and wants one token family for both, or wants hashtag search.
- **Can do by API:** publish images, videos, Reels, Stories and carousels (up to 10) with a two-step container flow (`POST /{ig-id}/media`, then `POST /{ig-id}/media_publish`), 100 API-published posts per 24 hours, JPEG only, no filters or shopping tags, media must be on a public URL `[IG-PUBLISH]`; read and moderate comments; read insights (available for Instagram Login since 2025-01-21); like media and comments (2026-04-22); delete media (2025-12-03, `instagram_manage_contents`) `[IG-CHANGELOG]` (all Verified).
- **Cannot do by API:** create the account, switch it to professional, or edit bio, name, website or profile picture; the IG User node's Creating, Updating and Deleting are "not supported" `[IG-USER-REF]` (Verified).
- **Access level:** "Advanced Access is the access level required if your app serves Instagram professional accounts that you don't own or manage" `[IG-OVERVIEW]` (Verified). Own account = Standard Access.

## 5. Tokens

| Token | How you get it | Lifetime | Source | Tag |
| --- | --- | --- | --- | --- |
| Short-lived User token | Log in (Graph API Explorer, or your own login page) | "expiring in hours" | `[LONG-LIVED]` | Verified |
| Long-lived User token | `GET /oauth/access_token?grant_type=fb_exchange_token&client_id=…&client_secret=…&fb_exchange_token=…` (server side only: it carries the app secret) | "about 60 days" | `[LONG-LIVED]` | Verified |
| Page token | `GET /{app-scoped-user-id}/accounts` with the long-lived User token | "no expiration date and only expire or are invalidated under certain conditions" | `[LONG-LIVED]` | Verified. The conditions are not listed there (Unverified which ones; a password change or removing the app are the usual ones) |
| Instagram Login token | "Generate token" in the App Dashboard (60 days) or Business Login (1 hour); exchange with `GET graph.instagram.com/access_token?grant_type=ig_exchange_token`; refresh with `GET graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token` once at least 24 hours old | 1 hour / 60 days, refreshable for another 60 days | `[IG-IGL-START]` `[IG-BIZ-LOGIN]` | Verified |
| System User token | In the business portfolio: install the app for the system user (`POST /{system-user-id}/applications`), then `POST /{system-user-id}/access_tokens` with `business_app`, `scope`, `appsecret_proof` and optional `set_token_expires_in_60_days=true`; or in the Business Manager UI | "Never expires", or 60 days (Meta recommends 60 days as "security best practice") | `[SU-TOKENS]` | Verified |

**System Users** `[SU-OVERVIEW]` `[SU-CREATE]` (Verified): a non-human account in a business portfolio that "can only access the assets they have permission for". Two kinds: Admin System User and regular System User. Standard Access allows 1 system user plus 1 admin system user; Advanced Access 10 plus 1. Requirements: the business must own the app ("claimed and associated with the business"), have "a real person as an admin user", and the app must have "gone through app review (and verification, if applicable) for required permissions". Create by `POST /{business-id}/system_users` (`name`, `role`) with an admin's token, or in the UI. Then give it the Page with `POST /{page-id}/assigned_users` (§3).

Why they suit scripts (Judgement from the above): the token belongs to the business, not to the person, so it does not die when the person changes their password or logs out, and it can be scoped to one Page. The "app review ... for required permissions" line is ambiguous for a Standard Access app; whether a System User token can be issued with only Standard Access permissions is **Unverified** and would be settled by trying it.

## 6. App modes and App Review

- **Development mode:** the app "can only request permissions from role users"; data it creates (test posts) "can only be seen by role users" until the app goes Live `[APP-MODES]` (Verified). This matters for the user: **posts published through a Development-mode app are visible only to people with a role on the app** until it is switched to Live (Verified). So an own-use app that publishes publicly has to go Live.
- **Live mode:** "Apps in Live mode can request permissions from anyone, but only permissions approved through App Review." Meta advises going Live only after App Review `[APP-MODES]` (Verified). Whether a Business app with Standard Access can switch to Live, and keep working for its own role users, without any App Review, is **Unverified** from the pages read. The Standard Access rules below suggest it can (Judgement).
- **Standard Access:** "Permissions with Standard Access can only be requested from app users who have a role on the requesting app." "Business, Consumer, and Gaming apps are automatically approved for Standard Access." No App Review, no Business Verification `[ACCESS-LEVELS]` (Verified).
- **Business Verification:** "not required" for apps used only by users with "a role on the app itself"; "these users can grant your app any permissions at any time" `[BIZ-VERIF]` (Verified).
- **App Review** is for "apps that need access to data that you do not own or manage" `[PERMS]` (Verified).
- **So, for the user's own Page and Instagram:** they are the app's admin, so every permission in §3 and §4 works at Standard Access with no App Review and no Business Verification (Verified from the rules above; not tested).

## 7. API version and 2025–2026 deprecations

| Item | Detail | Source | Tag |
| --- | --- | --- | --- |
| Current version | **v26.0, released 2026-07-29.** v25.0 (2026-02-18, expires 2028-07-29), v24.0 (2025-10-08), v23.0 (2025-05-29), v22.0 (2025-01-21). Several Meta examples still show v25.0. | `[CHANGELOG]` `[V26-BLOG]` | Verified |
| Retirements | v20.0 deprecated 2026-09-24 (four days before this note); v21.0 on 2027-01-21. | `[V26-BLOG]` | Verified |
| Pages, v26.0 | New Pages Experience Pages lose `current_location`, `genre`, `network`, `parking`, `start_info` and the `auto_publish_page_info_updates` setting. | `[V26]` | Verified |
| Page insights, v25.0 → v26.0 | `page_impressions_unique`, `page_posts_impressions`, `post_impressions_unique`, video impressions and `PAGE_STORY_IMPRESSIONS_BY_STORY_ID` deprecated at v26.0; use `page_total_media_view_unique`, `page_media_view`, `post_total_media_view_unique`, `post_media_view`, `STORY_MEDIA_VIEW`. `metadata=1` no longer returns metadata. | `[V25]` | Verified |
| Graph protocol, v26.0 | `pretty`, `debug`, `date_format`, root `GET /?ids=…` and legacy ETag handling disabled. | `[V26]` | Verified |
| Webhooks | From 2026-03-31, webhook mTLS certificate signed by Meta's own CA instead of DigiCert. | `[V25]` | Verified |
| Instagram metrics | `impressions`, `plays`, `clips_replays_count` deprecated (v22.0+, all versions from 2025-04-21); `video_views`, `email_contacts` removed 2025-01-08. `views` is the replacement metric. | `[IG-CHANGELOG]` | Verified |
| Instagram scopes | Old Instagram Login scope names deprecated 2025-01-27; use `instagram_business_*`. | `[IG-CHANGELOG]` `[IG-BIZ-LOGIN]` | Verified |
| Instagram v1.0 endpoints | Deprecated, deadline 2025-05-20. | `[IG-CHANGELOG]` | Verified |
| Instagram Basic Display API | Ended 2024-12-04 (older than the window, but it is why old tutorials fail). | `[BASIC-DISPLAY]` | Search-only |
| Instagram, v26.0 | Explore Feed ad placement removed (ads only). | `[V26]` | Verified |

---

## 8. Recommended path

Judgement throughout, built on the Verified facts above. Two decisions come first, and only the user can answer them:

- **Which account is the "old public account"?** A Facebook personal profile, a Facebook Page, or an Instagram account. It decides which UI step is unavoidable.
- **Which surfaces will the business use?** Facebook Page only, Instagram only, or both.

### Once, in the UI (roughly 30–60 minutes, no API exists)

1. **Register as a Meta developer** at `developers.facebook.com/async/registration` while logged into Facebook; confirm phone and email `[REGISTER]`.
2. **Create one App, type Business**, in the App Dashboard. Do not connect a business portfolio yet (it is optional) `[CREATE-APP]`. Add the use cases for Pages and/or Instagram.
3. **Make the account a business asset**, by what it is:
   - *Facebook personal profile*: the profile itself cannot be managed by the Pages API. Either run the one-time profile-to-Page conversion in Facebook (Secondary: it keeps name, pictures and followers, not posts, and is one-time) or create a new Page and keep the profile private. Creating the Page is UI-only `[PAGE-REF]`.
   - *Facebook Page*: nothing to do; the user must be its admin (the `MANAGE` task).
   - *Instagram account*: in the Instagram app, Settings > "Switch to professional account", choose Business or Creator `[IG-PRO]`. A private account becomes public.
   - *Instagram plus a Page* (only for the Facebook Login route): link them in the Page's settings.
4. **Fill in the Instagram profile** (bio, website, picture) in the app: there is no API for it `[IG-USER-REF]`.
5. **Get the first token by logging in:**
   - Facebook: Graph API Explorer, pick the app, add `pages_show_list`, `pages_read_engagement`, `pages_manage_metadata`, `pages_manage_posts`, `pages_manage_engagement` (plus `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_insights` if Instagram goes through the Page), click Generate Access Token `[EXPLORER]`.
   - Instagram only: App Dashboard > Instagram > API setup > Generate token; this token is already long-lived (60 days) `[IG-IGL-START]`.
6. **Switch the app to Live** once the first test post works, so posts are public; in Development mode they are visible only to role users `[APP-MODES]`. (Whether Live needs any review for a Standard Access own-use app is Unverified; check the App Dashboard's prompt when switching.)

Keep the app secret and tokens out of the repo: this repo commits `data/navigator.db`, so tokens belong in an environment variable or an untracked `.env`, not the DB (Judgement).

### From then on, by API

```bash
V=v26.0
# 1. Short-lived user token -> long-lived (about 60 days). Server side only: uses the app secret.
curl -s "https://graph.facebook.com/$V/oauth/access_token?grant_type=fb_exchange_token&client_id=$APP_ID&client_secret=$APP_SECRET&fb_exchange_token=$SHORT_USER_TOKEN"

# 2. Pages you manage, each with a Page token that has no expiry date.
curl -s "https://graph.facebook.com/$V/me/accounts?access_token=$LONG_USER_TOKEN"

# 3. Edit the Page profile.
curl -s -X POST "https://graph.facebook.com/$V/$PAGE_ID" \
  -d "about=Short tagline" -d "website=https://example.com" -d "phone=+91 ..." \
  -d "access_token=$PAGE_TOKEN"

# 4. Post to the Page.
curl -s -X POST "https://graph.facebook.com/$V/$PAGE_ID/feed" \
  -d "message=Hello from the API" -d "access_token=$PAGE_TOKEN"

# 5a. Instagram through the Page: find the IG user id.
curl -s "https://graph.facebook.com/$V/$PAGE_ID?fields=instagram_business_account&access_token=$PAGE_TOKEN"

# 5b. Instagram Login route: refresh the 60-day token (once it is 24h+ old).
curl -s "https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=$IG_TOKEN"

# 6. Publish to Instagram: container, then publish. HOST is graph.instagram.com (Instagram Login)
#    or graph.facebook.com (Facebook Login). The image must be a public JPEG URL.
curl -s -X POST "https://$HOST/$V/$IG_ID/media" -H "Authorization: Bearer $IG_TOKEN" \
  -H "Content-Type: application/json" -d '{"image_url":"https://example.com/a.jpg","caption":"Hi"}'
curl -s -X POST "https://$HOST/$V/$IG_ID/media_publish" -H "Authorization: Bearer $IG_TOKEN" \
  -H "Content-Type: application/json" -d '{"creation_id":"<container id from the call above>"}'
```

The same in bun/TypeScript, reading secrets from the environment (a sketch, not run):

```ts
const V = "v26.0";
const G = `https://graph.facebook.com/${V}`;

async function graph(path: string, params: Record<string, string>, method = "GET") {
  const qs = new URLSearchParams(params);
  const res = method === "GET"
    ? await fetch(`${G}/${path}?${qs}`)
    : await fetch(`${G}/${path}`, { method, body: qs });
  const body = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(body.error));
  return body;
}

const { data: pages } = await graph("me/accounts", { access_token: process.env.META_USER_TOKEN! });
const page = pages[0]; // { id, name, access_token, tasks }
await graph(page.id, { about: "Short tagline", access_token: page.access_token }, "POST");
await graph(`${page.id}/feed`, { message: "Hello from the API", access_token: page.access_token }, "POST");
```

### Later, only if needed: portfolio and System User

When a script must keep working without the user's login (a scheduled poster, say), add, all by API once there is a token with `business_management`:

1. `POST /{user-id}/businesses` (`name`, `vertical`) to create the portfolio `[USER-BUSINESSES]`. It may need Advanced Access in some cases `[BM-START]`; if the call is refused, create it in the UI instead.
2. `POST /{business-id}/owned_pages` (`page_id`) to claim the Page `[OWNED-PAGES]`. Connect the app to the portfolio (App Dashboard, UI).
3. `POST /{business-id}/system_users` (`name`, `role`) `[SU-CREATE]`, then `POST /{system-user-id}/applications` and `POST /{system-user-id}/access_tokens` with `set_token_expires_in_60_days=true` `[SU-TOKENS]`.
4. `POST /{page-id}/assigned_users` (`user`, `tasks=["CREATE_CONTENT","MODERATE","ANALYZE"]`) `[ASSIGNED-USERS]`.

**The option passed over:** doing the portfolio and System User first. It is the "production" pattern, but it adds three moving parts (portfolio, app ownership, system user) whose Standard Access behaviour is Unverified, before the user has posted anything. The long-lived Page token does the same job for one owner and needs no portfolio. Moving to a System User later is additive and easy to reverse (Judgement).

## Open uncertainties

- Whether `POST /{user-id}/businesses` works at Standard Access for the app's own admin ("in some cases ... Advanced Access").
- Whether a System User token can be issued for a Standard Access app ("gone through app review ... for required permissions").
- Whether switching a Standard Access Business app to Live requires any review.
- The exact permission each Page field needs; the reference names only the cover photo's.
- The profile-to-Page conversion and the Instagram professional switch rest on Help Center search excerpts and third-party guides; the Help Center pages returned only titles.
- The conditions that invalidate a "no expiration" Page token are not listed on the page read.
- A per-person limit on the number of business portfolios was not found.
- None of the calls were run: no login, no app, no token (per the task's limits).

---

## Sources

Meta for Developers (read 2026-09-28, Verified unless marked):

- `[REGISTER]` Register as a Meta developer: https://developers.facebook.com/docs/development/register
- `[CREATE-APP]` Create an app: https://developers.facebook.com/docs/development/create-an-app
- `[APP-MODES]` App modes: https://developers.facebook.com/docs/development/build-and-test/app-modes
- `[ACCESS-LEVELS]` Access levels: https://developers.facebook.com/docs/graph-api/overview/access-levels
- `[PERMS]` Permissions reference: https://developers.facebook.com/docs/permissions
- `[BIZ-VERIF]` Business Verification: https://developers.facebook.com/docs/development/release/business-verification
- `[EXPLORER]` Graph API Explorer guide: https://developers.facebook.com/docs/graph-api/guides/explorer
- `[LONG-LIVED]` Get long-lived access tokens: https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived
- `[FBL4B]` Facebook Login for Business: https://developers.facebook.com/docs/facebook-login/facebook-login-for-business
- `[BM-START]` Business Manager API, get started: https://developers.facebook.com/docs/marketing-api/business-manager/get-started
- `[USER-BUSINESSES]` User businesses edge (shows v26.0): https://developers.facebook.com/docs/graph-api/reference/user/businesses/
- `[BIZ-REF]` Business node reference: https://developers.facebook.com/docs/graph-api/reference/business/
- `[OWNED-PAGES]` Business owned_pages: https://developers.facebook.com/docs/graph-api/reference/business/owned_pages/
- `[CLIENT-PAGES]` Business client_pages: https://developers.facebook.com/docs/graph-api/reference/business/client_pages/
- `[BIZ-OWNED-IG]` Business owned_instagram_accounts: https://developers.facebook.com/docs/graph-api/reference/business/owned_instagram_accounts/
- `[SU-OVERVIEW]` System users overview: https://developers.facebook.com/docs/marketing-api/system-users/overview
- `[SU-CREATE]` Create, retrieve and update system users: https://developers.facebook.com/docs/marketing-api/system-users/create-retrieve-update
- `[SU-TOKENS]` Install apps and generate tokens: https://developers.facebook.com/docs/marketing-api/system-users/install-apps-and-generate-tokens
- `[PAGE-REF]` Page node reference: https://developers.facebook.com/docs/graph-api/reference/page/
- `[ASSIGNED-USERS]` Page assigned_users: https://developers.facebook.com/docs/graph-api/reference/page/assigned_users/
- `[PAGES-OVERVIEW]` Pages API overview: https://developers.facebook.com/docs/pages-api/overview
- `[PAGES-START]` Pages API getting started: https://developers.facebook.com/docs/pages-api/getting-started
- `[MANAGE-PAGES]` Manage a Page: https://developers.facebook.com/docs/pages-api/manage-pages
- `[IG-OVERVIEW]` Instagram Platform overview: https://developers.facebook.com/docs/instagram-platform/overview
- `[IG-IGL-START]` Instagram API with Instagram Login, get started: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/get-started
- `[IG-BIZ-LOGIN]` Business Login for Instagram: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login
- `[IG-FBL-START]` Instagram API with Facebook Login, get started: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/get-started
- `[IG-PUBLISH]` Content publishing: https://developers.facebook.com/docs/instagram-platform/content-publishing
- `[IG-USER-REF]` IG User reference: https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user
- `[IG-CHANGELOG]` Instagram Platform changelog: https://developers.facebook.com/docs/instagram-platform/changelog
- `[CHANGELOG]` Graph API changelog: https://developers.facebook.com/docs/graph-api/changelog
- `[V26]` Graph API v26.0 changelog: https://developers.facebook.com/docs/graph-api/changelog/version26.0/
- `[V25]` Graph API v25.0 changelog: https://developers.facebook.com/docs/graph-api/changelog/version25.0/
- `[V26-BLOG]` Introducing Graph API v26.0 and Marketing API v26.0 (2026-07-29): https://developers.facebook.com/blog/post/2026/07/29/introducing-graph-api-v26-and-marketing-api-v26/
- `[BASIC-DISPLAY]` Update on Instagram Basic Display API (2024-09-04) (Search-only, title and date seen in search): https://developers.facebook.com/blog/post/2024/09/04/update-on-instagram-basic-display-api/

Meta Business / Instagram Help Center (fetch returned only the page title; Search-only):

- `[IG-PRO]` Set up a professional Instagram account: https://www.facebook.com/business/help/502981923235522 and https://help.instagram.com/502981923235522
- `[IG-LINK]` Add or remove an Instagram account from your Facebook Page: https://www.facebook.com/business/help/898752960195806
- Create a business portfolio in Meta Business Suite: https://www.facebook.com/business/help/1710077379203657
- Verify your business in Meta Business Suite: https://www.facebook.com/business/help/2058515294227817
- Differences between profile, Page and group (fetched; no conversion content): https://www.facebook.com/help/116067818477568/

Secondary (profile-to-Page conversion; not fetched, search excerpts only):

- `[SHORTSTACK]` ShortStack, How to convert a Facebook profile to a business Page: https://www.shortstack.com/blog/how-to-convert-a-facebook-profile-to-a-fan-page/
- `[LEADSPANDA]` LeadsPanda, How to convert a personal Facebook profile to a business Page: https://leadspanda.com/blog/how-to-convert-a-personal-facebook-profile-to-a-business-page/

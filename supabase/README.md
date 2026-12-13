# Supabase Chat Backend

Database schema, triggers, Row Level Security (RLS) policies, explicit role grants, Storage buckets, and Realtime configuration for the real-time web chat application.

## Structure

- `migrations/001_init_chat_schema.sql` — Initial 1:1 DM schema (`profiles`, `friend_requests`, `messages`).
- `migrations/002_groups_communities_slack.sql` — Additive migration for Groups, Communities/Channels, Slack Threads, Pins, Edits, Custom Statuses, and Message Reactions.
- `migrations/003_media_attachments_stories.sql` — Additive migration for File/Document Attachments, Voice Notes, 24-Hour Stories, Story Views, and Storage buckets/policies.
- `migrations/004_calls_and_huddles.sql` — Additive migration for 1:1 Call History Logs and Active Channel Huddles.
- `migrations/005_performance_ux_polish.sql` — Additive migration for Last Seen, Avatar Storage, Unread Tracking (`conversation_reads`), Performance Indexes, `REPLICA IDENTITY FULL`, and Global Search RPC (`search_user_messages`).
- `migrations/006_discord_features.sql` — Additive migration for Discord-style Voice Channels, Channel Categories, Role Colors, and User Profile Popouts.
- `migrations/007_superapp_final_features.sql` — Additive migration for Presence States, Quoted Replies, Forwarding, Disappearing Messages, Slowmode, Starred/Saved Messages, Polls, Channel Bookmarks, and Custom Server Roles.
- `migrations/008_server_delete_and_management.sql` — Additive migration for safe server/channel deletion RPCs (`delete_community`, `delete_channel`), admin helper functions, and management RLS policies.

## Tables

### Core 1:1 Chat (`001_init_chat_schema.sql`)

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `public.profiles` | User profile records synced from `auth.users` | `id` (PK, FK `auth.users`), `username` (unique), `email` (unique), `avatar`, `bio`, `banner_color`, `status_emoji`, `status_text`, `presence_status` (`online` \| `idle` \| `dnd` \| `invisible`), `last_seen_at`, `created_at` |
| `public.friend_requests` | Friend connections and request state | `id` (PK), `sender_id`, `receiver_id`, `status` (`pending` \| `accepted` \| `rejected`), `created_at` |
| `public.messages` | Direct 1:1 chat messages between friends (with optional attachments, replies, forwarding, expiry) | `id` (PK), `sender_id`, `receiver_id`, `text` (default `''`), `status` (`sent` \| `delivered` \| `read`), `reply_to_id`, `is_forwarded`, `expires_at`, `attachment_url`, `attachment_name`, `attachment_type` (`image` \| `audio` \| `document`), `attachment_size`, `created_at` |

### Groups, Communities & Slack Features (`002_groups_communities_slack.sql`)

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `public.communities` | Workspaces / Communities with invite codes | `id` (PK), `name`, `description`, `icon`, `owner_id`, `invite_code` (unique), `created_at` |
| `public.community_members` | Community membership and roles | `(community_id, user_id)` (PK), `role` (`owner` \| `admin` \| `member`), `role_color`, `custom_role_id`, `joined_at` |
| `public.conversations` | Standalone groups and community channels | `id` (PK), `type` (`group` \| `channel`), `channel_type` (`text` \| `voice`), `category`, `community_id`, `name`, `description`, `is_private`, `slowmode_seconds`, `disappearing_seconds`, `created_by`, `created_at` |
| `public.conversation_members` | Group and channel membership | `(conversation_id, user_id)` (PK), `role` (`admin` \| `member`), `joined_at` |
| `public.channel_messages` | Group/channel messages with threads, pins, edits, replies, forwarding, expiry, and attachments | `id` (PK), `conversation_id`, `sender_id`, `parent_message_id`, `reply_to_id`, `is_forwarded`, `expires_at`, `text` (default `''`), `is_pinned`, `edited_at`, `attachment_url`, `attachment_name`, `attachment_type`, `attachment_size`, `created_at` |
| `public.message_reactions` | Emoji reactions for both DMs and channel messages | `id` (PK), `dm_message_id`, `channel_message_id`, `user_id`, `emoji`, `created_at` |

### Media Attachments & 24-Hour Stories (`003_media_attachments_stories.sql`)

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `public.stories` | Ephemeral 24-hour user stories (image, video, or text) | `id` (PK), `user_id`, `media_url`, `media_type` (`image` \| `video` \| `text`), `caption`, `bg_color`, `created_at`, `expires_at` |
| `public.story_views` | Tracks which users viewed each story | `(story_id, viewer_id)` (PK), `viewed_at` |

### Calls & Huddles (`004_calls_and_huddles.sql`)

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `public.call_logs` | 1:1 voice/video call history | `id` (PK), `caller_id`, `receiver_id`, `call_type` (`voice` \| `video`), `status` (`ringing` \| `answered` \| `missed` \| `declined` \| `ended`), `started_at`, `ended_at`, `duration_seconds` |
| `public.huddles` | Active audio/screen-share huddles in groups & channels | `id` (PK), `conversation_id` (unique), `started_by`, `is_active`, `created_at` |

### Performance & UX Polish (`005_performance_ux_polish.sql`)

| Table / RPC | Purpose | Key Columns / Details |
| --- | --- | --- |
| `public.conversation_reads` | Per-user unread tracking for groups & channels | `(conversation_id, user_id)` (PK), `last_read_at` |
| `public.search_user_messages(search_query text)` | Global message search across DMs and channels | `SECURITY INVOKER` SQL RPC, `ILIKE` match, returns up to 25 rows ordered by `created_at desc` |

### Superapp Final Features (`007_superapp_final_features.sql`)

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `public.saved_messages` | Starred / saved DMs and channel messages | `id` (PK), `user_id`, `dm_message_id`, `channel_message_id`, `created_at` |
| `public.polls` | Group/channel and DM polls | `id` (PK), `conversation_id`, `dm_peer_id`, `creator_id`, `question`, `options` (`jsonb`), `allow_multiple`, `expires_at`, `created_at` |
| `public.poll_votes` | User votes on poll options | `(poll_id, user_id, option_id)` (PK), `created_at` |
| `public.channel_bookmarks` | Pinned link bookmarks in channels/groups | `id` (PK), `conversation_id`, `title`, `url`, `created_by`, `created_at` |
| `public.server_roles` | Custom Discord-style community roles | `id` (PK), `community_id`, `name`, `color`, `can_manage_channels`, `can_kick`, `created_at` |

### Functions & Triggers

- `public.handle_new_user()` + trigger `on_auth_user_created`: Automatically inserts a `public.profiles` row on `auth.users` insert.
- `public.are_friends(user1 uuid, user2 uuid)`: Returns `true` when an `accepted` row exists between `user1` and `user2` in either direction.
- `public.is_community_member(comm_id uuid, uid uuid)`: `security definer` helper returning `true` if `uid` belongs to `comm_id`.
- `public.is_conversation_member(conv_id uuid, uid uuid)`: `security definer` helper returning `true` if `uid` belongs to `conv_id`.
- `public.is_community_admin(comm_id uuid, uid uuid)`: `security definer` helper returning `true` if `uid` is `owner_id` or has `role in ('owner', 'admin')` in `comm_id`.
- `public.is_conversation_admin(conv_id uuid, uid uuid)`: `security definer` helper returning `true` if `uid` is `created_by` or has `role = 'admin'` in `conv_id`.
- `public.delete_community(p_community_id uuid)`: `security definer` RPC verifying `owner_id = auth.uid()`, cleaning up all dependent rows, and deleting the community.
- `public.delete_channel(p_conversation_id uuid)`: `security definer` RPC verifying creator, group admin, or community owner/admin, cleaning up dependent rows, and deleting the channel/group.

## Row Level Security (RLS) & GRANTs

RLS is enabled on all tables for the `authenticated` role, with explicit `GRANT` statements on all tables added in `002_` and `003_`:

- **`public.profiles`**: `SELECT` for all authenticated users; `UPDATE` only when `auth.uid() = id`.
- **`public.friend_requests`**: `SELECT` for `sender_id` or `receiver_id`; `INSERT` when `auth.uid() = sender_id` and `sender_id <> receiver_id`; `UPDATE` for `receiver_id`.
- **`public.messages`**: `SELECT` for `sender_id` or `receiver_id`; `INSERT` when `auth.uid() = sender_id` and `public.are_friends(sender_id, receiver_id)`; `UPDATE` for `receiver_id`.
- **`public.communities`**: `SELECT` for authenticated users (enables invite-code lookup); `INSERT`/`UPDATE`/`DELETE` restricted to `owner_id`.
- **`public.community_members`**: `SELECT` for community members; `INSERT` for self-join or community owner; `UPDATE` for community owner; `DELETE` for self-leave or community owner/admin (`public.is_community_admin`).
- **`public.conversations`**: `SELECT` for conversation members, creator, or community members on non-private channels; `INSERT` for `created_by` (and community member if scoped to a community); `UPDATE`/`DELETE` for `created_by`, group admin (`public.is_conversation_admin`), or community owner/admin (`public.is_community_admin`).
- **`public.conversation_members`**: `SELECT` for conversation members or parent community members on public channels; `INSERT` for self-join or conversation creator; `UPDATE` for conversation creator; `DELETE` for self-leave or conversation creator.
- **`public.channel_messages`**: `SELECT`/`INSERT` (`auth.uid() = sender_id`) for conversation members or public community channel members; `UPDATE` for author or members (pinning); `DELETE` for author.
- **`public.message_reactions`**: `SELECT`/`INSERT` (`auth.uid() = user_id`) when the user can access the target DM or channel message; `DELETE` for `auth.uid() = user_id`.
- **`public.stories`** (`GRANT SELECT, INSERT, UPDATE, DELETE`): `SELECT` when `expires_at > now()` and (`user_id = auth.uid()` or `public.are_friends(auth.uid(), user_id)`); `INSERT`/`DELETE` when `auth.uid() = user_id`.
- **`public.story_views`** (`GRANT SELECT, INSERT`): `SELECT` when `viewer_id = auth.uid()` or the story belongs to `auth.uid()`; `INSERT` when `viewer_id = auth.uid()`.
- **`public.call_logs`** (`GRANT SELECT, INSERT, UPDATE, DELETE`): `SELECT`/`UPDATE` for `caller_id` or `receiver_id`; `INSERT` when `auth.uid() = caller_id` and `public.are_friends(caller_id, receiver_id)`.
- **`public.huddles`** (`GRANT SELECT, INSERT, UPDATE, DELETE`): `SELECT`/`UPDATE`/`DELETE` for conversation members (`public.is_conversation_member`); `INSERT` when `auth.uid() = started_by` and `public.is_conversation_member(conversation_id, auth.uid())`.
- **`public.conversation_reads`** (`GRANT SELECT, INSERT, UPDATE`): `SELECT`/`INSERT`/`UPDATE` when `auth.uid() = user_id`.
- **`public.search_user_messages(text)`** (`GRANT EXECUTE`): Runs as `SECURITY INVOKER` so RLS on `messages` and `channel_messages` is enforced for the caller.
- **`public.saved_messages`** (`GRANT SELECT, INSERT, UPDATE, DELETE`): `SELECT`/`INSERT`/`DELETE` when `auth.uid() = user_id`.
- **`public.polls`** (`GRANT SELECT, INSERT, UPDATE, DELETE`): `SELECT`/`INSERT` (`auth.uid() = creator_id`) for conversation members or DM participants; `DELETE` for `creator_id`.
- **`public.poll_votes`** (`GRANT SELECT, INSERT, UPDATE, DELETE`): `SELECT`/`INSERT` (`auth.uid() = user_id`) when the user can access the parent poll; `DELETE` when `auth.uid() = user_id`.
- **`public.channel_bookmarks`** (`GRANT SELECT, INSERT, UPDATE, DELETE`): `SELECT`/`INSERT` (`auth.uid() = created_by`)/`DELETE` for conversation members (`public.is_conversation_member`).
- **`public.server_roles`** (`GRANT SELECT, INSERT, UPDATE, DELETE`): `SELECT` for community members (`public.is_community_member`); `INSERT`/`UPDATE`/`DELETE` for community owners and admins.

## Storage Buckets & Policies

Two public buckets with a 25 MB (`26214400` bytes) file size limit, plus a public `avatars` bucket with a 5 MB (`5242880` bytes) limit:

- `chat-attachments` (25 MB)
- `stories-media` (25 MB)
- `avatars` (5 MB)

`storage.objects` RLS policies for `authenticated`:

- `SELECT`: Allowed on all three buckets.
- `INSERT` / `DELETE` (and `UPDATE` on `avatars`): Allowed only within the user's own folder (`(storage.foldername(name))[1] = auth.uid()::text`).

## Realtime

The `supabase_realtime` publication includes:

- `public.messages`
- `public.friend_requests`
- `public.communities`
- `public.community_members`
- `public.conversations`
- `public.conversation_members`
- `public.channel_messages`
- `public.message_reactions`
- `public.stories`
- `public.story_views`
- `public.call_logs`
- `public.huddles`
- `public.polls`
- `public.poll_votes`
- `public.channel_bookmarks`
- `public.server_roles`

`REPLICA IDENTITY FULL` is enabled on `public.messages`, `public.channel_messages`, `public.message_reactions`, and `public.friend_requests` so Realtime `UPDATE` and `DELETE` events include full row data.

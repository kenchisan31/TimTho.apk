// Chỉ tạo bảng mới. Khóa giao dịch tránh hai lần khởi tạo đồng thời.
export const FEED_SCHEMA = `DO $feed_schema$
BEGIN
  PERFORM pg_advisory_xact_lock(743190261);
  CREATE TABLE IF NOT EXISTS feed_posts (
    id text PRIMARY KEY,
    author_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('hire','work','share')),
    title text NOT NULL,
    body text NOT NULL,
    city text NOT NULL,
    lat_cell integer,
    lng_cell integer,
    photos text NOT NULL DEFAULT '[]',
    created_at bigint NOT NULL,
    boost_until bigint NOT NULL DEFAULT 0,
    hidden boolean NOT NULL DEFAULT false
  );
  CREATE INDEX IF NOT EXISTS idx_feed_posts_created ON feed_posts(created_at DESC);
  CREATE TABLE IF NOT EXISTS feed_likes (
    post_id text NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (post_id,user_id)
  );
  CREATE TABLE IF NOT EXISTS feed_comments (
    id text PRIMARY KEY,
    post_id text NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
    author_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body text NOT NULL,
    created_at bigint NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_feed_comments_post ON feed_comments(post_id,created_at);
  CREATE TABLE IF NOT EXISTS feed_reports (
    post_id text NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason text NOT NULL,
    created_at bigint NOT NULL,
    PRIMARY KEY (post_id,user_id)
  );
END; $feed_schema$`;

// Áp dụng cả với cơ sở dữ liệu đã có bảng tin.
export const FEED_REPLIES_SCHEMA = `DO $feed_replies$
BEGIN
  PERFORM pg_advisory_xact_lock(743190261);
  ALTER TABLE feed_comments ADD COLUMN IF NOT EXISTS parent_id text REFERENCES feed_comments(id) ON DELETE CASCADE;
  CREATE INDEX IF NOT EXISTS idx_feed_comments_parent ON feed_comments(post_id,parent_id,created_at);
END; $feed_replies$`;

export const FEED_REACTIONS_SCHEMA = `DO $feed_reactions$
BEGIN
  PERFORM pg_advisory_xact_lock(743190261);
  ALTER TABLE feed_likes ADD COLUMN IF NOT EXISTS reaction text NOT NULL DEFAULT 'like'
    CHECK (reaction IN ('like','love','care','haha','wow','sad','angry'));
  CREATE TABLE IF NOT EXISTS feed_comment_reactions (
    comment_id text NOT NULL REFERENCES feed_comments(id) ON DELETE CASCADE,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reaction text NOT NULL CHECK (reaction IN ('like','love','care','haha','wow','sad','angry')),
    PRIMARY KEY (comment_id,user_id)
  );
END; $feed_reactions$`;

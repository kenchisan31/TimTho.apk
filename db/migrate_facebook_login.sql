-- Thêm đăng nhập Facebook và liên kết Facebook ID với tài khoản hiện có.
create table if not exists social_accounts (
  provider text not null check (provider in ('facebook')),
  provider_user_id text not null,
  user_id text not null references users(id) on delete cascade,
  created_at bigint not null default 0,
  primary key (provider, provider_user_id),
  unique (provider, user_id)
);
create index if not exists idx_social_accounts_user on social_accounts (user_id);

create table if not exists facebook_deletion_requests (
  confirmation_code text primary key,
  completed_at bigint not null default 0
);

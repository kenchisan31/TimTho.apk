-- Mã bàn giao phiên đăng nhập từ Android, dùng một lần và hết hạn sau 2 phút.
create table if not exists facebook_native_login_tickets (
  ticket_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  role_kept boolean not null default false,
  expires_at bigint not null
);
create index if not exists idx_facebook_native_tickets_expiry on facebook_native_login_tickets (expires_at);

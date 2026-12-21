-- Chạy 1 lần trên Neon (SQL Editor): ô đồng ý riêng để hồ sơ thợ hiện công khai trên Google (mặc định TẮT)
alter table workers add column if not exists listed boolean not null default false;

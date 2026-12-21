-- Offline map files (scripts/make-map.sh): readable by anyone, so phones can
-- download them with no account. Only the project's own keys can upload.
insert into storage.buckets (id, name, public, file_size_limit)
values ('maps', 'maps', true, 2147483648)
on conflict (id) do update set public = true;

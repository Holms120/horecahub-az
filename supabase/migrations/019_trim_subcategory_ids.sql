-- An id typed with a trailing space in the admin panel ('delivery_apps ') never
-- matched its translations.
update public.subcategories set id = trim(id), key = trim(key)
where id <> trim(id) or key <> trim(key);

alter table public.subcategories add constraint subcategories_id_trimmed check (id = trim(id) and id <> '');
alter table public.categories    add constraint categories_id_trimmed    check (id = trim(id) and id <> '');

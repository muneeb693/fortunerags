begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.admin_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role = 'admin'),
  display_name text not null default '' check (length(display_name) <= 120),
  created_at timestamptz not null default now()
);
create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admin_profiles where id = (select auth.uid()) and role = 'admin') $$;
revoke all on function private.is_admin() from public, anon, authenticated;
grant execute on function private.is_admin() to authenticated;
create function public.admin_access() returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.is_admin() $$;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 120),
  slug text not null unique check (length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create function private.valid_features(features jsonb) returns boolean
language sql immutable set search_path = ''
as $$
  select case when jsonb_typeof(features) <> 'array' then false else
    jsonb_array_length(features) <= 30 and not exists (
      select 1 from jsonb_array_elements(features) as feature(value) where
        case when jsonb_typeof(value) <> 'array' then true else
          jsonb_array_length(value) <> 2 or jsonb_typeof(value->0) <> 'string'
          or jsonb_typeof(value->1) <> 'string' or length(trim(value->>0)) not between 1 and 160
          or length(trim(value->>1)) not between 1 and 1000 end
    ) end
$$;
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and slug not in ('admin','index','about','products','contact','warehouse','inquiry','packaging')),
  name text not null check (length(trim(name)) between 1 and 160),
  sku text check (length(trim(sku)) between 1 and 80),
  category_id uuid references public.categories(id) on delete restrict,
  summary text not null check (length(trim(summary)) between 1 and 500),
  description text not null default '' check (length(description) <= 12000),
  headline text not null check (length(trim(headline)) between 1 and 200),
  features jsonb not null default '[]' check (private.valid_features(features)),
  status text not null default 'draft' check (status in ('draft','active','archived')),
  status_before_archive text check (status_before_archive in ('draft','active')),
  visible boolean not null default false,
  featured boolean not null default false,
  show_price boolean not null default false,
  show_availability boolean not null default false,
  minimum_order numeric(16,3) check (minimum_order > 0 and minimum_order <> 'NaN'::numeric),
  selling_price numeric(16,4) check (selling_price >= 0 and selling_price <> 'NaN'::numeric),
  cost_price numeric(16,4) check (cost_price >= 0 and cost_price <> 'NaN'::numeric),
  currency text check (currency in ('USD','PKR','EUR','GBP','AED')),
  unit text check (unit in ('KG','LB','Pieces','Bales','Cartons','Metric Tonnes')),
  price_updated_at timestamptz,
  sort_order integer not null default 1000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((selling_price is null and cost_price is null) or (currency is not null and unit is not null))
);
create unique index products_sku_ci on public.products(lower(trim(sku))) where sku is not null;
create index products_category_id on public.products(category_id);
create index products_public_order on public.products(sort_order, slug) where visible and status = 'active';

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  position integer not null check (position between 0 and 9),
  asset_key text check (asset_key ~ '^[a-z0-9-]+$'),
  storage_path text check (storage_path ~ '^catalogue/[0-9a-f-]{36}\.(jpg|png|webp|avif)$'),
  alt text not null default '' check (length(alt) <= 200),
  created_at timestamptz not null default now(),
  unique(product_id, position),
  check (num_nonnulls(asset_key, storage_path) = 1)
);
create unique index product_images_storage_path on public.product_images(storage_path) where storage_path is not null;

create table public.inventory (
  product_id uuid primary key references public.products(id) on delete cascade,
  quantity numeric(16,3) check (quantity >= 0 and quantity <> 'NaN'::numeric),
  minimum_stock numeric(16,3) check (minimum_stock >= 0 and minimum_stock <> 'NaN'::numeric),
  updated_at timestamptz not null default now()
);
create table public.stock_movements (
  id bigint generated always as identity primary key,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  previous_quantity numeric(16,3),
  new_quantity numeric(16,3) not null,
  difference numeric(17,3) generated always as (new_quantity - previous_quantity) stored,
  unit text not null,
  reason text not null check (length(trim(reason)) between 1 and 500),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  created_at timestamptz not null default now()
);
create table public.price_history (
  id bigint generated always as identity primary key,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  previous_price numeric(16,4),
  new_price numeric(16,4),
  previous_cost numeric(16,4),
  new_cost numeric(16,4),
  previous_currency text,
  currency text,
  previous_unit text,
  unit text,
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  created_at timestamptz not null default now()
);
create table public.activity_logs (
  id bigint generated always as identity primary key,
  entity text not null,
  entity_id uuid,
  action text not null,
  label text not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  created_at timestamptz not null default now()
);
create table public.site_settings (
  id integer primary key default 1 check (id = 1),
  quote_phone text check (quote_phone ~ '^\+[1-9][0-9]{7,14}$'),
  contact_email text check (length(contact_email) <= 254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  updated_at timestamptz not null default now()
);
create index stock_history_product on public.stock_movements(product_id, created_at desc);
create index price_history_product on public.price_history(product_id, created_at desc);
create index activity_logs_recent on public.activity_logs(created_at desc, id desc);

create function private.touch() returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := clock_timestamp(); return new; end $$;
create function private.audit() returns trigger language plpgsql security definer set search_path = ''
as $$
declare row_data jsonb; event_name text := lower(TG_OP);
begin
  if auth.uid() is null then return null; end if;
  row_data := case when TG_OP = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if TG_TABLE_NAME = 'products' and TG_OP = 'UPDATE' then
    if old.status <> new.status and new.status = 'archived' then event_name := 'archive';
    elsif old.status = 'archived' and new.status <> 'archived' then event_name := 'restore';
    elsif old.price_updated_at is distinct from new.price_updated_at then event_name := 'price update';
    end if;
  end if;
  insert into public.activity_logs(entity,entity_id,action,label,actor_id,actor_email)
  values (TG_TABLE_NAME, case when TG_TABLE_NAME <> 'site_settings' then (row_data->>'id')::uuid end,
    event_name, coalesce(row_data->>'name','Website settings'), auth.uid(), auth.jwt()->>'email');
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['admin_profiles','categories','products','product_images','inventory','stock_movements','price_history','activity_logs','site_settings'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select private.is_admin()))',t);
  end loop;
  foreach t in array array['categories','products','inventory','site_settings'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch()',t);
  end loop;
  foreach t in array array['categories','products','site_settings'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit()',t);
  end loop;
end $$;

grant insert, update, delete on public.categories to authenticated;
grant insert, update on public.site_settings to authenticated;
create policy categories_write on public.categories for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy settings_write on public.site_settings for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- This owner-run barrier view deliberately projects a public allowlist.
create view public.catalogue_products with (security_barrier=true, security_invoker=false) as
select p.slug, p.name, p.headline, p.summary, p.description, p.features, p.featured, p.sort_order,
  c.name as category,
  case when p.show_price then p.selling_price end as price,
  case when p.show_price and p.selling_price is not null then p.currency end as currency,
  case when p.show_price and p.selling_price is not null then p.unit end as price_unit,
  case when p.show_availability and i.quantity is not null then
    case when i.quantity = 0 then 'Out of Stock' else 'In Stock' end end as availability,
  coalesce((select jsonb_agg(jsonb_build_object('asset_key',m.asset_key,'storage_path',m.storage_path,'alt',m.alt) order by m.position)
    from public.product_images m where m.product_id = p.id), '[]'::jsonb) as images
from public.products p
left join public.inventory i on i.product_id = p.id
left join public.categories c on c.id = p.category_id
where p.visible and p.status = 'active';
create view public.catalogue_settings with (security_barrier=true, security_invoker=false) as
select quote_phone, contact_email from public.site_settings where id = 1;
revoke all on public.catalogue_products, public.catalogue_settings from public, anon, authenticated;
grant select on public.catalogue_products, public.catalogue_settings to anon, authenticated;

create function private.require_admin() returns void language plpgsql stable security definer set search_path = ''
as $$ begin if not private.is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if; end $$;

create function private.save_product(target uuid, expected timestamptz, payload jsonb, images jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare item public.products%rowtype; saved uuid; image jsonb; image_position integer := 0; asset text; stored text;
begin
  perform private.require_admin();
  if jsonb_typeof(images) is distinct from 'array' or jsonb_array_length(images) > 10 then raise exception 'Provide up to ten images'; end if;
  if target is null then
    insert into public.products(name,slug,sku,category_id,headline,summary,description,features,status,visible,featured,minimum_order,show_availability)
    values (trim(payload->>'name'),trim(payload->>'slug'),nullif(trim(payload->>'sku'),''),(payload->>'category_id')::uuid,
      trim(payload->>'headline'),trim(payload->>'summary'),coalesce(payload->>'description',''),coalesce(payload->'features','[]'),
      coalesce(payload->>'status','draft'),coalesce((payload->>'visible')::boolean,false),coalesce((payload->>'featured')::boolean,false),
      (payload->>'minimum_order')::numeric,coalesce((payload->>'show_availability')::boolean,false))
    returning id into saved;
    insert into public.inventory(product_id,minimum_stock) values (saved,(payload->>'minimum_stock')::numeric);
  else
    select * into strict item from public.products where id=target for update;
    if item.updated_at is distinct from expected then raise exception 'Product changed. Reload before saving.' using errcode='40001'; end if;
    if item.status = 'archived' then raise exception 'Restore the product before editing'; end if;
    if item.slug is distinct from payload->>'slug' then raise exception 'Published product URLs are permanent'; end if;
    update public.products set name=trim(payload->>'name'), sku=nullif(trim(payload->>'sku'),''),
      category_id=(payload->>'category_id')::uuid, headline=trim(payload->>'headline'), summary=trim(payload->>'summary'),
      description=coalesce(payload->>'description',''), features=coalesce(payload->'features','[]'),
      status=payload->>'status', visible=(payload->>'visible')::boolean, featured=(payload->>'featured')::boolean,
      minimum_order=(payload->>'minimum_order')::numeric, show_availability=(payload->>'show_availability')::boolean
    where id=target returning id into saved;
    insert into public.inventory(product_id,minimum_stock) values (saved,(payload->>'minimum_stock')::numeric)
    on conflict (product_id) do update set minimum_stock=excluded.minimum_stock
    where public.inventory.minimum_stock is distinct from excluded.minimum_stock;
  end if;
  -- Delete after validation so seeded asset references can only be retained for their original product.
  for image in select value from jsonb_array_elements(images) loop
    asset := nullif(image->>'asset_key',''); stored := nullif(image->>'storage_path','');
    if asset is not null and not exists (select 1 from public.product_images where product_id=saved and asset_key=asset) then
      raise exception 'Unknown bundled product image';
    end if;
    if stored is not null and not exists (select 1 from storage.objects where bucket_id='product-images' and name=stored) then
      raise exception 'Uploaded image does not exist';
    end if;
  end loop;
  delete from public.product_images where product_id=saved;
  for image in select value from jsonb_array_elements(images) loop
    insert into public.product_images(product_id,position,asset_key,storage_path,alt)
    values (saved,image_position,nullif(image->>'asset_key',''),nullif(image->>'storage_path',''),coalesce(image->>'alt',''));
    image_position := image_position+1;
  end loop;
  return saved;
end $$;

create function private.change_product(target uuid, expected timestamptz, operation text) returns void
language plpgsql security definer set search_path = ''
as $$
declare item public.products%rowtype;
begin
  perform private.require_admin();
  select * into strict item from public.products where id=target for update;
  if item.updated_at is distinct from expected then raise exception 'Product changed. Reload before continuing.' using errcode='40001'; end if;
  if operation='archive' and item.status<>'archived' then
    update public.products set status_before_archive=item.status,status='archived' where id=target;
  elsif operation='restore' and item.status='archived' then
    update public.products set status=coalesce(item.status_before_archive,'draft'),status_before_archive=null where id=target;
  elsif operation='delete' then
    delete from public.products where id=target;
  else raise exception 'Invalid product action';
  end if;
end $$;

create function private.adjust_stock(changes jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare change jsonb; item public.products%rowtype; current_stock public.inventory%rowtype; amount numeric; quantity_after numeric(16,3); reason_text text; operation text;
begin
  perform private.require_admin();
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) not between 1 and 500 then raise exception 'Select 1 to 500 products'; end if;
  if (select count(distinct value->>'id') from jsonb_array_elements(changes)) <> jsonb_array_length(changes) then raise exception 'Duplicate or missing product'; end if;
  for change in select value from jsonb_array_elements(changes) order by value->>'id' loop
    select * into strict item from public.products where id=(change->>'id')::uuid for update;
    if item.status='archived' then raise exception 'Archived products cannot be updated'; end if;
    if item.unit is null then raise exception 'Configure a measurement unit in Price Management first'; end if;
    insert into public.inventory(product_id) values (item.id) on conflict do nothing;
    select * into strict current_stock from public.inventory where product_id=item.id for update;
    if item.unit is distinct from change->>'unit' then raise exception 'Measurement unit changed. Reload before saving.' using errcode='40001'; end if;
    operation := change->>'mode'; amount := (change->>'amount')::numeric; reason_text := trim(change->>'reason');
    if amount is null or amount::text in ('NaN','Infinity','-Infinity') or amount<0 or scale(amount)>3 or
      operation is null or operation not in ('add','remove','set') or (operation<>'set' and amount=0) or
      reason_text is null or length(reason_text) not between 1 and 500 then raise exception 'Invalid stock adjustment or reason'; end if;
    if operation='set' and current_stock.quantity is distinct from (change->>'expected_quantity')::numeric then
      raise exception 'Stock changed. Reload before setting the exact quantity.' using errcode='40001';
    end if;
    if current_stock.quantity is null and operation<>'set' then raise exception 'Set an opening stock quantity first'; end if;
    quantity_after := case operation when 'add' then current_stock.quantity+amount when 'remove' then current_stock.quantity-amount else amount end;
    if quantity_after<0 then raise exception 'Stock cannot be negative'; end if;
    update public.inventory set quantity=quantity_after where product_id=item.id;
    insert into public.stock_movements(product_id,product_name,previous_quantity,new_quantity,unit,reason,actor_id,actor_email)
    values (item.id,item.name,current_stock.quantity,quantity_after,item.unit,reason_text,auth.uid(),auth.jwt()->>'email');
    insert into public.activity_logs(entity,entity_id,action,label,actor_id,actor_email)
    values ('inventory',item.id,operation,item.name,auth.uid(),auth.jwt()->>'email');
  end loop;
end $$;

create function private.update_prices(changes jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare change jsonb; item public.products%rowtype; price numeric(16,4); cost numeric(16,4); next_currency text; next_unit text; visibility boolean;
begin
  perform private.require_admin();
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) not between 1 and 500 then raise exception 'Select 1 to 500 products'; end if;
  if (select count(distinct value->>'id') from jsonb_array_elements(changes)) <> jsonb_array_length(changes) then raise exception 'Duplicate or missing product'; end if;
  for change in select value from jsonb_array_elements(changes) order by value->>'id' loop
    select * into strict item from public.products where id=(change->>'id')::uuid for update;
    if item.status='archived' then raise exception 'Archived products cannot be updated'; end if;
    if item.updated_at is distinct from (change->>'expected')::timestamptz then raise exception 'A product changed. Reload before saving.' using errcode='40001'; end if;
    price := (change->>'price')::numeric; cost := (change->>'cost')::numeric;
    next_currency := change->>'currency'; next_unit := change->>'unit'; visibility := coalesce((change->>'visible')::boolean,false);
    if item.unit is distinct from next_unit and exists(select 1 from public.inventory where product_id=item.id and quantity is not null) then
      raise exception 'The unit cannot change after opening stock has been recorded';
    end if;
    if (item.selling_price,item.cost_price,item.currency,item.unit,item.show_price) is distinct from (price,cost,next_currency,next_unit,visibility) then
      update public.products set selling_price=price,cost_price=cost,currency=next_currency,unit=next_unit,show_price=visibility,price_updated_at=clock_timestamp()
      where id=item.id;
      insert into public.price_history(product_id,product_name,previous_price,new_price,previous_cost,new_cost,previous_currency,currency,previous_unit,unit,actor_id,actor_email)
      values (item.id,item.name,item.selling_price,price,item.cost_price,cost,item.currency,next_currency,item.unit,next_unit,auth.uid(),auth.jwt()->>'email');
    end if;
  end loop;
end $$;

create function public.admin_save_product(target uuid, expected timestamptz, payload jsonb, images jsonb) returns uuid
language sql security invoker set search_path='' as $$ select private.save_product(target, expected, payload, images) $$;
create function public.admin_change_product(target uuid, expected timestamptz, operation text) returns void
language sql security invoker set search_path='' as $$ select private.change_product(target, expected, operation) $$;
create function public.admin_adjust_stock(changes jsonb) returns void
language sql security invoker set search_path='' as $$ select private.adjust_stock(changes) $$;
create function public.admin_update_prices(changes jsonb) returns void
language sql security invoker set search_path='' as $$ select private.update_prices(changes) $$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(),private.save_product(uuid,timestamptz,jsonb,jsonb),private.change_product(uuid,timestamptz,text),
  private.adjust_stock(jsonb),private.update_prices(jsonb) to authenticated;
revoke all on function public.admin_access(),public.admin_save_product(uuid,timestamptz,jsonb,jsonb),public.admin_change_product(uuid,timestamptz,text),
  public.admin_adjust_stock(jsonb),public.admin_update_prices(jsonb) from public, anon, authenticated;
grant execute on function public.admin_access(),public.admin_save_product(uuid,timestamptz,jsonb,jsonb),public.admin_change_product(uuid,timestamptz,text),
  public.admin_adjust_stock(jsonb),public.admin_update_prices(jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy product_media_select on storage.objects for select to authenticated
using (bucket_id='product-images' and (select private.is_admin()));
create policy product_media_insert on storage.objects for insert to authenticated
with check (bucket_id='product-images' and name ~ '^catalogue/[0-9a-f-]{36}\.(jpg|png|webp|avif)$' and (select private.is_admin()));
create policy product_media_delete on storage.objects for delete to authenticated
using (bucket_id='product-images' and (select private.is_admin()) and
  not exists(select 1 from public.product_images where storage_path=storage.objects.name));

commit;

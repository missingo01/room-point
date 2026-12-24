-- Synthetic local fixtures only. Never seed real contact details or exact addresses.
insert into public.cities(name, state) values ('Meerut', 'Uttar Pradesh') on conflict (name) do nothing;
insert into public.localities(city_id, name)
select c.id, value from public.cities c, unnest(array['Shastri Nagar', 'Pallavpuram', 'Modipuram', 'Daurli']) as value
where c.name = 'Meerut'
on conflict (city_id, name) do nothing;

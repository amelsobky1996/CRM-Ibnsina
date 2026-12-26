-- v39: birthday on the profile (the person or an admin/manager sets it); the app celebrates on the day
alter table public.profiles add column if not exists birth_date date check (birth_date is null or (birth_date >= date '1930-01-01' and birth_date <= current_date));

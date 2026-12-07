-- Mini Digital Bank App - Supabase PostgreSQL Schema
-- Run this in Supabase SQL Editor before deploying to Vercel.

-- 1. Users table (for Login & Role Check)
create table if not exists public.users (
  id text primary key,
  name text not null,
  mobile text not null unique,
  password_hash text not null,
  role text not null check (role in ('user', 'admin')) default 'user',
  created_at timestamptz not null default now()
);

-- 2. Bank Accounts table
-- Trap 1: UNIQUE (mobile) enforces max 1 account per mobile number
-- Trap 2: CHECK (balance >= 0) enforces balance never goes negative
-- Trap 4: CHECK (status in (...)) restricts valid account states
create table if not exists public.accounts (
  id text primary key,
  account_number text not null unique,
  user_id text not null references public.users(id) on delete cascade,
  holder_name text not null,
  mobile text not null unique,
  balance numeric(14, 2) not null default 0 check (balance >= 0),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'FROZEN', 'CLOSED')),
  id_proof_url text,
  id_proof_name text,
  id_proof_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Passbook Transactions table
-- Every transaction gets a unique transaction_id + passbook balance snapshot
create table if not exists public.transactions (
  id text primary key,
  transaction_id text not null unique,
  account_id text not null references public.accounts(id) on delete cascade,
  account_number text not null,
  holder_name text not null,
  mobile text not null,
  type text not null check (type in ('DEPOSIT', 'WITHDRAW')),
  amount numeric(14, 2) not null check (amount > 0),
  balance_after numeric(14, 2) not null check (balance_after >= 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_account_id on public.transactions(account_id);
create index if not exists idx_transactions_created_at on public.transactions(created_at desc);
create index if not exists idx_transactions_txn_id on public.transactions(transaction_id);

-- 4. Atomic transaction function (prevents race conditions & negative balances)
create or replace function public.perform_bank_transaction(
  p_account_id text,
  p_type text,
  p_amount numeric,
  p_note text,
  p_txn_id text,
  p_row_id text
)
returns table (
  id text,
  transaction_id text,
  account_id text,
  account_number text,
  holder_name text,
  mobile text,
  type text,
  amount numeric,
  balance_after numeric,
  note text,
  created_at timestamptz
)
language plpgsql
as $$
declare
  v_acc public.accounts%rowtype;
  v_new_balance numeric(14, 2);
  v_created timestamptz := now();
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  select * into v_acc
  from public.accounts
  where public.accounts.id = p_account_id
  for update;

  if not found then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;

  if v_acc.status = 'FROZEN' then
    raise exception 'ACCOUNT_FROZEN';
  end if;

  if v_acc.status = 'CLOSED' then
    raise exception 'ACCOUNT_CLOSED';
  end if;

  if p_type = 'DEPOSIT' then
    v_new_balance := round((v_acc.balance + p_amount)::numeric, 2);
  elsif p_type = 'WITHDRAW' then
    if p_amount > v_acc.balance then
      raise exception 'INSUFFICIENT_FUNDS';
    end if;
    v_new_balance := round((v_acc.balance - p_amount)::numeric, 2);
  else
    raise exception 'INVALID_TYPE';
  end if;

  update public.accounts
  set balance = v_new_balance,
      updated_at = v_created
  where public.accounts.id = p_account_id;

  insert into public.transactions (
    id, transaction_id, account_id, account_number, holder_name,
    mobile, type, amount, balance_after, note, created_at
  )
  values (
    p_row_id, p_txn_id, v_acc.id, v_acc.account_number, v_acc.holder_name,
    v_acc.mobile, p_type, round(p_amount::numeric, 2), v_new_balance,
    coalesce(p_note, ''), v_created
  );

  return query
  select t.id, t.transaction_id, t.account_id, t.account_number, t.holder_name,
         t.mobile, t.type, t.amount, t.balance_after, t.note, t.created_at
  from public.transactions t
  where t.id = p_row_id;
end;
$$;

-- 5. Create public storage bucket for ID proofs (2MB limit, PDF/JPG)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'id-proofs',
  'id-proofs',
  true,
  2097152,
  array['application/pdf', 'image/jpeg']
)
on conflict (id) do nothing;

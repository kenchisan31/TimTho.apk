// Work must be closed before deleting either participant's account.
export const pendingWorkSql = `
  select 'hire' as type, m.id::text as id, c.id as conv, coalesce(m.offer::jsonb->>'job','Đơn dịch vụ') as title,
    c.worker_id as worker, m.offer::jsonb->>'st' as status
  from messages m join convs c on c.id=m.conv_id join workers w on w.id=c.worker_id
  where (c.owner_id=$1 or w.user_id=$1) and m.offer is not null
    and ((m.offer::jsonb->>'kind'='hire' and m.offer::jsonb->>'st'='active')
      or (coalesce(m.offer::jsonb->>'kind','')<>'hire' and m.offer::jsonb->>'st'='ok'))
  union all
  select 'job', j.id::text, c.id, j.title, j.chosen, 'active' from jobs j join workers w on w.id=j.chosen
  left join convs c on c.owner_id=j.owner_id and c.worker_id=j.chosen
  where j.done_at=0 and (j.owner_id=$1 or w.user_id=$1)
  union all
  select 'contract', t.id, c.id, coalesce(j.title,'Hợp đồng'), t.worker_id, t.status from contracts t
  join workers w on w.id=t.worker_id left join jobs j on j.id=t.job_id
  left join convs c on c.owner_id=t.owner_id and c.worker_id=t.worker_id
  where t.status not in ('completed','cancelled') and (t.owner_id=$1 or w.user_id=$1)
`;
export const deletionMessage = "Bạn còn công việc chưa kết thúc. Vui lòng mở Tin nhắn, chọn Hoàn thành hoặc Hủy đơn trước khi xóa tài khoản.";
export async function accountWorkQuery(q) {
  const hasContracts=(await q("select to_regclass('public.contracts') as name"))[0]?.name;
  return hasContracts ? pendingWorkSql : pendingWorkSql.split("union all\n  select 'contract'")[0];
}
export async function pendingAccountWork(q,id) {
  return q(await accountWorkQuery(q),[id]);
}
// Keep completed financial records when an account is removed.
export async function prepareAccountDeletion(q,id) {
  const exists=(await q("select to_regclass('public.contracts') as name"))[0]?.name;
  if(!exists)return;
  const related=await q(`select 1 from contracts t left join workers w on w.id=t.worker_id
    left join jobs j on j.id=t.job_id where t.owner_id=$1 or w.user_id=$1 or j.owner_id=$1
    or exists(select 1 from transactions x where x.contract_id=t.id and (x.payer_id=$1 or x.payee_id=$1)) limit 1`,[id]);
  if(!related.length)return;
  await q(`do $account_retention$
    declare r record; fk record;
    begin
      perform pg_advisory_xact_lock(743190262);
      for r in select * from (values
        ('contracts','job_id','jobs'),('contracts','owner_id','users'),
        ('contracts','worker_id','workers'),('transactions','payer_id','users'),
        ('transactions','payee_id','users')) as cols(tbl,col,ref)
      loop
        for fk in select c.conname,c.confdeltype from pg_constraint c
          join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
          where c.contype='f' and c.conrelid=to_regclass(r.tbl) and a.attname=r.col
            and array_length(c.conkey,1)=1
        loop
          if fk.confdeltype <> 'n' then
            execute format('alter table %I alter column %I drop not null',r.tbl,r.col);
            execute format('alter table %I drop constraint %I',r.tbl,fk.conname);
            execute format('alter table %I add constraint %I foreign key (%I) references %I(id) on delete set null',
              r.tbl,fk.conname,r.col,r.ref);
          end if;
        end loop;
      end loop;
    end $account_retention$`);
}
export async function deleteAccountSafely(q,id) {
  const sql=await accountWorkQuery(q);
  if((await q(sql,[id])).length)return false;
  await prepareAccountDeletion(q,id);
  // Recheck in the DELETE statement in case work changed while preparing.
  const removed=await q(`delete from users where id=$1 and not exists (${sql}) returning id`,[id]);
  return removed.length>0;
}
